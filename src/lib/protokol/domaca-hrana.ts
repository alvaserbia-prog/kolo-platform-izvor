import { prisma } from "@/lib/prisma";
import { DoprinosStatus, Prisma, ProizvodjacStatus, TransactionType } from "@/generated/prisma/client";
import { obavesti } from "@/lib/notifikacije";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { logAdminAkcija } from "@/lib/audit";
import { razresiNaselje, PORUKA_MESTO_IZ_SPISKA } from "@/lib/naselje";
import { koordinateZaMesto } from "@/lib/udaljenost";
import { deoOtvorenZaMesto, drzavaMesta, tackaUDrzavi } from "@/lib/drzava-pravila";
import {
  IZNOS_DOMACA_HRANA,
  KATEGORIJA_HRANE,
  MAX_ADRESA_PROIZVODJACA,
  MIN_OGLASA_DOMACE_HRANE,
  gazdinstvoZaPreuzimanje,
  racunaSeUTri,
} from "@/lib/domaca-hrana-pravila";
import { oglasIspunjavaMinimum } from "@/lib/doprinos-pravila";
import { emitujPoen } from "./emisija";
import { PROTOKOL_WALLET_ID } from "./zrno";
import { IZBOR_STATUSA, ucitajStatus, jeVerifikovan, statusUcesnika } from "./status";

export * from "@/lib/domaca-hrana-pravila";

/**
 * Proizvođač domaće hrane (odluke vlasnika 23.12.2026).
 *
 * Tok: tri oglasa označena kao domaća hrana → red `ProizvodjacHrane` NA_PREGLEDU →
 * Fondacija odobrava (6.000 POEN-a se BELEŽI, a evidentira kad je lice u Kolu) ili vraća
 * uz razlog → proizvođač unosi mesto (obavezno) i, ako hoće, adresu za mapu.
 *
 * 🔴 Doprinos je red u `DoprinosGazdinstva` (ime tabele ostaje, pravilo 12), isti kanal kao
 * ranije doprinos gazdinstva: `aktivanKljuc @unique` tako sam drži „5.000 samo jednom po
 * licu”, i za onoga ko ga je dobio preko gazdinstva dok se ono prijavljivalo.
 *
 * 🔴 Pregledom oglasa se ne potvrđuje stvarnost lica i ne jemči poreklo hrane.
 */

export class DomacaHranaGreska extends Error {
  status: number;
  constructor(poruka: string, status = 400) {
    super(poruka);
    this.status = status;
  }
}

const OGLAS_ZA_PREGLED = {
  id: true, tip: true, title: true, description: true, category: true, location: true, images: true,
  domacaHranaAt: true, createdAt: true,
} satisfies Prisma.MarketplaceListingSelect;

/** Važeći oglasi domaće hrane jednog lica (oni koji se računaju u tri). */
export async function oglasiDomaceHrane(userId: string) {
  const oglasi = await prisma.marketplaceListing.findMany({
    where: {
      sellerId: userId, tip: "PONUDA", category: KATEGORIJA_HRANE, status: "ACTIVE",
      uklonjenAt: null, domacaHranaAt: { not: null },
    },
    orderBy: { createdAt: "asc" },
    select: OGLAS_ZA_PREGLED,
  });
  return oglasi.filter(racunaSeUTri);
}

/** Aktivne ponude hrane bez oznake „sam proizvodim”. */
const NEOZNACEN_OGLAS_HRANE = {
  tip: "PONUDA", category: KATEGORIJA_HRANE, status: "ACTIVE", uklonjenAt: null, domacaHranaAt: null,
} satisfies Prisma.MarketplaceListingWhereInput;

const AKCIJA_OBELEZENO = "DOMACA_HRANA_OBELEZENA";
/** Fondacija je oglas pregledala i sklonila sa spiska: nije domaća hrana. */
const AKCIJA_NIJE = "DOMACA_HRANA_NIJE";

/**
 * Oglasi hrane bez oznake, po oglašivaču, za Admin → Domaća hrana. Ulaze i oglasi
 * odobrenih proizvođača. Spisak je rezerva i ne čeka radnju, pa ne ulazi u broj uz tab
 * (odluka vlasnika 25.12.2026). Izostaju ljudi na pregledu, vraćeni na dopunu i
 * oni sa poništenim odobrenjem, oni čijoj državi domaća hrana nije otvorena, i oglasi koje je Fondacija
 * već jednom označila: oglašivač je tada oznaku skinuo, a njegova reč je poslednja. Izostaju i
 * oglasi za koje je Fondacija rekla da nisu domaća hrana.
 */
export async function oglasiHraneBezOznake() {
  const oglasi = await prisma.marketplaceListing.findMany({
    where: {
      ...NEOZNACEN_OGLAS_HRANE,
      seller: {
        status: "ACTIVE", deaktiviranAt: null,
        OR: [{ proizvodjacHrane: null }, { proizvodjacHrane: { status: ProizvodjacStatus.ODOBREN } }],
      },
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, seller: { select: { id: true, pseudonim: true, location: true } } },
  });
  const vec = new Set(
    (await prisma.auditLog.findMany({
      where: { akcija: { in: [AKCIJA_OBELEZENO, AKCIJA_NIJE] }, targetId: { in: oglasi.map((o) => o.id) } }, select: { targetId: true },
    })).map((a) => a.targetId),
  );
  const ljudi = new Map<string, { korisnik: { id: string; pseudonim: string }; oglasi: { id: string; title: string }[] }>();
  for (const o of oglasi) {
    if (vec.has(o.id) || !deoOtvorenZaMesto("GAZDINSTVA", o.seller.location)) continue;
    const c = ljudi.get(o.seller.id) ?? { korisnik: { id: o.seller.id, pseudonim: o.seller.pseudonim }, oglasi: [] };
    c.oglasi.push({ id: o.id, title: o.title });
    ljudi.set(o.seller.id, c);
  }
  return [...ljudi.values()];
}

/**
 * Ko je na putu do tri oglasa (odluka vlasnika 25.12.2026): ljudi sa bar jednim važećim oglasom
 * domaće hrane, a bez tri. Prvi su oni kojima najmanje fali. Samo pregled: ništa se ne šalje i ne
 * ulazi u broj uz tab. Izostaju oni na pregledu, odobreni i oni sa poništenim odobrenjem.
 */
export async function naPutuDoTriOglasa() {
  const oglasi = await prisma.marketplaceListing.findMany({
    where: {
      tip: "PONUDA", category: KATEGORIJA_HRANE, status: "ACTIVE", uklonjenAt: null, domacaHranaAt: { not: null },
      seller: {
        status: "ACTIVE", deaktiviranAt: null,
        OR: [{ proizvodjacHrane: null }, { proizvodjacHrane: { status: ProizvodjacStatus.VRACEN } }],
      },
    },
    orderBy: { createdAt: "asc" },
    select: { ...OGLAS_ZA_PREGLED, seller: { select: { id: true, pseudonim: true, ...IZBOR_STATUSA } } },
  });
  const ljudi = new Map<string, { korisnik: { id: string; pseudonim: string }; uKolu: boolean; oglasi: { id: string; title: string }[] }>();
  for (const o of oglasi.filter(racunaSeUTri)) {
    const { id, pseudonim } = o.seller;
    const c = ljudi.get(id) ?? { korisnik: { id, pseudonim }, uKolu: jeVerifikovan(statusUcesnika(o.seller)), oglasi: [] };
    c.oglasi.push({ id: o.id, title: o.title });
    ljudi.set(id, c);
  }
  return [...ljudi.values()]
    .filter((c) => c.oglasi.length < MIN_OGLASA_DOMACE_HRANE)
    .sort((a, b) => b.oglasi.length - a.oglasi.length);
}

/**
 * „Nije domaća hrana”: sklanja oglas sa spiska (odluka vlasnika 25.12.2026). Oglas se ne menja, a
 * oglašivač se ne obaveštava i oznaku i dalje može sam da stavi. Zapis u dnevniku je ovde samo
 * stanje, pa se upisuje neposredno: `logAdminAkcija` grešku guta.
 */
export async function skloniSaSpiskaHrane(adminId: string, izabrani: unknown): Promise<number> {
  const ids = new Set(Array.isArray(izabrani) ? izabrani.filter((x): x is string => typeof x === "string") : []);
  const redovi = (await oglasiHraneBezOznake()).flatMap(({ korisnik, oglasi }) =>
    oglasi.filter((o) => ids.has(o.id)).map((o) => ({ adminId, akcija: AKCIJA_NIJE, targetId: o.id, detalji: korisnik.pseudonim })),
  );
  if (redovi.length === 0) throw new DomacaHranaGreska("Izaberi bar jedan oglas.");
  return (await prisma.auditLog.createMany({ data: redovi })).count;
}

/**
 * Fondacija označava zatečene oglase hrane kao domaću hranu (Pravilnik o domaćoj hrani čl. 3 st. 4;
 * odluka vlasnika 23.12.2026). 🔴 Oglašivač se uvek obaveštava i oznaku sam skida u izmeni oglasa.
 * Vraća broj označenih oglasa.
 */
export async function obeleziDomacuHranu(adminId: string, izabrani: unknown): Promise<number> {
  const ids = new Set(Array.isArray(izabrani) ? izabrani.filter((x): x is string => typeof x === "string") : []);
  let ukupno = 0;
  for (const { korisnik, oglasi } of await oglasiHraneBezOznake()) {
    let novih = 0;
    for (const o of oglasi) {
      if (!ids.has(o.id)) continue;
      const r = await prisma.marketplaceListing.updateMany({
        where: { id: o.id, ...NEOZNACEN_OGLAS_HRANE }, data: { domacaHranaAt: new Date() },
      });
      if (r.count !== 1) continue;
      novih++;
      await logAdminAkcija(adminId, AKCIJA_OBELEZENO, o.id, korisnik.pseudonim);
    }
    if (novih === 0) continue;
    ukupno += novih;
    await javiObelezeno(korisnik.id).catch((e) => console.error("[domaca-hrana] javljanje", e));
    await probajPoslatiNaPregled(korisnik.id);
  }
  if (ukupno === 0) throw new DomacaHranaGreska("Izaberi bar jedan oglas.");
  return ukupno;
}

async function javiObelezeno(userId: string) {
  const p = await prisma.proizvodjacHrane.findUnique({ where: { userId }, select: { status: true } });
  // Odobren proizvođač ne skuplja oglase za doprinos: oglas odmah nosi DOMAĆE.
  if (p?.status === ProizvodjacStatus.ODOBREN) {
    await obavesti(userId, {
      tip: AKCIJA_OBELEZENO,
      kljuc: "notifikacije.domaca_hrana_obelezena_odobren",
      parametri: {},
      naslov: "Tvoja ponuda hrane sada nosi oznaku DOMAĆE",
      tekst: "Oznaku je stavila Fondacija, jer je oglas bio bez nje. Ako tu hranu ne proizvodiš sam, skini je u izmeni oglasa.",
      link: "/profil/oglasi",
    });
    return;
  }
  const n = (await oglasiDomaceHrane(userId)).length;
  const sve = n >= MIN_OGLASA_DOMACE_HRANE;
  const iznos = IZNOS_DOMACA_HRANA.toLocaleString("sr-RS");
  const broj = String(MIN_OGLASA_DOMACE_HRANE);
  const jos = String(MIN_OGLASA_DOMACE_HRANE - n);
  await obavesti(userId, {
    tip: AKCIJA_OBELEZENO,
    kljuc: sve ? "notifikacije.domaca_hrana_obelezena_sve" : "notifikacije.domaca_hrana_obelezena",
    parametri: sve ? { iznos, broj } : { iznos, broj, jos, n: String(n) },
    naslov: sve ? `Imaš ${broj} oglasa domaće hrane` : `Imaš ${n} od ${broj} oglasa domaće hrane`,
    tekst:
      (sve
        ? `Kad ih Fondacija pregleda i odobri, dobijaš ${iznos} POENA.`
        : `Dodaj još ${jos} i dobijaš ${iznos} POENA, kad ih Fondacija pregleda i odobri.`) +
      " Ako još nisi u Kolu, upisuju ti se kad uđeš. Oznaku je stavila Fondacija: ako hranu ne proizvodiš sam, skini je u izmeni oglasa.",
    link: "/profil/oglasi",
  });
}

/** Dokle je lice stiglo sa domaćom hranom; `null` kad nema nijednog takvog oglasa ni odluke. */
export async function stanjeDomaceHrane(userId: string) {
  const [p, oglasi] = await Promise.all([
    prisma.proizvodjacHrane.findUnique({
      where: { userId },
      select: { status: true, razlog: true, mesto: true, adresa: true, lat: true, lng: true },
    }),
    oglasiDomaceHrane(userId),
  ]);
  if (!p && oglasi.length === 0) return null;
  return { ...p, status: p?.status ?? null, n: oglasi.length };
}

/**
 * Zove se posle svake objave i izmene oglasa, VAN transakcije. Kad lice ima tri važeća
 * oglasa domaće hrane, šalje ga Fondaciji na pregled; posle vraćanja ga nova objava ili
 * izmena šalje ponovo. Poništen proizvođač se ne vraća u red. Ne baca.
 */
export async function probajPoslatiNaPregled(userId: string): Promise<boolean> {
  try {
    const u = await prisma.user.findUnique({
      where: { id: userId },
      select: { pseudonim: true, location: true, status: true, deaktiviranAt: true, proizvodjacHrane: { select: { id: true, status: true } } },
    });
    if (!u || u.status !== "ACTIVE" || u.deaktiviranAt) return false;
    if (!deoOtvorenZaMesto("GAZDINSTVA", u.location)) return false;
    const p = u.proizvodjacHrane;
    if (p && p.status !== ProizvodjacStatus.VRACEN) return false;
    if ((await oglasiDomaceHrane(userId)).length < MIN_OGLASA_DOMACE_HRANE) return false;

    if (p) {
      const r = await prisma.proizvodjacHrane.updateMany({
        where: { id: p.id, status: ProizvodjacStatus.VRACEN },
        data: { status: ProizvodjacStatus.NA_PREGLEDU, podnetoAt: new Date(), razlog: null },
      });
      if (r.count !== 1) return false;
    } else {
      // Dve objave u istoj sekundi: drugu odbija `userId @unique`.
      const r = await prisma.proizvodjacHrane.createMany({ data: [{ userId }], skipDuplicates: true });
      if (r.count !== 1) return false;
    }
    await najaviAdminima(u.pseudonim);
    // Ko nije u Kolu dobija ponudu spiska za poziv (dokaz stvarnosti čl. 8 st. 1 t. 4): bez
    // ulaska u Kolo doprinos se ne evidentira. Ne baca.
    const { ponudiSpisak } = await import("./zahtev-razgovor");
    await ponudiSpisak(userId, "GAZDINSTVO_RPG");
    return true;
  } catch (e) {
    console.error("[domaca-hrana] slanje na pregled nije uspelo", { userId, e });
    return false;
  }
}

async function najaviAdminima(pseudonim: string) {
  try {
    const naslov = "Proizvođač domaće hrane čeka pregled";
    const tekst = `„${pseudonim}“ ima ${MIN_OGLASA_DOMACE_HRANE} oglasa domaće hrane. Pregledaj ih i odobri doprinos.`;
    const link = "/admin?tab=domaca-hrana";
    const admini = await prisma.user.findMany({
      where: { admin: { in: ["ADMIN", "SUPERADMIN"] }, deaktiviranAt: null },
      select: { id: true },
    });
    await Promise.all(
      admini.map((a) =>
        obavesti(a.id, {
          tip: "DOMACA_HRANA_NA_PREGLEDU", kljuc: "notifikacije.domaca_hrana_admin",
          parametri: { pseudonim, broj: String(MIN_OGLASA_DOMACE_HRANE) }, naslov, tekst, link, email: false,
        }),
      ),
    );
    await posaljiAdminAlert(naslov, `${tekst}\n${link}`, { mejl: "sazetak" });
  } catch (e) {
    console.error("[domaca-hrana] javljanje adminima nije uspelo", e);
  }
}

async function ucitajZaOdluku(adminId: string, id: string, status: ProizvodjacStatus) {
  const p = await prisma.proizvodjacHrane.findUnique({ where: { id }, select: { id: true, userId: true, status: true } });
  if (!p) throw new DomacaHranaGreska("Proizvođač ne postoji.", 404);
  // Sukob interesa: niko ne odlučuje o sopstvenom doprinosu.
  if (p.userId === adminId) throw new DomacaHranaGreska("O sopstvenim oglasima odlučuje drugi član administratorskog tima.", 403);
  if (p.status !== status) throw new DomacaHranaGreska("Stanje je u međuvremenu promenjeno. Osveži stranicu.", 409);
  return p;
}

/** Fondacija je pregledala tri oglasa i odobrava doprinos. */
export async function odobriProizvodjaca(adminId: string, id: string) {
  const p = await ucitajZaOdluku(adminId, id, ProizvodjacStatus.NA_PREGLEDU);
  const broj = (await oglasiDomaceHrane(p.userId)).length;
  if (broj < MIN_OGLASA_DOMACE_HRANE) {
    throw new DomacaHranaGreska(`Potrebna su ${MIN_OGLASA_DOMACE_HRANE} važeća oglasa domaće hrane (sada: ${broj}). Vrati na dopunu.`);
  }
  // Odobrenje i beleženje idu zajedno, da odobren proizvođač ne ostane bez doprinosa.
  const zabelezeno = await prisma.$transaction(async (tx) => {
    const r = await tx.proizvodjacHrane.updateMany({
      where: { id, status: ProizvodjacStatus.NA_PREGLEDU },
      data: { status: ProizvodjacStatus.ODOBREN, odlucenoAt: new Date(), odlucioId: adminId, razlog: null },
    });
    if (r.count !== 1) throw new DomacaHranaGreska("Stanje je u međuvremenu promenjeno. Osveži stranicu.", 409);
    // `skipDuplicates`: ko živ doprinos već ima (preko gazdinstva) ne dobija drugi.
    const d = await tx.doprinosGazdinstva.createMany({
      data: [{ userId: p.userId, aktivanKljuc: p.userId, proizvodjacId: id, redniBroj: 1, iznos: IZNOS_DOMACA_HRANA }],
      skipDuplicates: true,
    });
    return d.count === 1;
  });
  await logAdminAkcija(adminId, "DOMACA_HRANA_ODOBRENA", p.userId, zabelezeno ? `${IZNOS_DOMACA_HRANA} POEN` : "doprinos već postoji");

  const iznos = IZNOS_DOMACA_HRANA.toLocaleString("sr-RS");
  await obavesti(p.userId, {
    tip: "DOMACA_HRANA_ODOBRENA",
    kljuc: zabelezeno ? "notifikacije.domaca_hrana_odobrena" : "notifikacije.domaca_hrana_odobrena_bez",
    parametri: zabelezeno ? { iznos } : {},
    naslov: zabelezeno ? `Dobijaš ${iznos} POENA za domaću hranu` : "Tvoji oglasi domaće hrane su odobreni",
    tekst:
      (zabelezeno ? "Upisuju se u tvoj zapis kad si u Kolu. " : "") +
      "Oglasi od sada nose oznaku DOMAĆE. Upiši mesto, a ako želiš i adresu, da te ljudi nađu na mapi.",
    link: "/profil#domaca-hrana",
  }).catch((e) => console.error("[domaca-hrana] javljanje", e));
  await probajEvidentiratiDomacuHranu(p.userId);
}

/** Vraćanje uz razlog; oglasi ostaju na Pijaci, a izmena ili nov oglas šalje na nov pregled. */
export async function vratiProizvodjaca(adminId: string, id: string, razlogUnos: unknown) {
  const razlog = typeof razlogUnos === "string" ? razlogUnos.trim() : "";
  if (!razlog) throw new DomacaHranaGreska("Navedi šta treba dopuniti.");
  const p = await ucitajZaOdluku(adminId, id, ProizvodjacStatus.NA_PREGLEDU);
  const r = await prisma.proizvodjacHrane.updateMany({
    where: { id, status: ProizvodjacStatus.NA_PREGLEDU },
    data: { status: ProizvodjacStatus.VRACEN, odlucenoAt: new Date(), odlucioId: adminId, razlog },
  });
  if (r.count !== 1) throw new DomacaHranaGreska("Stanje je u međuvremenu promenjeno. Osveži stranicu.", 409);
  await logAdminAkcija(adminId, "DOMACA_HRANA_VRACENA", p.userId, razlog);
  await obavesti(p.userId, {
    tip: "DOMACA_HRANA_VRACENA", kljuc: "notifikacije.domaca_hrana_vracena", parametri: { razlog },
    naslov: "Oglasi domaće hrane čekaju dopunu",
    tekst: `Doprinos za domaću hranu još nije odobren: ${razlog} Oglasi ostaju na Pijaci. Kad ih dopuniš, ponovo stižu na pregled.`,
    link: "/profil/oglasi",
  }).catch((e) => console.error("[domaca-hrana] javljanje", e));
}

/**
 * Neistinita izjava „sam proizvodim”: odobrenje prestaje, zabeležen doprinos se poništava,
 * a evidentiran otpisuje i kad zapis ode u minus (Pravilnik čl. 17 st. 2 t. 4). Doprinos za
 * prvi oglas se ne dira. Samo superadmin (kapija je u ruti).
 */
export async function ponistiProizvodjaca(adminId: string, id: string, razlogUnos: unknown) {
  const razlog = typeof razlogUnos === "string" ? razlogUnos.trim() : "";
  if (!razlog) throw new DomacaHranaGreska("Razlog je obavezan.");
  const p = await ucitajZaOdluku(adminId, id, ProizvodjacStatus.ODOBREN);
  const zabelezen = await prisma.$transaction(async (tx) => {
    const r = await tx.proizvodjacHrane.updateMany({
      where: { id, status: ProizvodjacStatus.ODOBREN },
      data: { status: ProizvodjacStatus.PONISTEN, odlucenoAt: new Date(), odlucioId: adminId, razlog, mesto: null, adresa: null, lat: null, lng: null },
    });
    if (r.count !== 1) throw new DomacaHranaGreska("Stanje je u međuvremenu promenjeno. Osveži stranicu.", 409);
    const d = await tx.doprinosGazdinstva.updateMany({
      where: { proizvodjacId: id, status: DoprinosStatus.ZABELEZEN },
      data: { status: DoprinosStatus.PONISTEN, ponistenAt: new Date(), aktivanKljuc: null },
    });
    return d.count;
  });
  let otpisano = 0;
  const evidentirani = await prisma.doprinosGazdinstva.findMany({
    where: { proizvodjacId: id, status: DoprinosStatus.EVIDENTIRAN, otpisanAt: null }, select: { id: true },
  });
  for (const e of evidentirani) {
    otpisano += (await otpisiDoprinos(e.id, "Otpis doprinosa za domaću hranu (neistinita izjava)", "transakcije.domaca_hrana_otpis"))?.iznos ?? 0;
  }
  await logAdminAkcija(adminId, "DOMACA_HRANA_PONISTENA", p.userId, `${razlog}; otpis ${otpisano} POEN, poništeno zabeleženih ${zabelezen}`);
  const iznos = otpisano.toLocaleString("sr-RS");
  await obavesti(p.userId, {
    tip: "DOMACA_HRANA_PONISTENA", kljuc: "notifikacije.domaca_hrana_ponistena", parametri: { razlog, iznos },
    naslov: "Odobrenje za domaću hranu je poništeno",
    tekst:
      `Razlog: ${razlog} Oglasi više ne nose oznaku DOMAĆE. Otpisano ti je ${iznos} POENA; ` +
      `zapis može biti negativan (Pravilnik čl. 17 st. 2 t. 4). Doprinos za prvi oglas ostaje.`,
    link: "/novcanik",
  }).catch((e) => console.error("[domaca-hrana] javljanje", e));
  return { otpisano };
}

/**
 * Podaci za mapu posle odobrenja: mesto je obavezno, adresa po izboru. Uz adresu tačku bira
 * proizvođač, bez nje tačka je središte mesta — tačku bez adrese server ne prima, da se
 * tačna lokacija ne prikaže licu koje je izabralo da adresu ne daje.
 */
export async function upisiMestoProizvodjaca(userId: string, unos: { mesto: unknown; adresa: unknown; lat: unknown; lng: unknown }) {
  const mesto = typeof unos.mesto === "string" ? razresiNaselje(unos.mesto) : null;
  if (!mesto) throw new DomacaHranaGreska(PORUKA_MESTO_IZ_SPISKA);
  const adresa = typeof unos.adresa === "string" ? unos.adresa.trim().replace(/\s+/g, " ") : "";
  if (adresa.length > MAX_ADRESA_PROIZVODJACA) throw new DomacaHranaGreska(`Adresa može imati najviše ${MAX_ADRESA_PROIZVODJACA} znakova.`);
  let tacka: { lat: number; lng: number };
  if (adresa) {
    tacka = { lat: Number(unos.lat), lng: Number(unos.lng) };
    if (unos.lat == null || unos.lng == null || !tackaUDrzavi(tacka.lat, tacka.lng, drzavaMesta(mesto)))
      throw new DomacaHranaGreska("Pronađi adresu na mapi ili klikni na mapu da postaviš tačku.");
  } else {
    const k = koordinateZaMesto(mesto);
    if (!k) throw new DomacaHranaGreska(PORUKA_MESTO_IZ_SPISKA);
    tacka = { lat: k[0], lng: k[1] };
  }
  const r = await prisma.proizvodjacHrane.updateMany({
    where: { userId, status: ProizvodjacStatus.ODOBREN },
    data: { mesto, adresa: adresa || null, ...tacka },
  });
  if (r.count !== 1) throw new DomacaHranaGreska("Mesto na mapi upisuje proizvođač čije je oglase Fondacija odobrila.", 403);
}

/**
 * Mesto i adresa gazdinstva koje lice vodi, ponuđeni za domaću hranu (odluka vlasnika 31.12.2026).
 * 🔴 Samo ponuda: gazdinstvo je na mapi pod nazivom, a proizvođač pod pseudonimom, pa vezu
 * između njih pravi isključivo lice svojim dodirom (`preuzmiMestoGazdinstva`).
 */
export async function ponudaMestaGazdinstva(userId: string): Promise<{ mesto: string; adresa: string | null; lat: number | null; lng: number | null } | null> {
  const [proizvodjac, gazdinstva] = await Promise.all([
    prisma.proizvodjacHrane.findUnique({ where: { userId }, select: { status: true, mesto: true } }),
    prisma.upisPokrovitelja.findMany({
      where: { vlasnikUserId: userId, vrsta: "GAZDINSTVO", status: "ODOBREN", obrisanAt: null },
      select: { mapaMesto: true, mapaAdresa: true, mapaLat: true, mapaLng: true },
      take: 2,
    }),
  ]);
  const g = gazdinstvoZaPreuzimanje(proizvodjac, gazdinstva);
  return g && { mesto: g.mapaMesto, adresa: g.mapaAdresa?.trim() || null, lat: g.mapaLat, lng: g.mapaLng };
}

/** „Da, isto mesto“: podatke čita server iz upisa, a uslov proverava ponovo. */
export async function preuzmiMestoGazdinstva(userId: string) {
  const ponuda = await ponudaMestaGazdinstva(userId);
  if (!ponuda) throw new DomacaHranaGreska("Mesto gazdinstva više ne može da se preuzme. Osveži stranu i upiši mesto.", 409);
  await upisiMestoProizvodjaca(userId, ponuda);
}

/**
 * Svi odobreni proizvođači za „KOLO u brojkama“, i bez mesta na mapi (odluka vlasnika
 * 31.12.2026). Mesto je ono za mapu, a bez njega mesto sa naloga; adresa i tačka ne idu u spisak.
 */
export async function odobreniProizvodjaci() {
  const lista = await prisma.proizvodjacHrane.findMany({
    where: { status: ProizvodjacStatus.ODOBREN, user: { status: "ACTIVE", deaktiviranAt: null } },
    orderBy: { odlucenoAt: "desc" },
    select: { userId: true, mesto: true, user: { select: { pseudonim: true, location: true } } },
  });
  return lista.map((p) => ({ id: p.userId, naziv: p.user.pseudonim, mesto: p.mesto || p.user.location || null }));
}

/** Tačke odobrenih proizvođača za javnu mapu; ime je nadimak, kao na oglasu. */
export async function proizvodjaciZaMapu() {
  const lista = await prisma.proizvodjacHrane.findMany({
    where: { status: ProizvodjacStatus.ODOBREN, mesto: { not: null }, lat: { not: null }, lng: { not: null }, user: { status: "ACTIVE", deaktiviranAt: null } },
    orderBy: { odlucenoAt: "desc" },
    select: { userId: true, mesto: true, adresa: true, lat: true, lng: true, user: { select: { pseudonim: true } } },
  });
  return lista.map((p) => ({
    id: p.userId, naziv: p.user.pseudonim, mesto: p.mesto as string, adresa: p.adresa, lat: p.lat as number, lng: p.lng as number,
  }));
}

// ─── Evidentiranje i otpis doprinosa ─────────────────────────────────────────

/**
 * Pravilnik čl. 39 st. 2 i Pravilnik o gazdinstvima čl. 16 st. 1 t. 1 — uslov oglasa.
 *
 * Odluka vlasnika (19.10.2026): doprinos se evidentira kada član postavi prvi oglas
 * kojim nudi, a ODMAH ako mu je doprinos za prvi oglas (Pravilnik čl. 38; gazd. čl. 16 st. 2) već evidentiran —
 * i kada tog oglasa više nema. Zato se pored postojećih oglasa (i isteklih, i
 * razmenjenih) priznaje i evidentiran `DoprinosSadrzaju`: on ostaje i posle brisanja
 * oglasa (`oglasId` SetNull), a činjenica prvog oglasa se time ne gubi.
 */
async function imaObjavljenOglas(userId: string): Promise<boolean> {
  const prvi = await prisma.doprinosSadrzaju.findUnique({ where: { userId }, select: { status: true } });
  if (prvi?.status === DoprinosStatus.EVIDENTIRAN) return true;
  const oglasi = await prisma.marketplaceListing.findMany({
    where: { sellerId: userId, tip: "PONUDA", uklonjenAt: null, status: { not: "UKLONJEN" } },
    select: { tip: true, title: true, description: true, category: true, location: true, images: true },
    take: 20,
  });
  return oglasi.some((o) => oglasIspunjavaMinimum(o).ok);
}

/**
 * Pretvara zabeležen doprinos gazdinstva u zapis POEN-a kad su oba uslova
 * ispunjena: oglas i VERIFIKACIJA u lancu potvrda (Pravilnik čl. 39 st. 2; gazd.
 * čl. 16 st. 1 t. 2). Zove se pri odobrenju, pri objavi i izmeni oglasa, pri
 * verifikaciji (posledice promene statusa) i iz crona `potvrde-uslov`.
 *
 * MORA se zvati VAN `prisma.$transaction()` — `emitujPoen()` otvara sopstvenu.
 * Ne baca.
 */
export async function probajEvidentiratiDomacuHranu(userId: string): Promise<boolean> {
  try {
    const d = await prisma.doprinosGazdinstva.findFirst({
      where: { userId, status: DoprinosStatus.ZABELEZEN, aktivanKljuc: { not: null } },
      select: { id: true, iznos: true },
    });
    if (!d) return false;

    const u = await prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, deaktiviranAt: true, wallet: { select: { id: true } } },
    });
    if (!u?.wallet) return false;
    const imaOglas = await imaObjavljenOglas(userId);
    const status = await ucitajStatus(userId);
    const aktivan = u.status === "ACTIVE" && u.deaktiviranAt === null;
    if (!aktivan || !imaOglas || status === null || !jeVerifikovan(status)) return false;

    // Rezerviši prelaz pre emisije — dva okidača u istoj sekundi evidentiraju jednom.
    const rez = await prisma.doprinosGazdinstva.updateMany({
      where: { id: d.id, status: DoprinosStatus.ZABELEZEN },
      data: { status: DoprinosStatus.EVIDENTIRAN, evidentiranAt: new Date() },
    });
    if (rez.count !== 1) return false;

    let transakcijaId: string;
    try {
      const { transaction } = await emitujPoen(
        u.wallet.id,
        d.iznos,
        TransactionType.EMISIJA_GAZDINSTVO,
        "Doprinos za domaću hranu",
        { kljuc: "transakcije.doprinos_domaca_hrana", parametri: {} },
      );
      transakcijaId = transaction.id;
    } catch (e) {
      await prisma.doprinosGazdinstva.updateMany({
        where: { id: d.id, status: DoprinosStatus.EVIDENTIRAN },
        data: { status: DoprinosStatus.ZABELEZEN, evidentiranAt: null },
      });
      console.error("[domaca-hrana] emisija pukla, doprinos vraćen u ZABELEZEN", { userId, e });
      return false;
    }

    await prisma.doprinosGazdinstva.update({ where: { id: d.id }, data: { transakcijaId } });
    await logAdminAkcija(userId, "DOPRINOS_GAZDINSTVA_EVIDENTIRAN", userId, `${d.iznos} POEN`);

    try {
      const iznos = d.iznos.toLocaleString("sr-RS");
      await obavesti(userId, {
        tip: "doprinos_gazdinstva",
        kljuc: "notifikacije.domaca_hrana_evidentirana",
        parametri: { iznos },
        naslov: `Evidentiran ti je doprinos za domaću hranu od ${iznos} POEN`,
        tekst: `Doprinos za domaću hranu — ${iznos} POEN — evidentiran je u tvom zapisu (Pravilnik čl. 39).`,
        link: "/novcanik",
      });
      await prisma.doprinosGazdinstva.update({ where: { id: d.id }, data: { obavestenAt: new Date() } });
    } catch (e) {
      console.error("[domaca-hrana] obaveštenje nije poslato", { userId, e });
    }
    return true;
  } catch (e) {
    console.error("[domaca-hrana] evidentiranje nije uspelo", { userId, e });
    return false;
  }
}

/** Zabeležen doprinos za prikaz na ekranu POEN (zaseban red, nikad u zbiru stanja). */
export async function dohvatiZabelezenuDomacuHranu(userId: string) {
  return prisma.doprinosGazdinstva.findFirst({
    where: { userId, status: DoprinosStatus.ZABELEZEN, aktivanKljuc: { not: null } },
    select: { iznos: true },
  });
}

/**
 * Otpis evidentiranog doprinosa (Pravilnik čl. 17 st. 2 t. 4). Zapis SME u minus;
 * teret se ne prenosi. Par −X/+X ide u istoj transakciji, sopstvenim tipom.
 * `aktivanKljuc` ide na null — živ doprinos je najviše jedan po licu.
 */
async function otpisiDoprinos(
  doprinosId: string,
  opis: string,
  opisKljuc: string,
): Promise<{ userId: string; iznos: number } | null> {
  return prisma.$transaction(async (tx) => {
    const rez = await tx.doprinosGazdinstva.updateMany({
      where: { id: doprinosId, status: DoprinosStatus.EVIDENTIRAN, otpisanAt: null },
      data: { otpisanAt: new Date(), aktivanKljuc: null },
    });
    if (rez.count !== 1) return null;
    const d = await tx.doprinosGazdinstva.findUniqueOrThrow({
      where: { id: doprinosId },
      select: { userId: true, iznos: true },
    });
    const w = await tx.wallet.findUnique({ where: { userId: d.userId }, select: { id: true } });
    if (!w) throw new DomacaHranaGreska("Korisnik nema zapis u Protokolu.", 500);
    await tx.wallet.update({ where: { id: w.id }, data: { balance: { decrement: d.iznos } } });
    await tx.wallet.update({ where: { id: PROTOKOL_WALLET_ID }, data: { balance: { increment: d.iznos } } });
    const t = await tx.transaction.create({
      data: {
        fromWalletId: w.id,
        toWalletId: PROTOKOL_WALLET_ID,
        amount: d.iznos,
        type: TransactionType.OTPIS_GAZDINSTVO,
        description: opis,
        opisKljuc,
      },
      select: { id: true },
    });
    await tx.doprinosGazdinstva.update({ where: { id: doprinosId }, data: { otpisTransakcijaId: t.id } });
    return d;
  });
}
