/**
 * Spisak za poziv — „Želim da me neko nazove" (Pravilnik o dokazu stvarnosti čl. 8–13;
 * Registar radnji obrade br. 24; set 4.8.2). Ime fajla,
 * tabela `ZahtevZaRazgovor`, ruta `/api/zahtev-razgovor` i stranica
 * `/kontaktiraj-nas` ostaju (CLAUDE.md pravilo 12).
 *
 * Korisnik koji ne poznaje nijednog člana Kola dolazi na spisak po jednom od četiri
 * osnova (čl. 8 st. 1): sam zatraži razgovor (mesto, čime se bavi, kada je
 * dostupan), javna donacija od praga, novčano pokroviteljstvo, prijava gazdinstva
 * iz RPG kojom je nosilac. Za osnove van zahteva Fondacija mu samo NUDI spisak
 * (`ponudiSpisak`); broj telefona i pristanak ostavlja sam.
 *
 * Spisak vide samo članovi Kola (gost Kola ne vidi). Ime i prezime iz
 * evidencije identiteta, kad je upisano, i broj telefona otvaraju se klikom —
 * „Otvori ime i broj" — samo članu Kola koji je poziv otvorio i samo dok je
 * otvoren (`BROJ_OTVOREN_MINUTA`). Poziv je u isto vreme otvoren kod jednog člana
 * Kola, a jedan član Kola drži jedan otvoren poziv. Član Kola posle razgovora
 * korisnika UVODI u Kolo (dokaz čl. 4 st. 1, čl. 12 st. 2) — to radi `verifikacija-service.ts`
 * uz `jeOtvorioPoziv`.
 *
 * 🔴 Fondacija BELEŽI koji je član Kola podatke otvorio (čl. 10 st. 4):
 * `ZapisOtvaranjaPoziva` se upisuje u ISTOJ transakciji sa otvaranjem.
 * Zapis vidi samo administratorski tim, kroz Platformu se ne izvozi i briše se
 * gašenjem naloga pozvanog. `otvorioId`/`otvorenDo` na zahtevu nose samo TEKUĆE
 * otvaranje i brišu se zatvaranjem ili istekom; zapis otvaranja ostaje.
 *
 * 🔴 Ime i broj ne idu u obaveštenje, opis, audit log ni mejl — samo u odgovor na
 * otvaranje. Brana `spisak-za-poziv-izvor.test.ts`, `zahtev-razgovor-izvor.test.ts`.
 *
 * 🔴 Dospeće na spisak ne potvrđuje stvarnost; od njega ne zavise donacija,
 * pokroviteljstvo, gazdinstvo ni doprinos po njima (čl. 12 st. 1).
 *
 * Zahtev radi potvrde (set 4.8.3; čl. 8 st. 4, 16; osnov `POTVRDA`): gost Kola koji
 * je u Kolu najmanje 30 dana, bez usvojene prijave razmene ili oglasa i bez nadzornog
 * predmeta završenog utvrđenjem lažne verifikacije, traži razgovor sa čuvarom Kola.
 * Taj red vide i otvaraju SAMO čuvari Kola (`smeVidetiRed`). Upisnik ZRNA je prvi na
 * spisku, a Fondacija obezbeđuje poziv u roku od tri dana (`rokPozivaUpisnika`).
 */
import { after } from "next/server";
import sr from "../../../messages/sr.json";
import { prisma } from "@/lib/prisma";
import { AKT_POLITIKA } from "@/lib/verzije-akata";
import {
  DonationStatus,
  Prisma,
  UserStatus,
} from "@/generated/prisma/client";
import { obavesti } from "@/lib/notifikacije";
import { razresiMesto } from "@/lib/naselje";
import { istoIme, procitajImePrezime, PORUKA_DRUGO_IME } from "@/lib/identitet-pravila";
import { upisiIdentitet } from "./identitet";
import { oznakeZaNalog } from "./visestruki-nalog";
import { ucitajStatus, PRAG_VERIFIKACIJE } from "@/lib/protokol/status";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import {
  proveriUsloveRazgovora,
  redosledSpiska,
  rokPoziva,
  rokPozivaUpisnika,
  jePozivZakasnio,
  rokPozivaProsao,
  ROK_POZIVA_UPISNIKA_ZRNA_DANA,
  type ProveraRazgovora,
} from "@/lib/potvrda-clana-pravila";
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";
import {
  brojZakljucan,
  otvorenDoOd,
  proveriZahtev,
  type UnosZahteva,
} from "@/lib/nov-clan-pravila";
import {
  PRAG_POTVRDE_UPLATOM_RSD,
  PRISTANAK_SA_UVODJENJEM,
  jeOsnovSpiska,
  pocetakRokaUvodjenja,
  pristaoNaUvodjenje,
  smeNaSpisak,
  smeNaSpisakRadiPotvrde,
  smeVidetiRed,
  type OsnovSpiska,
} from "@/lib/spisak-za-poziv-pravila";

export * from "@/lib/nov-clan-pravila";
export * from "@/lib/spisak-za-poziv-pravila";

type Klijent = Prisma.TransactionClient | typeof prisma;

export class ZahtevGreska extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/**
 * Zapis pristanka na spisak za poziv (Politika privatnosti čl. 16 st. 3; set 5.3.2,
 * odluka vlasnika O6): šta je prihvaćeno i verzija Politike privatnosti. Prikazan
 * tekst (`kontakt.pristanak`) se ne snima; vreme nosi `createdAt` zahteva.
 */
export function zapisPristankaZahteva(osnov: string): string {
  const sta = osnov === "POTVRDA" ? "Razgovor radi potvrde" : PRISTANAK_SA_UVODJENJEM;
  return `${sta}: pristanak, Politika privatnosti ${AKT_POLITIKA.verzija}`;
}

/**
 * Uslov „član Kola koji sme da vidi spisak i otvori poziv" (tabela dozvola
 * `VIDI_SPISAK_ZA_POZIV`): potvrđen (`potvrdjenAt`) ili osnivač, aktivan.
 * 🔴 Gost Kola (verifikovan, bez `potvrdjenAt`) spisak ne vidi (čl. 10 st. 1).
 */
const POTVRDJEN_AKTIVAN = {
  status: UserStatus.ACTIVE,
  deaktiviranAt: null,
  OR: [
    { jeOsnivac: true },
    { verified: true, indeksStvarnosti: { gte: PRAG_VERIFIKACIJE }, potvrdjenAt: { not: null } },
  ],
} satisfies Prisma.UserWhereInput;

/** Čuvar Kola: osnivač ili potvrđen nosilac ZRNA (`tipKorisnika` NOSILAC_ZRNA). */
const CUVAR_AKTIVAN = {
  status: UserStatus.ACTIVE,
  deaktiviranAt: null,
  OR: [
    { jeOsnivac: true },
    {
      verified: true,
      indeksStvarnosti: { gte: PRAG_VERIFIKACIJE },
      potvrdjenAt: { not: null },
      tipKorisnika: "NOSILAC_ZRNA" as const,
    },
  ],
} satisfies Prisma.UserWhereInput;

/**
 * Uslovi iz čl. 16 st. 1 za gosta Kola: najmanje 30 dana od uvođenja, bez
 * usvojene prijave razmene (prepis poništen) ili prijave oglasa (oglas uklonjen), i
 * bez nadzornog predmeta protiv njega završenog utvrđenjem lažne verifikacije. Isto
 * proverava i potvrda telefonom (`verifikacija-service.ts`).
 */
export async function uslovRazgovoraRadiPotvrde(userId: string, db: Klijent = prisma): Promise<ProveraRazgovora> {
  const [uvodjenje, razmene, oglasi, predmeti] = await Promise.all([
    db.verifikacionaVeza.findFirst({
      where: { verifikovaniId: userId, vrsta: "UVODJENJE" },
      orderBy: { vremenskiZig: "asc" },
      select: { vremenskiZig: true },
    }),
    db.prijavaRazmene.count({ where: { protivId: userId, status: "PONISTENA" } }),
    db.prijavaOglasa.count({ where: { status: "RESENA", oglas: { sellerId: userId } } }),
    db.nadzorniPredmet.count({
      where: {
        status: "UTVRDJENA_LAZNA",
        OR: [
          { subjekt: { in: ["VERIFIKATOR", "OBA", "DEO_MREZE"] }, verifikacija: { verifikatorId: userId } },
          { subjekt: { in: ["VERIFIKOVANI", "OBA", "DEO_MREZE"] }, verifikacija: { verifikovaniId: userId } },
          { subjekt: { in: ["VERIFIKATOR", "OBA", "DEO_MREZE"] }, potvrdaClana: { potvrdioId: userId } },
          { subjekt: { in: ["VERIFIKOVANI", "OBA", "DEO_MREZE"] }, potvrdaClana: { potvrdjeniId: userId } },
        ],
      },
    }),
  ]);
  return proveriUsloveRazgovora({
    uvedenAt: uvodjenje?.vremenskiZig ?? null,
    usvojenihPrijava: razmene + oglasi,
    utvrdjenihLaznih: predmeti,
    sada: new Date(),
  });
}

/** Poruka za neispunjen uslov iz čl. 16 st. 1 (srpski original; ekran ide kroz ključeve). */
export function porukaUslovaRazgovora(p: ProveraRazgovora): string {
  if (p.ok) return "";
  if (p.uslov === "PRIJAVA")
    return "Razgovor radi potvrde nije moguć: protiv tebe je usvojena prijava razmene ili prijava oglasa.";
  if (p.uslov === "NADZOR")
    return "Razgovor radi potvrde nije moguć: u nadzornom predmetu protiv tebe utvrđeno je da je potvrda lažna.";
  return p.odDana
    ? `Razgovor radi potvrde moguć je posle 30 dana u Kolu, od ${p.odDana.toLocaleDateString("sr-RS")}.`
    : "Razgovor radi potvrde moguć je posle 30 dana u Kolu.";
}

/** Da li je gost Kola upisao ZRNO (prvo mesto na spisku, čl. 8 st. 4). */
export async function upisaoZrno(userId: string, db: Klijent = prisma): Promise<boolean> {
  const z = await db.zrnoStanje.findUnique({ where: { userId }, select: { slobodno: true, aktivno: true } });
  return !!z && z.slobodno + z.aktivno > 0;
}

/** Ko je od ovih naloga upisao ZRNO — jedan upit za ceo spisak. */
async function upisniciZrna(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const z = await prisma.zrnoStanje.findMany({
    where: { userId: { in: ids } },
    select: { userId: true, slobodno: true, aktivno: true },
  });
  return new Set(z.filter((x) => x.slobodno + x.aktivno > 0).map((x) => x.userId));
}

/** Poslednje otvaranje po pozvanom — jedan upit za ceo spisak. */
async function poslednjaOtvaranja(ids: string[]): Promise<Map<string, Date>> {
  if (ids.length === 0) return new Map();
  const o = await prisma.zapisOtvaranjaPoziva.groupBy({
    by: ["pozvaniId"],
    where: { pozvaniId: { in: ids } },
    _max: { otvorenoAt: true },
  });
  return new Map(o.flatMap((x) => (x._max.otvorenoAt ? [[x.pozvaniId, x._max.otvorenoAt] as const] : [])));
}

/** Sopstveni upis na spisak (bez obzira na to da li je poziv trenutno otvoren). */
export async function mojZahtev(userId: string) {
  const z = await prisma.zahtevZaRazgovor.findUnique({
    where: { userId },
    select: { id: true, osnov: true, mesto: true, opis: true, dostupnost: true, telefon: true, createdAt: true, pristanakTekst: true },
  });
  if (!z) return null;
  const { pristanakTekst, ...ostalo } = z;
  return {
    ...ostalo,
    createdAt: z.createdAt.toISOString(),
    // Kod mu za poziv ne treba (dokaz stvarnosti čl. 15 st. 4).
    bezKoda: pristaoNaUvodjenje({ osnov: z.osnov, pristanakTekst }),
  };
}

/**
 * Podaci za obrazac (set 4.8.4, N4-M2): ime, mesto i broj sa profila. Potvrđeno ime
 * se ovde ne menja (jedan nalog, jedno ime; set 5.3.2, O5).
 */
export async function podaciZaSpisak(userId: string) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { location: true, telefon: true, podaci: { select: { punoIme: true, imePotvrdjenoAt: true } } },
  });
  return {
    imePrezime: u?.podaci?.punoIme ?? "",
    imeUpisano: !!u?.podaci?.imePotvrdjenoAt && !!u?.podaci?.punoIme,
    mesto: u?.location ?? "",
    telefon: u?.telefon ?? "",
  };
}

/**
 * Osnovi van zahteva po kojima korisnik SME na spisak (čl. 8 st. 1 t. 2 i 3).
 * Zahtev (t. 1) je uvek moguć i ne navodi se. Prazan niz za svakog ko nije korisnik.
 *
 *  - DONACIJA: javna, potvrđena, jedna uplata od praga, ime uplatioca iz izvoda se
 *    poklapa sa imenom uz donaciju, a uplatilac ne stoji uz drugi nalog (C-1);
 *  - GAZDINSTVO_RPG (ime osnova ostaje): postavio je tri oglasa domaće hrane i oni
 *    su kod Fondacije ili ih je ona odobrila.
 */
export async function osnoviZaSpisak(userId: string): Promise<OsnovSpiska[]> {
  const status = await ucitajStatus(userId);
  if (!status || !smeNaSpisak(status)) return [];

  const osnovi: OsnovSpiska[] = [];

  const donacije = await prisma.donationRecord.findMany({
    where: {
      userId,
      javno: true,
      status: DonationStatus.CONFIRMED,
      amountRSD: { gte: PRAG_POTVRDE_UPLATOM_RSD },
      uplatilac: { not: null },
    },
    select: { donatorIme: true, uplatilac: true, uplatilacKljuc: true },
  });
  for (const d of donacije) {
    if (!istoIme(d.donatorIme, d.uplatilac)) continue;
    const drugi = d.uplatilacKljuc
      ? await prisma.donationRecord.count({ where: { uplatilacKljuc: d.uplatilacKljuc, userId: { not: userId } } })
      : 0;
    if (drugi === 0) {
      osnovi.push("DONACIJA");
      break;
    }
  }

  const domacaHrana = await prisma.proizvodjacHrane.count({ where: { userId, status: { not: "PONISTEN" } } });
  if (domacaHrana > 0) osnovi.push("GAZDINSTVO_RPG");

  return osnovi;
}

/**
 * Upis ili izmena na spisku. Upisuje se samo KORISNIK — aktivan, koga
 * niko nije uveo u Kolo (gost Kola i član Kola se odbijaju).
 * Osnov van zahteva mora da postoji (`osnoviZaSpisak`). Prvi upis obaveštava SAMO
 * članove Kola (zvonce i push, bez imena, broja i mejla — radnja br. 24).
 */
export async function posaljiZahtev(userId: string, unos: Omit<UnosZahteva, "mesto"> & { mesto: unknown }) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { status: true, deaktiviranAt: true, pseudonim: true, telefonZaPozivAt: true },
  });
  if (!u || u.deaktiviranAt || u.status !== UserStatus.ACTIVE) throw new ZahtevGreska("Nalog nije aktivan.", 403);
  const status = await ucitajStatus(userId);
  const osnov: OsnovSpiska = unos.osnov === undefined ? "ZAHTEV" : unos.osnov;
  if (!jeOsnovSpiska(osnov)) throw new ZahtevGreska("Nepoznat osnov.", 400);

  if (osnov === "POTVRDA") {
    // Zahtev radi potvrde (čl. 16 st. 2) — samo gost Kola koji ispunjava uslove.
    if (!status || !smeNaSpisakRadiPotvrde(status))
      throw new ZahtevGreska("Razgovor radi potvrde traži gost Kola.", 409);
    const uslov = await uslovRazgovoraRadiPotvrde(userId);
    if (!uslov.ok) throw new ZahtevGreska(porukaUslovaRazgovora(uslov), 403);
  } else if (!status || !smeNaSpisak(status)) {
    throw new ZahtevGreska("Već si u Kolu. Spisak za poziv je za one koje niko nije uveo.", 409);
  }
  if (osnov !== "ZAHTEV" && osnov !== "POTVRDA" && !(await osnoviZaSpisak(userId)).includes(osnov))
    throw new ZahtevGreska("Fondacija nije utvrdila osnov po kome bi došao na spisak. Pošalji zahtev za razgovor.", 403);

  const mesto = unos.mesto === null || unos.mesto === undefined || unos.mesto === "" ? null : razresiMesto(unos.mesto);
  const provera = proveriZahtev({ ...unos, osnov, mesto });
  if (!provera.ok) throw new ZahtevGreska(provera.razlog, provera.status);
  const ime = procitajImePrezime(unos.imePrezime);
  if (!ime.ok) throw new ZahtevGreska(ime.razlog, 400);

  // Ime i prezime, mesto i broj ostaju uz nalog (set 4.8.4, N4-M2): ime u evidenciji
  // identiteta (Pravilnik čl. 31 st. 2, peti izvor), mesto i broj na profilu. Jedan nalog,
  // jedno ime — drugo ime ne prepisuje upisano. Porede se sa drugim nalozima
  // (`visestruki-nalog.ts`), a poređenje ništa ne blokira.
  const ishodImena = await upisiIdentitet(userId, ime.imePrezime, "SPISAK_ZA_POZIV");
  if (ishodImena === "RAZLIKUJE_SE") throw new ZahtevGreska(PORUKA_DRUGO_IME, 409);
  await prisma.user.update({
    where: { id: userId },
    data: { location: mesto, telefon: unos.telefon.trim(), telefonZaPozivAt: u.telefonZaPozivAt ?? new Date() },
  });

  const podaci = {
    osnov,
    mesto,
    opis: unos.opis.trim() || null,
    dostupnost: unos.dostupnost.trim() || null,
    telefon: unos.telefon.trim(),
    // Set 5.3.2 (O6): beleži se šta je prihvaćeno i verzija Politike, ne prikazan tekst.
    pristanakTekst: zapisPristankaZahteva(osnov),
  };
  const postojao = await prisma.zahtevZaRazgovor.findUnique({ where: { userId }, select: { id: true } });
  await prisma.zahtevZaRazgovor.upsert({
    where: { userId },
    create: { userId, ...podaci },
    update: podaci,
  });

  if (!postojao) {
    const pseudonim = u.pseudonim;
    after(() => obavestiClanoveKola(userId, pseudonim, mesto ?? "", osnov));
  }
}

/** Korisnik povlači pristanak — upis na spisku se briše zajedno sa brojem. */
export async function povuciZahtev(userId: string) {
  await prisma.zahtevZaRazgovor.deleteMany({ where: { userId } });
}

/**
 * Uklanjanje sa spiska pri SVAKOJ verifikaciji korisnika — i uvođenju i potvrdi
 * (dokaz stvarnosti čl. 12 st. 3). Potvrda gosta Kola ovo ne zove: on na spisku ni
 * ne može biti. Vraća da li je korisnik bio na spisku (ugovor sa
 * `verifikacija-service.ts`). Zapis otvaranja ostaje (čuva se dok postoji nalog
 * pozvanog). Ne baca na praznom spisku.
 */
export async function ukloniSaSpiskaPoVerifikaciji(
  userId: string,
  tx: Klijent = prisma,
): Promise<{ bioNaSpisku: boolean }> {
  const r = await tx.zahtevZaRazgovor.deleteMany({ where: { userId } });
  return { bioNaSpisku: r.count > 0 };
}

/**
 * Da li je verifikator ikad otvorio poziv ovog korisnika (`ZapisOtvaranjaPoziva`).
 * Ugovor sa `verifikacija-service.ts`: verifikacija posle otvorenog poziva je
 * uvođenje u Kolo (dokaz čl. 4 st. 1; otvoreno pitanje 1 specifikacije).
 */
export async function jeOtvorioPoziv(verifikatorId: string, pozvaniId: string, tx: Klijent = prisma): Promise<boolean> {
  const n = await tx.zapisOtvaranjaPoziva.count({ where: { otvorioId: verifikatorId, pozvaniId } });
  return n > 0;
}

/**
 * Zahtev po kome član Kola sme da uvede korisnika bez koda (čl. 15 st. 4): korisnik je na
 * to pristao, a baš taj član je otvorio poziv posle dolaska na spisak i u roku
 * (`pocetakRokaUvodjenja`). Ne proverava da li je razgovora bilo — to izjavljuje član Kola.
 */
export async function zahtevZaUvodjenje(clanId: string, zahtevId: string, tx: Klijent = prisma): Promise<{ userId: string }> {
  const z = await tx.zahtevZaRazgovor.findUnique({
    where: { id: zahtevId },
    select: {
      userId: true,
      osnov: true,
      pristanakTekst: true,
      createdAt: true,
      user: { select: { status: true, deaktiviranAt: true } },
    },
  });
  if (!z || z.user.status !== UserStatus.ACTIVE || z.user.deaktiviranAt)
    throw new ZahtevGreska("Ova osoba više nije na spisku.", 404);
  if (!pristaoNaUvodjenje(z))
    throw new ZahtevGreska("Za ovu osobu treba kod. Unesi kod koji ti izdiktira.", 409);
  const rok = pocetakRokaUvodjenja();
  const otvaranja = await tx.zapisOtvaranjaPoziva.count({
    where: { otvorioId: clanId, pozvaniId: z.userId, otvorenoAt: { gte: z.createdAt > rok ? z.createdAt : rok } },
  });
  if (otvaranja === 0) throw new ZahtevGreska("Prvo otvori ime i broj.", 409);
  return { userId: z.userId };
}

/** Link na obrazac sa unapred izabranim osnovom (ruta ostaje — pravilo 12). */
export function linkSpiska(osnov: OsnovSpiska): string {
  return osnov === "ZAHTEV" ? "/kontaktiraj-nas" : `/kontaktiraj-nas?osnov=${osnov}`;
}

const PONUDA: Record<Exclude<OsnovSpiska, "ZAHTEV" | "POTVRDA">, string> = {
  DONACIJA: "Fondacija je utvrdila prijem tvoje donacije.",
  POKROVITELJSTVO: "Fondacija je utvrdila prijem pokroviteljstva po tvojoj prijavi.",
  GAZDINSTVO_RPG: "Tvoji oglasi domaće hrane su kod Fondacije.",
};

/**
 * Ponuda spiska posle donacije, pokroviteljstva ili oglasa domaće hrane (čl. 8 st.
 * 1 t. 2–4): obaveštenje sa linkom na „Želim da me neko nazove". Korisnik na
 * spisak dolazi tek kad sam ostavi broj i pristanak. Šalje se samo korisniku koji
 * još nije na spisku.
 *
 * 🔴 Ne baca i ništa ne menja: donacija, pokroviteljstvo i domaća hrana, i doprinos
 * po njima, od ovoga ne zavise (čl. 12 st. 1).
 */
export async function ponudiSpisak(userId: string, osnov: OsnovSpiska): Promise<void> {
  try {
    if (osnov === "ZAHTEV" || osnov === "POTVRDA") return;
    const u = await prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, deaktiviranAt: true },
    });
    if (!u || u.deaktiviranAt || u.status !== UserStatus.ACTIVE) return;
    const status = await ucitajStatus(userId);
    if (!status || !smeNaSpisak(status)) return;
    const vec = await prisma.zahtevZaRazgovor.findUnique({ where: { userId }, select: { id: true } });
    if (vec) return;
    await obavesti(userId, {
      tip: "spisak_ponuda",
      kljuc: `notifikacije.spisak_ponuda_${osnov.toLowerCase()}`,
      naslov: "Želiš li da te neko nazove?",
      tekst:
        `${PONUDA[osnov]} Ako ne poznaješ nijednog člana Kola, možeš na spisak za poziv: ` +
        "pozvaće te član Kola i posle razgovora može da te uvede u Kolo. Ostavljaš broj " +
        "telefona i pristanak; ništa od toga nije uslov za ono što si već uradio.",
      link: linkSpiska(osnov),
      email: false,
    });
  } catch (e) {
    console.error("[spisak-za-poziv] ponuda nije poslata", { userId, osnov, e });
  }
}

/**
 * Obaveštenje članovima Kola da je neko nov na spisku. Samo pseudonim — bez imena,
 * broja i mejla (zvonce i push; radnja br. 24). Zahtev radi potvrde ide samo čuvarima
 * Kola; Fondacija dobija upozorenje sa rokom poziva — tri dana za upisnika ZRNA, sedam za
 * sve ostale (čl. 11).
 * Ne baca — upis je već sačuvan.
 */
async function obavestiClanoveKola(autorId: string, pseudonim: string, mesto: string, osnov: OsnovSpiska = "ZAHTEV") {
  try {
    const radiPotvrde = osnov === "POTVRDA";
    const primaoci = await prisma.user.findMany({
      where: { ...(radiPotvrde ? CUVAR_AKTIVAN : POTVRDJEN_AKTIVAN), id: { not: autorId } },
      select: { id: true },
    });
    for (const p of primaoci) {
      await obavesti(
        p.id,
        radiPotvrde
          ? {
              tip: "spisak_nov",
              kljuc: "notifikacije.spisak_nov_potvrda",
              parametri: { pseudonim },
              naslov: "Gost Kola traži razgovor",
              tekst: `„${pseudonim}" je gost Kola i traži razgovor radi potvrde sa čuvarom Kola.`,
              link: "/verifikacija#zahtevi",
              email: false,
            }
          : {
              // Jedna poruka, sa mestom (krug 9, 20.12.2026). Raniji redovi sa ključem
              // `spisak_nov` prikazuju sačuvan tekst, jer tog ključa više nema.
              tip: "spisak_nov",
              kljuc: "notifikacije.zahtev_razgovor",
              parametri: { pseudonim, mesto },
              naslov: "Neko želi da ga neko nazove",
              tekst: `„${pseudonim}" iz mesta ${mesto} ne poznaje nikoga u Kolu i čeka poziv. Možda ga poznaješ.`,
              link: "/verifikacija#zahtevi",
              email: false,
            },
      ).catch(() => {});
    }
    if (radiPotvrde && (await upisaoZrno(autorId))) {
      const rok = rokPozivaUpisnika(new Date()).toLocaleDateString("sr-RS");
      await posaljiAdminAlert(
        "Upisnik ZRNA čeka poziv radi potvrde",
        `„${pseudonim}" je upisao ZRNO i traži razgovor radi potvrde. Fondacija obezbeđuje da ga čuvar Kola pozove najkasnije do ${rok} (Pravilnik o dokazu stvarnosti čl. 11).`,
        { mejl: "odmah" },
      );
    } else {
      // Rok od sedam dana važi za svakoga na spisku (čl. 11, set 4.8.3); Fondacija ga
      // ne može obezbediti ako ne zna da je neko dospeo na spisak. Bez pseudonima:
      // upozorenje ide i van EU (mejl, Telegram), a ko je na spisku vidi se na Potvrdama.
      const rok = rokPoziva(new Date(), false).toLocaleDateString("sr-RS");
      await posaljiAdminAlert(
        "Nov zahtev na spisku za poziv",
        `Neko je dospeo na spisak za poziv${radiPotvrde ? " radi potvrde" : ""}. Fondacija obezbeđuje da ga ${radiPotvrde ? "čuvar" : "član"} Kola pozove najkasnije do ${rok} (Pravilnik o dokazu stvarnosti čl. 11).`,
        { mejl: "odmah" },
      );
    }
  } catch (e) {
    console.error("[spisak-za-poziv] obaveštenje nije poslato", e);
  }
}

async function proveriClanaKola(userId: string): Promise<StatusUcesnika> {
  const u = await prisma.user.findFirst({ where: { id: userId, ...POTVRDJEN_AKTIVAN }, select: { id: true } });
  const status = u ? await ucitajStatus(userId) : null;
  if (!u || !status) throw new ZahtevGreska("Spisak za poziv vide samo članovi Kola.", 403);
  return status as StatusUcesnika;
}

/**
 * Spisak za poziv za člana Kola. 🔴 Ne vraća ni ime ni broj telefona — oni dolaze
 * samo u odgovoru na otvaranje (`otvoriPoziv`). Uz svaki red ide da li je poziv
 * zaključan kod drugog člana i da li je otvoren baš posmatraču.
 */
export async function spisakZaPoziv(posmatracId: string) {
  const posmatrac = await proveriClanaKola(posmatracId);
  const sada = new Date();
  const upitSpiska = prisma.zahtevZaRazgovor.findMany({
    where: {
      userId: { not: posmatracId },
      user: { status: UserStatus.ACTIVE, deaktiviranAt: null },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      osnov: true,
      mesto: true,
      opis: true,
      dostupnost: true,
      createdAt: true,
      pristanakTekst: true,
      otvorioId: true,
      otvorenDo: true,
      user: { select: { id: true, pseudonim: true } },
    },
  });
  // Isteklo otvaranje se ovde čita po vremenu (`brojZakljucan`), pa čišćenje ne mora da prethodi.
  const [redovi, mojiZapisi] = await Promise.all([
    upitSpiska,
    prisma.zapisOtvaranjaPoziva.findMany({
      where: { otvorioId: posmatracId, otvorenoAt: { gte: pocetakRokaUvodjenja(sada) } },
      orderBy: { otvorenoAt: "asc" },
      select: { pozvaniId: true, otvorenoAt: true },
    }),
    ocistiIstekla(sada),
  ]);
  // Zahtev radi potvrde vide samo čuvari Kola (čl. 10 st. 1); upisnik ZRNA je prvi.
  const vidljivi = redovi.filter((z) => smeVidetiRed(z.osnov, posmatrac));
  // Moja otvaranja u roku za uvođenje bez koda (čl. 15 st. 4), poslednje po pozvanom.
  const mojaOtvaranja = new Map(mojiZapisi.map((o) => [o.pozvaniId, o.otvorenoAt] as const));
  const [zrno, otvaranja] = await Promise.all([
    upisniciZrna(vidljivi.filter((z) => z.osnov === "POTVRDA").map((z) => z.user.id)),
    poslednjaOtvaranja(vidljivi.map((z) => z.user.id)),
  ]);
  const sPrioritetom = vidljivi.map((z) => {
    const prioritet = zrno.has(z.user.id);
    const poslednje = otvaranja.get(z.user.id);
    const otvorenPosleUlaska = !!poslednje && poslednje >= z.createdAt;
    return {
      ...z,
      prioritet,
      otvorenPosleUlaska,
      // Isti uslov kao crveni krug u meniju (`jePozivZakasnio`); računa se pre
      // redosleda, jer kome je rok prošao ide odmah posle upisnika ZRNA.
      zakasnio: jePozivZakasnio(z.createdAt, prioritet, otvorenPosleUlaska, sada),
    };
  });
  return redosledSpiska(sPrioritetom).map((z) => {
    const zakljucan = brojZakljucan(z.otvorenDo, sada);
    const moj = zakljucan && z.otvorioId === posmatracId;
    const otvarao = mojaOtvaranja.get(z.user.id);
    const bezKoda = pristaoNaUvodjenje(z);
    return {
      id: z.id,
      osnov: z.osnov,
      prioritet: z.prioritet,
      rokPozivaDo: rokPoziva(z.createdAt, z.prioritet).toISOString(),
      rokProsao: rokPozivaProsao(z.createdAt, z.prioritet, sada),
      zakasnio: z.zakasnio,
      mesto: z.mesto,
      opis: z.opis,
      dostupnost: z.dostupnost,
      createdAt: z.createdAt.toISOString(),
      clan: z.user,
      zakljucan: zakljucan && !moj,
      otvorenMeni: moj,
      bezKoda,
      mozeUvodjenje: bezKoda && !!otvarao && otvarao >= z.createdAt,
      otvorenDo: moj ? z.otvorenDo?.toISOString() ?? null : null,
    };
  });
}

/**
 * Zahtevi na spisku čiji je rok poziva prošao, a ime i broj niko nije otvorio
 * (`jePozivZakasnio`). Samo živi punoletni nalozi, kao spisak. Ne vraća ni ime
 * ni pseudonim — služi samo za broj (crveni krug) i podsetnik Fondaciji.
 */
async function zakasneliPozivi(sada: Date = new Date()) {
  const redovi = await prisma.zahtevZaRazgovor.findMany({
    where: {
      createdAt: { lt: new Date(sada.getTime() - ROK_POZIVA_UPISNIKA_ZRNA_DANA * 24 * 3600 * 1000) },
      user: { status: UserStatus.ACTIVE, deaktiviranAt: null },
    },
    select: { userId: true, osnov: true, createdAt: true },
  });
  // Zove ga `/api/me` na svakih pola minuta, pa se baza pita jednom za sve redove.
  const [zrno, otvaranja] = await Promise.all([
    upisniciZrna(redovi.filter((z) => z.osnov === "POTVRDA").map((z) => z.userId)),
    poslednjaOtvaranja(redovi.map((z) => z.userId)),
  ]);
  return redovi
    .filter((z) => {
      const poslednje = otvaranja.get(z.userId);
      return jePozivZakasnio(z.createdAt, zrno.has(z.userId), !!poslednje && poslednje >= z.createdAt, sada);
    })
    .map((z) => ({ userId: z.userId, osnov: z.osnov }));
}

/**
 * Broj zakasnelih poziva za crveni krug. Administrator vidi sve; član Kola samo
 * redove koje sme da vidi na spisku (`smeVidetiRed` — zahtev radi potvrde samo
 * čuvar), bez sopstvenog. Korisnik i gost Kola dobijaju nulu.
 */
export async function brojZakasnelihPoziva(posmatracId: string, admin: boolean): Promise<number> {
  const zakasneli = await zakasneliPozivi();
  if (zakasneli.length === 0) return 0;
  if (admin) return zakasneli.length;
  const status = await ucitajStatus(posmatracId);
  if (!status) return 0;
  return zakasneli.filter((z) => z.userId !== posmatracId && smeVidetiRed(z.osnov, status as StatusUcesnika)).length;
}

/**
 * Dnevni podsetnik Fondaciji dok ima zakasnelih poziva (poziva ga jutarnji cron
 * `potvrde-uslov`). Bez pseudonima — upozorenje ide i van EU, kao `obavestiClanoveKola`.
 * Ne baca.
 */
export async function podsetiNaZakasnelePozive(): Promise<number> {
  try {
    const n = (await zakasneliPozivi()).length;
    if (n > 0) {
      await posaljiAdminAlert(
        "Pozivi sa spiska kasne",
        `Na spisku za poziv ${n === 1 ? "je jedan zahtev" : `je ${n} zahteva`} čiji je rok prošao, a ime i broj niko nije otvorio. Fondacija obezbeđuje poziv (Pravilnik o dokazu stvarnosti čl. 11) — spisak je na stranici Potvrde.`,
        { mejl: "odmah" },
      );
    }
    return n;
  } catch (e) {
    console.error("[spisak-za-poziv] podsetnik nije poslat", e);
    return 0;
  }
}

/**
 * Briše TEKUĆE otvaranje čiji je rok prošao (oslobađa poziv za ostale). Zapis o
 * tome ko je otvarao (`ZapisOtvaranjaPoziva`) se ne dira.
 */
async function ocistiIstekla(sada: Date) {
  await prisma.zahtevZaRazgovor.updateMany({
    where: { otvorenDo: { lte: sada } },
    data: { otvorioId: null, otvorenDo: null },
  });
}

/**
 * „Otvori ime i broj" (dokaz stvarnosti čl. 10 st. 2). Uspeva samo ako poziv nije otvoren
 * kod drugog člana Kola i ako posmatrač nema drugi otvoren poziv; uslov je u samom
 * `updateMany`, pa je otvaranje atomično. U ISTOJ transakciji se upisuje
 * `ZapisOtvaranjaPoziva` (čl. 10 st. 4). Ponovni prikaz poziva koji je posmatraču
 * već otvoren ne produžava rok i ne pravi nov zapis.
 *
 * Vraća ime i prezime iz evidencije identiteta SAMO kad je upisano (za korisnika
 * bez upisanog imena otvara se samo broj), broj telefona i rok.
 */
/**
 * Otvaranje poziva. Izjava o poverljivosti pre prvog otvaranja je ukinuta (set 5.3.2,
 * odluka vlasnika O3): član Kola ime i broj koristi samo za taj razgovor (dokaz
 * stvarnosti čl. 10 st. 3), a zapis ko je poziv otvorio ostaje (st. 4).
 * `User.poverljivostPozivaAt` se više ne upisuje; zatečene vrednosti ostaju kao istorija.
 */
export async function otvoriPoziv(posmatracId: string, zahtevId: string) {
  const posmatrac = await proveriClanaKola(posmatracId);
  const sada = new Date();
  await ocistiIstekla(sada);
  return prisma.$transaction(async (tx) => {
    const drugi = await tx.zahtevZaRazgovor.findFirst({
      where: { otvorioId: posmatracId, otvorenDo: { gt: sada }, id: { not: zahtevId } },
      select: { id: true },
    });
    if (drugi) throw new ZahtevGreska("Već imaš jedan otvoren poziv. Zatvori ga pre nego što otvoriš drugi.", 409);

    const z = await tx.zahtevZaRazgovor.findUnique({
      where: { id: zahtevId },
      select: { userId: true, osnov: true, otvorioId: true, otvorenDo: true },
    });
    if (!z) throw new ZahtevGreska("Ova osoba više nije na spisku.", 404);
    if (!smeVidetiRed(z.osnov, posmatrac))
      throw new ZahtevGreska("Zahtev radi potvrde otvara samo čuvar Kola.", 403);
    if (z.userId === posmatracId) throw new ZahtevGreska("To si ti.", 400);

    const vecMoj = z.otvorioId === posmatracId && brojZakljucan(z.otvorenDo, sada);
    if (!vecMoj) {
      const r = await tx.zahtevZaRazgovor.updateMany({
        where: { id: zahtevId, otvorenDo: null },
        data: { otvorioId: posmatracId, otvorenDo: otvorenDoOd(sada) },
      });
      if (r.count !== 1)
        throw new ZahtevGreska("Ime i broj je upravo otvorio drugi član Kola. Pokušaj malo kasnije.", 409);
      // 🔴 Fondacija beleži ko je podatke otvorio — u istoj transakciji sa otvaranjem.
      await tx.zapisOtvaranjaPoziva.create({ data: { pozvaniId: z.userId, otvorioId: posmatracId } });
    }

    const posle = await tx.zahtevZaRazgovor.findUniqueOrThrow({
      where: { id: zahtevId },
      select: { telefon: true, otvorenDo: true },
    });
    const podaci = await tx.userPodaci.findUnique({
      where: { userId: z.userId },
      select: { punoIme: true },
    });
    return {
      imePrezime: podaci?.punoIme ?? null,
      telefon: posle.telefon,
      otvorenDo: posle.otvorenDo!.toISOString(),
      pozvaniId: z.userId,
    };
  }).then(async ({ pozvaniId, ...r }) => ({
    ...r,
    // N4-M2: da li isti broj ili isto ime stoje uz drugi nalog — mesto, bez pseudonima.
    oznake: await oznakeZaNalog(pozvaniId),
  }));
}

/** Zatvaranje poziva pre isteka — oslobađa ga za ostale. Zapis otvaranja ostaje. */
export async function zatvoriPoziv(posmatracId: string, zahtevId: string) {
  await prisma.zahtevZaRazgovor.updateMany({
    where: { id: zahtevId, otvorioId: posmatracId },
    data: { otvorioId: null, otvorenDo: null },
  });
}

/**
 * „Skini sa spiska" (dokaz stvarnosti čl. 12 st. 5; set 5.3.9; odluka vlasnika
 * 22.12.2026): kad je rok poziva prošao, a korisnik nije uveden u Kolo, odnosno
 * potvrđen, član Kola koji je poziv OTVORIO može ga skinuti dok je poziv otvoren.
 * Skinuti dobija obaveštenje i sam se vraća na spisak — nov upis nosi nov
 * `createdAt`, pa rok teče iznova. Zapis otvaranja ostaje.
 */
export async function skiniSaSpiska(posmatracId: string, zahtevId: string) {
  await proveriClanaKola(posmatracId);
  const sada = new Date();
  const z = await prisma.zahtevZaRazgovor.findUnique({
    where: { id: zahtevId },
    select: { userId: true, osnov: true, createdAt: true, otvorioId: true, otvorenDo: true },
  });
  if (!z) throw new ZahtevGreska("Ova osoba više nije na spisku.", 404);
  if (z.otvorioId !== posmatracId || !brojZakljucan(z.otvorenDo, sada))
    throw new ZahtevGreska("Prvo otvori ime i broj.", 409);
  const upisnik = z.osnov === "POTVRDA" && (await upisaoZrno(z.userId));
  if (!rokPozivaProsao(z.createdAt, upisnik, sada)) throw new ZahtevGreska("Rok za poziv još nije prošao.", 409);
  // Uslov otvaranja stoji i u samom brisanju: isteklo ili tuđe otvaranje ne briše ništa.
  const r = await prisma.zahtevZaRazgovor.deleteMany({
    where: { id: zahtevId, otvorioId: posmatracId, otvorenDo: { gt: sada } },
  });
  if (r.count !== 1) throw new ZahtevGreska("Prvo otvori ime i broj.", 409);
  after(() => obavestiSkinutog(z.userId, z.osnov));
}

/** Obaveštenje skinutom sa spiska. Ne nosi ni ime ni broj. Ne baca — upis je već obrisan. */
async function obavestiSkinutog(userId: string, osnov: OsnovSpiska) {
  const radiPotvrde = osnov === "POTVRDA";
  const dugme = radiPotvrde ? "Želim da me neko nazove radi potvrde" : "Želim da me neko nazove";
  try {
    await obavesti(userId, {
      tip: "spisak_skinut",
      kljuc: radiPotvrde ? "notifikacije.spisak_skinut_potvrda" : "notifikacije.spisak_skinut",
      naslov: "Više nisi na spisku za poziv",
      tekst: `Rok za poziv je prošao, a razgovor nije uspeo. Kad ti bude odgovaralo, klikni ponovo „${dugme}“.`,
      link: linkSpiska(osnov),
    });
  } catch (e) {
    console.error("[spisak-za-poziv] obaveštenje o skidanju nije poslato", e);
  }
}

/**
 * Zapisi otvaranja za administratorski tim (čl. 10 st. 4; radnja br. 24): samo
 * pseudonim člana Kola, pseudonim pozvanog i vreme — bez imena i broja.
 */
export async function zapisiOtvaranja(opcije: { pseudonim?: string; limit?: number } = {}) {
  const q = opcije.pseudonim?.trim().toLowerCase();
  const redovi = await prisma.zapisOtvaranjaPoziva.findMany({
    where: q
      ? { OR: [{ otvorio: { pseudonimLower: q } }, { pozvani: { pseudonimLower: q } }] }
      : undefined,
    orderBy: { otvorenoAt: "desc" },
    take: Math.min(Math.max(opcije.limit ?? 200, 1), 500),
    select: {
      id: true,
      otvorenoAt: true,
      otvorio: { select: { id: true, pseudonim: true } },
      pozvani: { select: { id: true, pseudonim: true } },
    },
  });
  return redovi.map((r) => ({ ...r, otvorenoAt: r.otvorenoAt.toISOString() }));
}
