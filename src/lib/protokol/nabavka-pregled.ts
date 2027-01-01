import { prisma } from "@/lib/prisma";
import { dohvatiGodisnjiProjektniPregled } from "@/lib/protokol/fondacija";
import { registarPredloga, stanjeDopunskogRoka, ukupanDinarskiTrosak } from "@/lib/protokol/nabavka";

/*
 * Čitanje nabavki za ekran: zovu ga strane (podaci stižu sa stranom) i rute `GET /api/nabavke`
 * i `GET /api/nabavke/[id]`, kojima ih pregledač osvežava.
 */

/**
 * Registar predloga (zbirno, bez pseudonima — čl. 10 st. 1) i spisak nabavki, uz
 * zbirni godišnji pregled projekata (čl. 37 st. 5) — evidencija obima, ne granica.
 *
 * 🔴 Godišnja granica dinarske vrednosti preuzetih dobara po korisniku (bivši
 * čl. 21a) obrisana je odlukom vlasnika (19.10.2026, O-15) — ne vraćati je.
 */
export async function pregledNabavki(ja: string) {
  const [registar, nabavke, projekti, moja] = await Promise.all([
    registarPredloga(),
    prisma.nabavka.findMany({
      where: { status: { in: ["OBJAVLJENA", "RED_UTVRDJEN", "PLACENA", "ZAVRSENA"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        status: true,
        poenPoDelu: true,
        brojDelova: true,
        velicinaDela: true,
        jedinicaMere: true,
        prijaveDo: true,
        naziv: { select: { naziv: true } },
        _count: { select: { prijave: true } },
      },
    }),
    dohvatiGodisnjiProjektniPregled(),
    // Sve sopstvene prijave, uporedo sa spiskom; spisak uzima samo svoje.
    prisma.nabavkaPrijava.findMany({
      where: { userId: ja },
      select: { nabavkaId: true, status: true, mesto: true },
    }),
  ]);

  const mojePoNabavci = new Map(moja.map((m) => [m.nabavkaId, m]));

  return {
    projekti,
    registar: registar.map((r) => ({
      nazivId: r.nazivId,
      naziv: r.naziv,
      brojKorisnika: r.brojKorisnika,
    })),
    nabavke: nabavke.map((n) => ({
      id: n.id,
      naziv: n.naziv.naziv,
      status: n.status,
      poenPoDelu: n.poenPoDelu,
      brojDelova: n.brojDelova,
      velicinaDela: n.velicinaDela,
      jedinicaMere: n.jedinicaMere,
      prijaveDo: n.prijaveDo?.toISOString() ?? null,
      brojPrijava: n._count.prijave,
      moja: mojePoNabavci.get(n.id) ?? null,
    })),
   };
}

/**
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
export async function pregledNabavke(id: string, ja: { id: string; verified: boolean }) {
  const n = await prisma.nabavka.findUnique({
    where: { id },
    include: { naziv: { select: { naziv: true } } },
  });
  if (!n) return null;

  // Učesnik = u Kolu (verifikovan).
  const ucesnik = !!ja.verified;

  const [moja, brojPrijava, preuzeli, dopunski] = await Promise.all([
    prisma.nabavkaPrijava.findUnique({
      where: { nabavkaId_userId: { nabavkaId: id, userId: ja.id } },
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
    stanjeDopunskogRoka(id, ja.id),
  ]);

  return {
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
   };
}
