import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { stanjeDopunskogRoka, ukupanDinarskiTrosak } from "@/lib/protokol/nabavka";

/**
 * GET /api/nabavke/[id]
 *
 * Kartica nabavke sa kalkulacijom (nabavke čl. 18) i stanjem sopstvene prijave.
 *
 * Izabrani dobavljač i ukupan dinarski trošak idu uz nabavku čim je dobavljač izabran
 * (čl. 18 st. 2 i čl. 37 st. 2; set 5.3.4, odluka vlasnika 09.12.2026). Cela dinarska
 * strana (sve ponude, nabavna cena po jedinici, gornja granica, plaćen iznos) je u
 * izveštaju o raspolaganju sredstvima Fondacije (`GET /api/javno/fondacija/projekti`).
 * Brana: `nabavka-dinarska-strana-izvor.test.ts`.
 *
 * 🔴 Spisak preuzimalaca (pseudonim i mesto u redu) dobijaju SAMO učesnici (čl. 37
 * st. 3; Pravilnik čl. 56) — kandidat Kola i dete dobijaju samo broj.
 * Broj POEN-a u zapisu se uz spisak nikad ne objavljuje. Kod za preuzimanje vidi
 * isključivo sam korisnik.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nije prijavljen.", 401);

  const { id } = await params;
  const n = await prisma.nabavka.findUnique({
    where: { id },
    include: { naziv: { select: { naziv: true } } },
  });
  if (!n) return await greska("Nabavka nije pronađena.", 404);

  // Učesnik = u Kolu (verifikovan), nikad dete (Pravilnik čl. 2, 56).
  const ucesnik = !!session.user.verified && session.user.maloletan !== true;

  const [moja, brojPrijava, preuzeli, dopunski] = await Promise.all([
    prisma.nabavkaPrijava.findUnique({
      where: { nabavkaId_userId: { nabavkaId: id, userId: session.user.id } },
      select: {
        status: true,
        mesto: true,
        kod: true,
        danPreuzimanja: true,
        rezervisano: true,
        pozvanAt: true,
      },
    }),
    prisma.nabavkaPrijava.count({ where: { nabavkaId: id } }),
    ucesnik
      ? prisma.nabavkaPrijava.findMany({
          where: { nabavkaId: id, status: "PREUZEO" },
          orderBy: { mesto: "asc" },
          select: { mesto: true, user: { select: { pseudonim: true } } },
        })
      : Promise.resolve([]),
    // Čl. 26 (set 5.1.4) — dopunski rok se računa iz perioda preuzimanja; kod dodatnog dela
    // vraća se samo vlasniku.
    stanjeDopunskogRoka(id, session.user.id),
  ]);

  return NextResponse.json({
    id: n.id,
    naziv: n.naziv.naziv,
    status: n.status,
    jedinicaMere: n.jedinicaMere,
    poenObrazlozenje: n.poenObrazlozenje,
    brojJedinica: n.brojJedinica,
    brojDelova: n.brojDelova,
    velicinaDela: n.velicinaDela,
    poenPoDelu: n.poenPoDelu,
    dobavljac: n.dobavljac ?? null,
    ukupanTrosakRSD: n.dobavljac ? ukupanDinarskiTrosak(n.brojJedinica, n.nabavnaCena == null ? null : Number(n.nabavnaCena)) : null,
    ukupnoPoena: n.poenPoDelu && n.brojDelova ? n.poenPoDelu * n.brojDelova : null,
    mestoPreuzimanja: n.mestoPreuzimanja,
    preuzimanjeOd: n.preuzimanjeOd?.toISOString() ?? null,
    preuzimanjeDo: n.preuzimanjeDo?.toISOString() ?? null,
    dopunski,
    prijaveDo: n.prijaveDo?.toISOString() ?? null,
    objavljenoAt: n.objavljenoAt?.toISOString() ?? null,
    obustavaRazlog: n.obustavaRazlog,
    brojPrijava,
    // Tokom otvorenih prijava vidi se samo brojka — spisak bi ljude terao da se
    // povlače gledajući tuđa imena. Spisak preuzimalaca samo učesnicima (čl. 37 st. 3).
    preuzeli: ucesnik ? preuzeli.map((p) => ({ pseudonim: p.user.pseudonim, mesto: p.mesto })) : null,
    moja: moja
      ? {
          status: moja.status,
          mesto: moja.mesto,
          kod: moja.kod,
          danPreuzimanja: moja.danPreuzimanja?.toISOString() ?? null,
          rezervisano: moja.rezervisano,
          pozvanAt: moja.pozvanAt?.toISOString() ?? null,
        }
      : null,
  });
}
