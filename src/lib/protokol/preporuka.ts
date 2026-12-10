/**
 * Preporuka člana — servis (dokaz stvarnosti čl. 20, Politika čl. 18, Registar radnja br. 23,
 * set 4.8.0). Pravila su u `@/lib/preporuka-pravila`.
 */
import { prisma } from "@/lib/prisma";
import { Prisma, UserStatus } from "@/generated/prisma/client";
import { normalizujTekstPreporuke, smePreporuciti, type UcesnikPreporuke } from "@/lib/preporuka-pravila";
import { jePotvrdjen, ucitajStatus } from "./status";

export * from "@/lib/preporuka-pravila";

export class PreporukaGreska extends Error {
  constructor(message: string, public statusCode: number = 400) {
    super(message);
    this.name = "PreporukaGreska";
  }
}

async function ucesnik(id: string): Promise<UcesnikPreporuke | null> {
  const u = await prisma.user.findUnique({
    where: { id },
    select: { id: true, maloletan: true, status: true, deaktiviranAt: true },
  });
  if (!u) return null;
  // Status iz jezgra statusa (set 4.8.2) — preporuku daje samo član Kola, odnosno
  // osnivač (dokaz stvarnosti čl. 20 st. 1). Dete se ovde ne razrešava do stanja: dete
  // preporuku ne daje ni ne prima, pa je dovoljno da nije potvrđeno.
  const status = u.maloletan ? null : await ucitajStatus(u.id);
  return {
    id: u.id,
    maloletan: u.maloletan,
    aktivan: u.status === UserStatus.ACTIVE && u.deaktiviranAt === null,
    potvrdjen: status != null && jePotvrdjen(status),
  };
}

/** Preporuka kako se prikazuje na profilu: autor, tekst i vreme (set 5.3.5). */
export type PrikazPreporuke = {
  autor: { id: string; pseudonim: string; avatar: string | null };
  tekst: string | null;
  datum: Date;
  izmenjenAt: Date | null;
};

/** Koliko se preporuka najviše šalje uz profil; broj je uvek pun. */
const PREPORUKA_SPISAK_MAX = 50;

/**
 * Stanje preporuka na profilu `zaId` iz ugla posmatrača: broj primljenih, da li ju je
 * posmatrač dao (i sa kojim tekstom), sme li da je da, i — kad `vidiSpisak` — spisak
 * preporuka sa autorom i tekstom (dokaz stvarnosti čl. 20 st. 3, set 5.3.5).
 * 🔴 `vidiSpisak` daje samo onaj ko vidi pun profil (`smeProsireno`) ili vlasnik
 * profila; kandidat Kola u suženom pregledu dobija samo broj (Uslovi čl. 16 st. 3).
 */
export async function stanjePreporuka(
  posmatracId: string,
  zaId: string,
  posmatracPotvrdjen: boolean,
  vidiSpisak: boolean,
) {
  const [broj, moja, od, za, spisak] = await Promise.all([
    prisma.preporuka.count({ where: { zaId } }),
    prisma.preporuka.findUnique({ where: { odId_zaId: { odId: posmatracId, zaId } }, select: { id: true, tekst: true } }),
    ucesnik(posmatracId),
    ucesnik(zaId),
    vidiSpisak
      ? prisma.preporuka.findMany({
          where: { zaId },
          orderBy: { createdAt: "desc" },
          take: PREPORUKA_SPISAK_MAX,
          select: {
            tekst: true,
            createdAt: true,
            izmenjenAt: true,
            od: { select: { id: true, pseudonim: true, avatar: true } },
          },
        })
      : Promise.resolve(null),
  ]);
  // Preporuku daje samo član Kola, odnosno osnivač (dokaz stvarnosti čl. 20 st. 1, set 4.8.2):
  // profil vidi i gost Kola, ali preporuku ne daje. Pravilo sprovodi i
  // `smePreporuciti` (polje `potvrdjen`), a ne samo ova zastavica posmatrača.
  const smem = posmatracPotvrdjen && Boolean(od && za && smePreporuciti(od, za).ok);
  const prikaz: PrikazPreporuke[] | null = spisak
    ? spisak.map((p) => ({ autor: p.od, tekst: p.tekst, datum: p.createdAt, izmenjenAt: p.izmenjenAt }))
    : null;
  return { broj, moja: Boolean(moja), mojTekst: moja?.tekst ?? null, smem, spisak: prikaz };
}

/**
 * Daje preporuku, odnosno menja njen tekst (dokaz stvarnosti čl. 20 st. 2, set 5.3.5).
 * Ponovljena preporuka istog para ne pravi drugi red, nego menja tekst postojeće.
 */
export async function dajPreporuku(odId: string, zaId: string, tekstUlaz?: unknown) {
  const tekst = normalizujTekstPreporuke(tekstUlaz);
  if (!tekst.ok) throw new PreporukaGreska(tekst.razlog, 400);
  const [od, za] = await Promise.all([ucesnik(odId), ucesnik(zaId)]);
  if (!od || !za) throw new PreporukaGreska("Korisnik ne postoji.", 404);
  const odluka = smePreporuciti(od, za);
  if (!odluka.ok) throw new PreporukaGreska(odluka.razlog, 403);
  await prisma.preporuka.upsert({
    where: { odId_zaId: { odId, zaId } },
    create: { odId, zaId, tekst: tekst.tekst },
    update: { tekst: tekst.tekst, izmenjenAt: new Date() },
  });
}

/** Povlači preporuku (dokaz stvarnosti čl. 20 st. 2). Nepostojeća preporuka nije greška. */
export async function povuciPreporuku(odId: string, zaId: string) {
  await prisma.preporuka.deleteMany({ where: { odId, zaId } });
}

/**
 * Briše preporuke koje je korisnik dao i koje je primio — pri prestanku statusa
 * (dokaz stvarnosti čl. 20 st. 5) i pri prevođenju naloga u maloletni (dete ih ne daje i
 * ne prima). Gašenje naloga anonimizuje red korisnika umesto da ga briše, pa
 * kaskada iz šeme tu ne pomaže — zato poziv postoji izričito.
 */
export async function obrisiPreporuke(userId: string, tx: Prisma.TransactionClient = prisma) {
  await tx.preporuka.deleteMany({ where: { OR: [{ odId: userId }, { zaId: userId }] } });
}
