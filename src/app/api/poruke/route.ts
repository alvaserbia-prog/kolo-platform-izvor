import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { smeProsireno } from "@/lib/dozvole";
import { prisma } from "@/lib/prisma";
import { smePokrenutiRazgovor } from "@/lib/nov-clan-pravila";
import { pocetakDana } from "@/lib/potvrde-dnevno-pravila";
import { posleNovePoruke } from "@/lib/poruka-obavestenja";

// GET — lista konverzacija za trenutnog korisnika
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Unauthorized", 401);
  const meId = session.user.id;

  const konverzacije = await prisma.konverzacija.findMany({
    where: { OR: [{ user1Id: meId }, { user2Id: meId }] },
    orderBy: { lastMessageAt: "desc" },
    include: {
      user1: { select: { id: true, pseudonim: true, avatar: true } },
      user2: { select: { id: true, pseudonim: true, avatar: true } },
      poruke: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { tekst: true, posiljacId: true, createdAt: true, procitana: true },
      },
    },
  });

  const data = konverzacije.map((k) => {
    const drugiUser = k.user1Id === meId ? k.user2 : k.user1;
    const poslednja = k.poruke[0] ?? null;
    const neprocitano = k.poruke.filter((p) => !p.procitana && p.posiljacId !== meId).length;
    return {
      id: k.id,
      drugiId: drugiUser.id,
      drugiPseudonim: drugiUser.pseudonim,
      drugiAvatar: drugiUser.avatar,
      poslednjaPorukaIznos: poslednja?.tekst ?? null,
      poslednjaPosiljacJa: poslednja?.posiljacId === meId,
      poslednjeVreme: poslednja?.createdAt.toISOString() ?? k.createdAt.toISOString(),
      neprocitano,
    };
  });

  return NextResponse.json({
    konverzacije: data,
    verified: session.user.verified,
  });
}

// POST — otvori ili kreiraj konverzaciju sa korisnikom (po userId)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Unauthorized", 401);
  // INICIRANJE razgovora (Uslovi čl. 14 st. 2, set 4.8.1): potvrđen član piše kome
  // hoće; nov član prvi piše samo oglašivaču povodom njegovog oglasa, najviše
  // `NOVIH_RAZGOVORA_DNEVNO` novih razgovora dnevno. U razgovoru koji je neko drugi
  // pokrenuo nov član SME da odgovara — POST /api/poruke/[konvId] proverava samo
  // članstvo u razgovoru.
  const meId = session.user.id;

  // `oglasId` je opcion i šalje se kad razgovor kreće sa stranice oglasa — služi
  // samo prikazu povoda u razgovoru. Razgovor se otvara i bez njega.
  // `tekst` šalje stranica oglasa (29.11.2026): razgovor i prva poruka nastaju
  // ZAJEDNO, pa „Kontaktiraj oglašivača" više ne ostavlja prazan razgovor o kome
  // oglašivač ništa ne zna (od 13 razgovora od 25.10. do 29.11.2026, šest je ostalo
  // bez ijedne poruke). Bez `tekst` ruta radi kao ranije (pretraga člana, profil).
  const { userId, oglasId, tekst } = await req.json();
  if (!userId || userId === meId)
    return await greska("Neispravan korisnik.", 400);
  const saPorukom = tekst !== undefined && tekst !== null;
  const tekstPoruke = typeof tekst === "string" ? tekst.trim() : "";
  if (saPorukom && !tekstPoruke) return await greska("Poruka ne sme biti prazna.", 400);
  if (tekstPoruke.length > 1000) return await greska("Poruka je predugačka. Najviše 1000 znakova.", 400);

  const drugiUcesnik = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!drugiUcesnik) return await greska("Korisnik nije pronađen.", 404);

  // Uvek sortiraj IDs da bi @@unique radio
  const [u1, u2] = [meId, userId].sort();
  const postojeci = await prisma.konverzacija.findUnique({
    where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
    select: { id: true },
  });

  // Povod razgovora — prihvata se samo ako oglas stvarno pripada drugoj strani:
  // inače bi se moglo prikačiti bilo šta (i zaobići uslov za novog člana).
  let povodOglasId: string | null = null;
  if (typeof oglasId === "string" && oglasId) {
    const oglas = await prisma.marketplaceListing.findFirst({
      where: { id: oglasId, sellerId: userId },
      select: { id: true },
    });
    povodOglasId = oglas?.id ?? null;
  }

  // `smePokrenutiRazgovor` nosi SVE uslove — potvrđen ili nov član (povod i dnevni
  // limit). Isti poziv radi i ekran Pijace, pa dugme ne
  // može ponovo postati strože od rute. Već postojeći razgovor se ne broji.
  const potvrdjen = smeProsireno(session.user);
  const pokrenutihDanas =
    potvrdjen || postojeci
      ? 0
      : await prisma.konverzacija.count({ where: { pokrenuoId: meId, createdAt: { gte: pocetakDana() } } });
  const dozvoljeno = postojeci
    ? smePokrenutiRazgovor(true)
    : smePokrenutiRazgovor(potvrdjen, { povodOglasom: povodOglasId !== null, pokrenutihDanas });
  if (!dozvoljeno.ok) return await greska(dozvoljeno.razlog, dozvoljeno.status);

  if (saPorukom) {
    // Prva poruka nosi oglas (`Poruka.oglasId`), pa kartica oglasa stoji iznad nje
    // u razgovoru; povod koji je čekao na konverzaciji je time iskorišćen. Ovde je
    // pošiljalac uvek druga strana od oglašivača (oglas se traži po `sellerId: userId`).
    const sada = new Date();
    const { konvId, poruka } = await prisma.$transaction(async (tx) => {
      const k = await tx.konverzacija.upsert({
        where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
        create: { user1Id: u1, user2Id: u2, pokrenuoId: meId, lastMessageAt: sada },
        update: { lastMessageAt: sada, povodOglasId: null },
        select: { id: true },
      });
      const p = await tx.poruka.create({
        data: { konverzacijaId: k.id, posiljacId: meId, tekst: tekstPoruke, oglasId: povodOglasId },
        select: { id: true, tekst: true },
      });
      return { konvId: k.id, poruka: p };
    });
    posleNovePoruke({
      konvId,
      poruka,
      posiljac: { id: meId, pseudonim: session.user.pseudonim },
      primalacId: userId,
    });
    return NextResponse.json({ konverzacijaId: konvId, porukaId: poruka.id });
  }

  const konv = await prisma.konverzacija.upsert({
    where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
    create: { user1Id: u1, user2Id: u2, povodOglasId, pokrenuoId: meId },
    // Klik sa drugog oglasa zamenjuje povod koji još nije iskorišćen; klik bez
    // oglasa (pretraga člana) ne briše onaj koji čeka.
    update: povodOglasId ? { povodOglasId } : {},
    select: { id: true },
  });


  return NextResponse.json({ konverzacijaId: konv.id });
}
