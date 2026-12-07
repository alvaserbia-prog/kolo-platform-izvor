import { prisma } from "@/lib/prisma";
import { DonationStatus } from "@/generated/prisma/client";
import { obavesti } from "@/lib/notifikacije";
import { logAdminAkcija } from "@/lib/audit";
import { imeNaloga } from "./identitet";
import {
  uporediPotvrdu,
  smeNijePrimljeno,
  MAX_POTVRDA_BAJTOVA,
  DOZVOLJENI_TIPOVI_POTVRDE,
} from "@/lib/potvrda-uplate-pravila";
import { procitajPotvrdu, hashPotvrde } from "@/lib/placanje/citanje-potvrde";
import { dohvatiIpsConfig, pozivNaBrojZaDonaciju, pozivNaBrojPrijave } from "@/lib/placanje/ips-qr";
import { RACUN_FONDACIJE } from "@/lib/placanje/racun-fondacije";

/**
 * Najava donacije i potvrda o uplati (Pravilnik o pokroviteljstvu i donacijama čl. 4 i 6;
 * Pravilnik o KOLO sistemu čl. 36; set 5.3.0, odluka vlasnika 06.12.2026).
 *
 * Tok:
 *  1. Donator najavi donaciju (`/api/donacije/ips`) i dobije poseban poziv na broj.
 *     Najava ne ističe. Dok ne pošalje potvrdu, može je otkazati (`otkaziNajavu`).
 *  2. Uplati sa računa i pošalje potvrdu o uplati (`prihvatiPotvrdu`). Platforma je čita na
 *     našem serveru i poredi sa najavom. 🔴 Potvrda NIŠTA ne evidentira: ona samo pomaže da
 *     se uplata pronađe na izvodu.
 *  3. Fondacija utvrđuje prijem u roku od 24 časa od priliva (`/api/admin/donacija`), i tek
 *     tada Protokol evidentira doprinos.
 *  4. Ako ni posle tri radna dana od potvrde sredstva nisu odobrena, Fondacija utvrđuje da
 *     donacija nije primljena (`nijePrimljeno`) i obaveštava donatora. Ništa se ne poništava,
 *     jer ništa nije evidentirano; ako novac stigne kasnije, prijem se i dalje utvrđuje.
 *
 * 🔴 Donacija unapred (evidentiranje po potvrdi), poništenje i ograničenje primljenog su
 * ukinuti setom 5.3.0 — deseti osnov negativnog zapisa više ne postoji. Ne vraćati ih.
 */

export class PotvrdaUplateGreska extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Račun Fondacije koji potvrda mora da nosi. */
function racunFondacije(): string {
  return dohvatiIpsConfig()?.racun ?? RACUN_FONDACIJE;
}

export type RazlogOdbijanja = "NECITLJIVO" | "IZNOS" | "RACUN" | "POZIV" | "DATUM" | "VEC_KORISCENA";

export type IshodPotvrde =
  | { stanje: "CEKA_FONDACIJU" }
  | { stanje: "ODBIJENA"; razlog: RazlogOdbijanja };

function proveriFajl(fajl: { sadrzaj: Buffer; mime: string }) {
  if (!(DOZVOLJENI_TIPOVI_POTVRDE as readonly string[]).includes(fajl.mime))
    throw new PotvrdaUplateGreska("Potvrda mora biti PDF ili slika (JPG, PNG, WebP).");
  if (fajl.sadrzaj.length === 0 || fajl.sadrzaj.length > MAX_POTVRDA_BAJTOVA)
    throw new PotvrdaUplateGreska("Potvrda je prevelika ili prazna.");
}

/**
 * Donator šalje potvrdu o uplati za svoju najavljenu donaciju (donacije čl. 6 st. 4).
 * Potvrda se čuva u bazi do odluke Fondacije; podaci pročitani iz nje ostaju na zapisu.
 * Prima se i za donaciju za koju je Fondacija utvrdila da nije primljena — tada se najava
 * vraća na čekanje (novac je možda kasnije stigao).
 */
export async function prihvatiPotvrdu(
  userId: string,
  donationId: string,
  fajl: { sadrzaj: Buffer; mime: string },
): Promise<IshodPotvrde> {
  proveriFajl(fajl);
  const d = await prisma.donationRecord.findUnique({
    where: { id: donationId },
    select: {
      id: true, userId: true, status: true, amountRSD: true, pozivBroj: true,
      referenceNumber: true, createdAt: true,
      user: { select: { maloletan: true, podaci: { select: { punoIme: true } } } },
    },
  });
  if (!d || d.userId !== userId) throw new PotvrdaUplateGreska("Donacija nije pronađena.", 404);
  if (d.user.maloletan) throw new PotvrdaUplateGreska("Maloletni korisnik ne donira.", 403);
  if (d.status !== DonationStatus.PENDING && d.status !== DonationStatus.NIJE_PRIMLJENA)
    throw new PotvrdaUplateGreska("Za ovu donaciju potvrda više ne može da se pošalje.", 409);

  const hash = hashPotvrde(fajl.sadrzaj);
  // Jedna potvrda, jedna uplata (čl. 6 st. 4) — i preko donacija i preko prijava pokroviteljstva.
  const [vecD, vecP] = await Promise.all([
    prisma.donationRecord.findFirst({ where: { potvrdaHash: hash, id: { not: d.id } }, select: { id: true } }),
    prisma.pokroviteljPrijava.findFirst({ where: { potvrdaHash: hash }, select: { id: true } }),
  ]);
  if (vecD || vecP) return { stanje: "ODBIJENA", razlog: "VEC_KORISCENA" };

  // Ime iz evidencije identiteta služi SAMO poređenju sa platiocem na potvrdi (čl. 6 st. 1);
  // ne prikazuje se i ne ide u opis, obaveštenje ni audit (Pravilnik čl. 31).
  const imeDonatora = (await imeNaloga(userId)) ?? d.user.podaci?.punoIme?.trim() ?? null;
  const tekst = await procitajPotvrdu(fajl.sadrzaj, fajl.mime);
  const ishod = uporediPotvrdu(tekst, {
    iznosRSD: Number(d.amountRSD),
    racun: racunFondacije(),
    pozivNaBroj: d.referenceNumber ?? pozivNaBrojZaDonaciju(d.pozivBroj),
    imeDonatora,
    najranije: d.createdAt,
  });
  if (!ishod.ok) return { stanje: "ODBIJENA", razlog: ishod.razlog };

  const sada = new Date();
  await prisma.$transaction(async (tx) => {
    const r = await tx.donationRecord.updateMany({
      where: { id: d.id, status: { in: [DonationStatus.PENDING, DonationStatus.NIJE_PRIMLJENA] } },
      data: {
        status: DonationStatus.PENDING,
        ponistenoAt: null,
        ponistenoById: null,
        ponistenoRazlog: null,
        potvrdaPoslataAt: sada,
        potvrdaHash: hash,
        potvrdaIznosRSD: ishod.procitano.iznosRSD,
        potvrdaDatum: ishod.procitano.datum,
        potvrdaRacun: ishod.procitano.racun,
        potvrdaPoziv: ishod.procitano.pozivNaBroj,
        potvrdaPlatilac: ishod.procitano.platilac,
      },
    });
    if (r.count !== 1) throw new PotvrdaUplateGreska("Donacija je u međuvremenu obrađena.", 409);
    await tx.potvrdaUplate.deleteMany({ where: { donationId: d.id } });
    await tx.potvrdaUplate.create({
      data: { donationId: d.id, sadrzaj: new Uint8Array(fajl.sadrzaj), mime: fajl.mime, velicina: fajl.sadrzaj.length },
    });
  });
  return { stanje: "CEKA_FONDACIJU" };
}

/**
 * Potvrda o uplati novčanog pokroviteljstva (donacije čl. 20 st. 2, set 5.0.9). Čita se i
 * poredi kao kod donacije, i ni ovde se NIŠTA ne evidentira (čl. 20 st. 3): prijem utvrđuje
 * Fondacija, a doprinos se evidentira u narednom obračunskom periodu. Ime platioca se ne
 * poredi — plaća pokrovitelj sa svog računa.
 */
export async function prihvatiPotvrduPrijave(
  userId: string,
  prijavaId: string,
  fajl: { sadrzaj: Buffer; mime: string },
): Promise<IshodPotvrde> {
  proveriFajl(fajl);
  const p = await prisma.pokroviteljPrijava.findUnique({
    where: { id: prijavaId },
    select: { id: true, podnosilacId: true, status: true, vrstaDonacije: true, vrednostRsd: true, pozivBroj: true, pozivNaBroj: true, potpisanoAt: true, createdAt: true },
  });
  if (!p || p.podnosilacId !== userId) throw new PotvrdaUplateGreska("Prijava nije pronađena.", 404);
  if (p.vrstaDonacije !== "NOVAC" || p.status !== "POTPISANA")
    throw new PotvrdaUplateGreska("Potvrda se šalje za potpisanu prijavu novčanog pokroviteljstva.", 409);
  const hash = hashPotvrde(fajl.sadrzaj);
  const [vecD, vecP] = await Promise.all([
    prisma.donationRecord.findFirst({ where: { potvrdaHash: hash }, select: { id: true } }),
    prisma.pokroviteljPrijava.findFirst({ where: { potvrdaHash: hash, id: { not: p.id } }, select: { id: true } }),
  ]);
  if (vecD || vecP) return { stanje: "ODBIJENA", razlog: "VEC_KORISCENA" };
  const tekst = await procitajPotvrdu(fajl.sadrzaj, fajl.mime);
  const ishod = uporediPotvrdu(tekst, {
    iznosRSD: Number(p.vrednostRsd),
    racun: racunFondacije(),
    pozivNaBroj: pozivNaBrojPrijave(p),
    imeDonatora: null,
    najranije: p.potpisanoAt ?? p.createdAt,
  });
  if (!ishod.ok) return { stanje: "ODBIJENA", razlog: ishod.razlog };
  await prisma.$transaction(async (tx) => {
    await tx.potvrdaUplate.deleteMany({ where: { prijavaId: p.id } });
    await tx.potvrdaUplate.create({
      data: { prijavaId: p.id, sadrzaj: new Uint8Array(fajl.sadrzaj), mime: fajl.mime, velicina: fajl.sadrzaj.length },
    });
    await tx.pokroviteljPrijava.update({
      where: { id: p.id },
      data: {
        potvrdaPoslataAt: new Date(),
        potvrdaHash: hash,
        potvrdaIznosRSD: ishod.procitano.iznosRSD,
        potvrdaDatum: ishod.procitano.datum,
        potvrdaRacun: ishod.procitano.racun,
        potvrdaPoziv: ishod.procitano.pozivNaBroj,
      },
    });
  });
  return { stanje: "CEKA_FONDACIJU" };
}

/**
 * Donator otkazuje najavu za koju još nije poslao potvrdu o uplati (set 5.3.0). Najava ne
 * ističe sama; otkazana ostaje u istoriji, a njen poziv na broj se ne dodeljuje ponovo.
 * Najava sa potvrdom se ne otkazuje — novac je možda već na putu, pa o njoj odlučuje Fondacija.
 */
export async function otkaziNajavu(userId: string, donationId: string): Promise<void> {
  const r = await prisma.donationRecord.updateMany({
    where: { id: donationId, userId, status: DonationStatus.PENDING, potvrdaPoslataAt: null },
    data: { status: DonationStatus.OTKAZANA, ponistenoAt: new Date(), ponistenoById: userId, ponistenoRazlog: "Otkazao donator" },
  });
  if (r.count !== 1)
    throw new PotvrdaUplateGreska("Otkazuje se samo sopstvena najava za koju još nije poslata potvrda o uplati.", 409);
}

/**
 * Fondacija utvrđuje da donacija nije primljena (donacije čl. 6 st. 6, set 5.3.0): ni posle
 * tri radna dana od prihvatanja potvrde o uplati sredstva nisu odobrena na računu. Ništa se
 * ne poništava i ne otpisuje — doprinos nije ni bio evidentiran. Potvrda se briše, pročitani
 * podaci ostaju. Donator se obaveštava; ako novac kasnije stigne, prijem se i dalje utvrđuje.
 */
export async function nijePrimljeno(adminId: string, donationId: string, obrazlozenjeUnos: string): Promise<void> {
  const obrazlozenje = obrazlozenjeUnos.trim();
  if (obrazlozenje.length < 5) throw new PotvrdaUplateGreska("Obrazloženje je obavezno.");
  const d = await prisma.donationRecord.findUnique({
    where: { id: donationId },
    select: { id: true, userId: true, status: true, potvrdaPoslataAt: true, amountRSD: true },
  });
  if (!d) throw new PotvrdaUplateGreska("Donacija nije pronađena.", 404);
  if (d.status !== DonationStatus.PENDING || !d.potvrdaPoslataAt)
    throw new PotvrdaUplateGreska("Ovo se utvrđuje samo za najavu uz koju je poslata potvrda o uplati.", 409);
  if (!smeNijePrimljeno(d.potvrdaPoslataAt))
    throw new PotvrdaUplateGreska("Još nisu prošla tri radna dana od potvrde o uplati.", 409);

  await prisma.$transaction(async (tx) => {
    const r = await tx.donationRecord.updateMany({
      where: { id: d.id, status: DonationStatus.PENDING },
      data: { status: DonationStatus.NIJE_PRIMLJENA, ponistenoAt: new Date(), ponistenoById: adminId, ponistenoRazlog: obrazlozenje },
    });
    if (r.count !== 1) throw new PotvrdaUplateGreska("Donacija je u međuvremenu obrađena.", 409);
    await tx.potvrdaUplate.deleteMany({ where: { donationId: d.id } });
  });
  await logAdminAkcija(adminId, "DONACIJA_NIJE_PRIMLJENA", d.userId, JSON.stringify({ donationId: d.id, obrazlozenje }));
  await obavesti(d.userId, {
    tip: "donacija_nije_primljena",
    kljuc: "notifikacije.donacija_nije_primljena",
    parametri: { iznos: Number(d.amountRSD) },
    naslov: "Uplata nije stigla",
    tekst:
      `Ni posle tri radna dana od potvrde o uplati ${Number(d.amountRSD).toLocaleString("sr-RS")} RSD sredstva nisu stigla na račun Fondacije. ` +
      "Ako je novac ipak poslat, Fondacija će utvrditi prijem čim stigne, a potvrdu možeš da pošalješ ponovo.",
    link: "/donacije",
  }).catch(() => {});
}

function proveriObrazlozenje(unos: string): string {
  const obrazlozenje = unos.trim();
  if (obrazlozenje.length < 5) throw new PotvrdaUplateGreska("Obrazloženje je obavezno.");
  return obrazlozenje;
}

/**
 * Fondacija otkazuje najavu uz koju donator nije poslao potvrdu o uplati (odluka vlasnika
 * 07.12.2026). Razlog je obavezan, a donator se obaveštava. Ništa se ne poništava — po najavi
 * ništa nije evidentirano. Ako novac po tom pozivu na broj ipak stigne, prijem se utvrđuje
 * unosom iz izvoda (`/api/admin/donacija` prima i otkazanu najavu; donacije čl. 6 st. 3).
 */
export async function otkaziNajavuFondacija(adminId: string, donationId: string, obrazlozenjeUnos: string): Promise<void> {
  const obrazlozenje = proveriObrazlozenje(obrazlozenjeUnos);
  const d = await prisma.donationRecord.findUnique({
    where: { id: donationId },
    select: { id: true, userId: true, amountRSD: true },
  });
  if (!d) throw new PotvrdaUplateGreska("Donacija nije pronađena.", 404);
  const r = await prisma.donationRecord.updateMany({
    where: { id: d.id, status: DonationStatus.PENDING, potvrdaPoslataAt: null },
    data: { status: DonationStatus.OTKAZANA, ponistenoAt: new Date(), ponistenoById: adminId, ponistenoRazlog: obrazlozenje },
  });
  if (r.count !== 1)
    throw new PotvrdaUplateGreska("Otkazuje se samo najava uz koju nije poslata potvrda o uplati.", 409);
  await logAdminAkcija(adminId, "DONACIJA_NAJAVA_OTKAZANA", d.userId, JSON.stringify({ donationId: d.id, obrazlozenje }));
  await obavesti(d.userId, {
    tip: "donacija_najava_otkazana",
    kljuc: "notifikacije.donacija_najava_otkazana",
    parametri: { iznos: Number(d.amountRSD), razlog: obrazlozenje },
    naslov: "Najava donacije je otkazana",
    tekst:
      `Fondacija je otkazala tvoju najavu donacije od ${Number(d.amountRSD).toLocaleString("sr-RS")} RSD. Razlog: ${obrazlozenje} ` +
      "Ako si novac ipak uplatio po tom pozivu na broj, Fondacija će utvrditi prijem čim stigne.",
    link: "/donacije",
  }).catch(() => {});
}

/**
 * Fondacija odbija potvrdu o uplati koja se ne odnosi na tu uplatu (tuđa, pogrešan iznos,
 * nije potvrda banke) — odmah, bez čekanja tri radna dana (odluka vlasnika 07.12.2026).
 * Razlog je obavezan, a donator se obaveštava. Potvrda se briše, a najava se vraća na čekanje
 * uplate, pa donator može da pošalje novu potvrdu. Ništa se ne upisuje i ništa se ne poništava.
 * Otisak potvrde (`potvrdaHash`) ostaje, da se ista potvrda ne prihvati za drugu donaciju.
 */
export async function odbijPotvrdu(adminId: string, donationId: string, obrazlozenjeUnos: string): Promise<void> {
  const obrazlozenje = proveriObrazlozenje(obrazlozenjeUnos);
  const d = await prisma.donationRecord.findUnique({
    where: { id: donationId },
    select: { id: true, userId: true, amountRSD: true },
  });
  if (!d) throw new PotvrdaUplateGreska("Donacija nije pronađena.", 404);
  await prisma.$transaction(async (tx) => {
    const r = await tx.donationRecord.updateMany({
      where: { id: d.id, status: DonationStatus.PENDING, potvrdaPoslataAt: { not: null } },
      data: { potvrdaPoslataAt: null },
    });
    if (r.count !== 1) throw new PotvrdaUplateGreska("Odbija se samo potvrda uz najavu koja čeka utvrđenje prijema.", 409);
    await tx.potvrdaUplate.deleteMany({ where: { donationId: d.id } });
  });
  await logAdminAkcija(adminId, "DONACIJA_POTVRDA_ODBIJENA", d.userId, JSON.stringify({ donationId: d.id, obrazlozenje }));
  await obavesti(d.userId, {
    tip: "donacija_potvrda_odbijena",
    kljuc: "notifikacije.donacija_potvrda_odbijena",
    parametri: { iznos: Number(d.amountRSD), razlog: obrazlozenje },
    naslov: "Potvrda o uplati nije prihvaćena",
    tekst:
      `Fondacija nije prihvatila potvrdu o uplati za donaciju od ${Number(d.amountRSD).toLocaleString("sr-RS")} RSD. Razlog: ${obrazlozenje} ` +
      "Najava i dalje važi: možeš da pošalješ ispravnu potvrdu ili da najavu otkažeš.",
    link: "/donacije",
  }).catch(() => {});
}
