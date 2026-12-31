import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { posleNovePoruke } from "@/lib/poruka-obavestenja";
import { ucitajRazgovor } from "@/lib/poruke-citanje";

async function getKonv(konvId: string, meId: string) {
  const k = await prisma.konverzacija.findUnique({ where: { id: konvId } });
  if (!k || (k.user1Id !== meId && k.user2Id !== meId)) return null;
  return k;
}

// GET — poruke u konverzaciji (poslednjih 50)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ konvId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Unauthorized", 401);
  const { konvId } = await params;

  const razgovor = await ucitajRazgovor(konvId, { id: session.user.id, pseudonim: session.user.pseudonim });
  if (!razgovor) return await greska("Konverzacija nije pronađena.", 404);

  // Označi primljene poruke kao pročitane
  await prisma.poruka.updateMany({
    where: { konverzacijaId: konvId, posiljacId: { not: session.user.id }, procitana: false },
    data: { procitana: true },
  });

  return NextResponse.json(razgovor);
}

// POST — pošalji poruku
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ konvId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Unauthorized", 401);
  const { konvId } = await params;

  // Slanje je dozvoljeno svakom UČESNIKU konverzacije (getKonv to proverava).
  // Neverifikovani NE MOŽE da inicira konverzaciju (vidi POST /api/poruke), pa
  // može biti učesnik samo u konverzaciji koju je verifikovani pokrenuo povodom
  // njegovog zahteva za jemstvo (Uslovi čl. 14 st. 2, Politika čl. 13) — tu sme da uzvrati.
  const k = await getKonv(konvId, session.user.id);
  if (!k) return await greska("Konverzacija nije pronađena.", 404);

  const drugiUcesnikId = k.user1Id === session.user.id ? k.user2Id : k.user1Id;

  const { tekst } = await req.json();
  if (!tekst?.trim()) return await greska("Poruka ne sme biti prazna.", 400);
  if (tekst.trim().length > 1000) return await greska("Poruka je predugačka. Najviše 1000 znakova.", 400);

  // Povod čeka otkad je kliknuto „Kontaktiraj". Troši ga PRVA poruka onoga ko
  // nije vlasnik oglasa — vlasnik odgovara na svoj oglas, njemu kartica ne treba.
  const konvPovod = await prisma.konverzacija.findUnique({
    where: { id: konvId },
    select: { povodOglasId: true, povodOglas: { select: { sellerId: true } } },
  });
  const povodOglasId =
    konvPovod?.povodOglasId && konvPovod.povodOglas?.sellerId !== session.user.id
      ? konvPovod.povodOglasId
      : null;

  const [poruka] = await prisma.$transaction([
    prisma.poruka.create({
      data: {
        konverzacijaId: konvId,
        posiljacId: session.user.id,
        tekst: tekst.trim(),
        oglasId: povodOglasId,
      },
    }),
    prisma.konverzacija.update({
      where: { id: konvId },
      // Povod je iskorišćen — briše se, da ga naredne poruke ne ponove.
      data: { lastMessageAt: new Date(), ...(povodOglasId ? { povodOglasId: null } : {}) },
    }),
  ]);

  // Nove poruke se NE evidentiraju kao notifikacije (zvonce) — nepročitane poruke
  // se broje crvenim badge-om na ikonici "Poruke" (GET /api/poruke/brojac).
  // Push i mejl primaocu idu kroz `posleNovePoruke`, isto kao
  // prva poruka sa stranice oglasa (`POST /api/poruke`).
  posleNovePoruke({
    konvId,
    poruka: { id: poruka.id, tekst: poruka.tekst },
    posiljac: { id: session.user.id, pseudonim: session.user.pseudonim },
    primalacId: drugiUcesnikId,
  });

  return NextResponse.json({
    id: poruka.id,
    tekst: poruka.tekst,
    moja: true,
    createdAt: poruka.createdAt.toISOString(),
  });
}
