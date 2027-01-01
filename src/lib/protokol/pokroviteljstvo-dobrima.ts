/**
 * Pokroviteljstvo dobrima — servisne funkcije (Prisma).
 *
 * Osnov: Pravilnik o pokroviteljstvu i donacijama Glava IV (čl. 27–36) i čl. 24;
 * Pravilnik o projektima i kolektivnim nabavkama Glava VII (čl. 29–34) i čl. 35;
 * Pravilnik o KOLO sistemu čl. 17 st. 2 t. 5, čl. 18 i čl. 37 st. 1.
 *
 * Čista pravila žive u `@/lib/pokroviteljstvo-dobrima-pravila` i odavde se
 * re-eksportuju, pa server ima jedan ulaz.
 *
 * Tok: prijava iz odobrenog upisa (CEKA_POTPIS, ugovor se generiše i SNIMA) → podnosilac
 * potpisuje na platformi jednim dugmetom (NA_PREGLEDU: vreme potpisa, kontrolni broj teksta) →
 * Fondacija prihvata (POTPISAN: vaučeri izdati, POEN zabeležen podnosiocu, primerak ugovora
 * davaocu) → korisnici uzimaju vaučere slobodno, ko prvi zatraži (PONIŠTENJE POEN-a u korist
 * Protokola pri uzimanju)
 * → davalac potvrđuje realizaciju (vaučer je iskorišćen, POEN se ne pomera) →
 * istek (vaučer prestaje, poništenje se ne ispravlja) → po prigovoru raskid
 * ugovora: neiskorišćeni vaučeri prestaju, imaocima se poništenje ispravlja,
 * podnosiocu se otpisuje (peti osnov, Pravilnik čl. 17 st. 2 t. 5, sme u minus), davalac ide na listu zabrane.
 *
 * 🔴 `emitujPoen()` otvara sopstvenu transakciju i zove se VAN `$transaction`.
 * 🔴 Vrednost ugovora NIKAD ne ulazi u `Pokrovitelj.rsdKumulativ` (čl. 33 st. 3) —
 * ovaj modul `Pokrovitelj` samo čita, nikad ne piše i ne pravi.
 * 🔴 Uz potpis se NE beleže IP adresa ni podaci o uređaju (Politika čl. 8 st. 3).
 */
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { TransactionType, Prisma as PrismaVrednosti } from "@/generated/prisma/client";
import { emitujPoen } from "./emisija";
import { probajEvidentiratiPotvrde } from "./potvrda-poen";
import { potvrdjenoIme, ishodUpisa, upisiIdentitet, PORUKA_DRUGO_IME } from "./identitet";
import { raspolozivo } from "./nadoknada";
import { obavesti } from "@/lib/notifikacije";
import { logAdminAkcija } from "@/lib/audit";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { proveriZbir, snimiZbir } from "./zbir-zapisa";
import { gdePseudonim } from "@/lib/pseudonim";
import { bazniUrl, emailLayout, esc, posaljiEmailRaw } from "@/lib/email";
import { prevedi } from "@/lib/prevod-servera";
import {
  generisiUgovorDobraTekst,
  koeficijentZaUgovor,
  poenZaUgovor,
  poenaPoVauceru,
  otpisPoVauceru,
  otpisPriRaskidu,
  ulaziURaskid,
  vaziDoOd,
  smeNoviUgovor,
  smeUzetiVaucer,
  smeBitiZaposleni,
  kljucDavaoca,
  stanjeZaDavaoca,
  normalizujKod,
  type PredmetPrijaveDobra,
  type StanjeZaDavaoca,
  ROK_VAZENJA_MESECI,
  NACRT_ZAMENJEN,
  rangListaDobara,
  stanjeEvidencijeDobra,
  obimPoStatusu,
  statusZatvaraPokroviteljstvo,
  PORUKA_STATUS_ZATVARA,
} from "@/lib/pokroviteljstvo-dobrima-pravila";
import { VALUTA_DAVAOCA, drzavaDavaoca, type DrzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { upisSpremanZaPrijavu, naRangListi } from "@/lib/upis-pokrovitelja-pravila";
import { rezervisanoZaNabavku } from "./nabavka";

export * from "@/lib/pokroviteljstvo-dobrima-pravila";

const PROTOKOL_WALLET_ID = "banka-singleton";

export class VaucerGreska extends Error {
  status: number;
  /** Greške obrasca po poljima, kad ih ima. */
  polja?: Record<string, string>;
  constructor(poruka: string, status = 400, polja?: Record<string, string>) {
    super(poruka);
    this.status = status;
    this.polja = polja;
  }
}

type Tx = Prisma.TransactionClient;

// ─── Pomoćno ─────────────────────────────────────────────────────────────────

/** Abeceda bez znakova koji se lako pobrkaju (0/O, 1/I/L). */
const ABECEDA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function noviKod(): string {
  const b = randomBytes(10);
  let s = "";
  for (let i = 0; i < 10; i++) s += ABECEDA[b[i] % ABECEDA.length];
  return s;
}

/** Prikaz koda u grupama od po pet znakova (kod se čuva bez crtice). */
export function prikazKoda(kod: string): string {
  return kod.length === 10 ? `${kod.slice(0, 5)}-${kod.slice(5)}` : kod;
}

/** Kontrolni broj teksta ugovora (čl. 32 st. 1): SHA-256 snimljenog teksta. */
export function kontrolniBrojTeksta(tekst: string): string {
  return createHash("sha256").update(tekst, "utf8").digest("hex");
}

/**
 * Zbir zapisa po novčaniku (ulaz − izlaz). Koristi se da se proveri da par
 * „stanje + zapis" ostaje usklađen UNUTAR transakcije (obrazac:
 * `protokol/potvrde-parovi.ts`). Meri se RAZLIKA pre i posle, pa zatečen nesklad
 * iz prošlosti ne obara radnju — obara je samo nesklad koji bi ova radnja napravila.
 */
async function razlikaStanjaIIstorije(tx: Tx, walletId: string): Promise<number> {
  const [w, ulaz, izlaz] = await Promise.all([
    tx.wallet.findUniqueOrThrow({ where: { id: walletId }, select: { balance: true } }),
    tx.transaction.aggregate({ where: { toWalletId: walletId }, _sum: { amount: true } }),
    tx.transaction.aggregate({ where: { fromWalletId: walletId }, _sum: { amount: true } }),
  ]);
  return w.balance - ((ulaz._sum.amount ?? 0) - (izlaz._sum.amount ?? 0));
}

/**
 * Upis para (stanje ±X, zapis X) u postojećoj transakciji, uz proveru da se za
 * korisnički novčanik razlika „stanje − istorija" nije pomerila.
 */
async function upisiPar(
  tx: Tx,
  p: {
    fromWalletId: string;
    toWalletId: string;
    iznos: number;
    type: TransactionType;
    /** `null` samo kad je imalac vaučera povukao pristanak na prikaz opisa, dok se pristanak tražio (do seta 5.3.1). */
    description: string | null;
    opisKljuc: string | null;
    opisParametri?: Record<string, string | number>;
  },
): Promise<string> {
  // Proverava se korisnički novčanik (ne Protokol): Protokol nosi celu istoriju
  // sistema, pa bi zbir njegovih zapisa bio najskuplji upit u transakciji, a
  // zero-sum nad stanjima ga ionako pokriva (`checkZeroSum`, cron `/api/cron/zero-sum`).
  const korisnicki = [p.fromWalletId, p.toWalletId].filter((id) => id !== PROTOKOL_WALLET_ID);
  const pre = await Promise.all(korisnicki.map((id) => razlikaStanjaIIstorije(tx, id)));
  await tx.wallet.update({ where: { id: p.fromWalletId }, data: { balance: { decrement: p.iznos } } });
  await tx.wallet.update({ where: { id: p.toWalletId }, data: { balance: { increment: p.iznos } } });
  const t = await tx.transaction.create({
    data: {
      fromWalletId: p.fromWalletId,
      toWalletId: p.toWalletId,
      amount: p.iznos,
      type: p.type,
      description: p.description,
      opisKljuc: p.opisKljuc,
      opisParametri: p.opisParametri,
    },
  });
  const posle = await Promise.all(korisnicki.map((id) => razlikaStanjaIIstorije(tx, id)));
  if (posle.some((v, i) => v !== pre[i]))
    throw new VaucerGreska("Stanje zapisa se ne slaže sa istorijom, pa je radnja poništena.", 500);
  return t.id;
}

/**
 * Aktivan red liste zabrane (čl. 35 st. 5). Lista se vezuje za UPIS (čl. 18 st. 3);
 * zatečeni redovi bez upisa prepoznaju se po MB, odnosno BPG.
 */
async function aktivnaZabrana(upisId: string, drzava: DrzavaDavaoca, kljuc: { maticniBroj: string } | { bpg: string }) {
  return prisma.zabranaDavaoca.findFirst({
    // Red bez upisa je zatečen, dakle iz Srbije: PIB iz Crne Gore ima isti broj cifara kao matični broj.
    where: { skinutoAt: null, OR: [{ upisId }, ...(drzava === "RS" ? [{ upisId: null, ...kljuc }] : [])] },
    select: { id: true },
  });
}

// ─── Prijava (čl. 28) ───────────────────────────────────────────────────────

/**
 * Čl. 29 st. 3 (set 5.4.5) — da li je sledeći ugovor iz ovog upisa prvi. Raskinut ugovor se ne
 * računa: naredni se zaključuje po st. 4, a on traži iskorišćene vaučere prethodnog ugovora.
 */
export async function jePrviUgovor(upisId: string): Promise<boolean> {
  return (await prisma.ugovorDobra.count({ where: { upisId, status: "POTPISAN" } })) === 0;
}

/**
 * Podnošenje prijave (čl. 28) — iz ODOBRENOG upisa pokrovitelja (čl. 18 st. 3) koji
 * vodi podnosilac, i samo za onoga ko je u Kolu. Podaci o davaocu i kontakt prenose se iz
 * upisa kao SNIMAK — ugovor se generiše iz njih i posle se ne menja. Prijava čeka potpis;
 * nacrt koji podnosilac nije potpisao zamenjuje se novom prijavom.
 */
export async function podnesiPrijavu(
  userId: string,
  upisId: string,
  podaci: PredmetPrijaveDobra,
  mesto: string,
) {
  const korisnik = await prisma.user.findUnique({
    where: { id: userId },
    select: { verified: true, deaktiviranAt: true },
  });
  if (!korisnik || korisnik.deaktiviranAt) throw new VaucerGreska("Korisnik nije pronađen.", 404);
  // 🔴 Upis je uslov prijave (čl. 18 st. 3, čl. 28 st. 1).
  const upis = upisId ? await prisma.upisPokrovitelja.findUnique({ where: { id: upisId } }) : null;
  if (!upis) throw new VaucerGreska("Prijava se podnosi iz upisa pokrovitelja.", 400);
  // Čl. 29 st. 4 i čl. 35 st. 5 — kvota i lista zabrane, po upisu.
  const kljuc = kljucDavaoca({ vrstaDavaoca: upis.vrsta, maticniBroj: upis.maticniBroj, bpg: upis.bpg });
  const [uToku, prethodni, zabrana] = await Promise.all([
    prisma.ugovorDobra.count({
      // Nacrt koji podnosilac nije potpisao ne zatvara novu prijavu: „Izmeni“ ga zamenjuje. Ugovor
      // koji je Fondacija prihvatila pre potpisa (zatečeni tok) ga zatvara.
      where: { upisId: upis.id, OR: [{ status: "NA_PREGLEDU" }, { status: "CEKA_POTPIS", pregledanoAt: { not: null } }] },
    }),
    prisma.ugovorDobra.findFirst({
      where: { upisId: upis.id, status: "POTPISAN" },
      orderBy: { potpisanoAt: "desc" },
      select: { brojVaucera: true, vaziDo: true, naredniDozvoljenAt: true, _count: { select: { vauceri: { where: { status: "ISKORISCEN" } } } } },
    }),
    aktivnaZabrana(upis.id, drzavaDavaoca(upis.drzava), kljuc),
  ]);
  const spreman = upisSpremanZaPrijavu(upis, {
    userId, vrstaPrijave: "DOBRA", naListiZabrane: !!zabrana, ucesnik: korisnik.verified,
  });
  if (!spreman.ok) throw new VaucerGreska(spreman.razlog, upis.vlasnikUserId === userId ? 409 : 403);
  // 🔴 Valutu određuje država iz upisa, ne pozivalac: ista brojka u KM i u dinarima nije ista vrednost.
  const drzava = drzavaDavaoca(upis.drzava);
  if (podaci.valuta.kod !== VALUTA_DAVAOCA[drzava].kod) throw new VaucerGreska("Cena nije u valuti pokrovitelja. Osveži stranicu.", 409);
  // Čl. 29 st. 6 (set 5.2.6): davalac u prekidu delatnosti — samo najmanji broj vaučera do 10.000.
  // Čl. 29 st. 3 (set 5.5.0): gornja granica, koju određuje Fondacija, važi samo za prvi ugovor.
  const obim = obimPoStatusu(upis.statusURegistru, podaci.brojVaucera, podaci.cenaPoJedinici, !prethodni);
  if (!obim.ok) throw new VaucerGreska(obim.razlog, 409, { cenaPoJedinici: obim.razlog });

  // Jedan nalog, jedno ime (Pravilnik čl. 31 st. 3).
  const imePrezime = upis.imePrezime!;
  if (ishodUpisa(await potvrdjenoIme(userId), imePrezime) === "RAZLIKUJE_SE")
    throw new VaucerGreska(PORUKA_DRUGO_IME, 409);

  const kvota = smeNoviUgovor({
    uToku: uToku > 0,
    prethodni: prethodni
      ? {
          brojVaucera: prethodni.brojVaucera,
          iskorisceno: prethodni._count.vauceri,
          vaziDo: prethodni.vaziDo,
          naredniDozvoljen: !!prethodni.naredniDozvoljenAt,
        }
      : null,
    naListiZabrane: !!zabrana,
    sada: new Date(),
  });
  if (!kvota.ok) throw new VaucerGreska(kvota.razlog, 409);

  if (!upis.kontaktEmail || !upis.kontaktTelefon) throw new VaucerGreska("Upis nema kontakt. Dopuni ga.", 409);
  const sada = new Date();
  const [, ugovor] = await prisma.$transaction([
    prisma.ugovorDobra.updateMany({
      where: { upisId: upis.id, status: "CEKA_POTPIS", pregledanoAt: null },
      data: { status: "ODBIJEN", odbijenoRazlog: NACRT_ZAMENJEN, potpisKodHash: null, potpisKodIstice: null },
    }),
    prisma.ugovorDobra.create({
    data: {
      podnosilacId: userId,
      upisId: upis.id,
      vrstaDavaoca: upis.vrsta,
      naziv: upis.naziv,
      pib: upis.vrsta === "FIRMA" ? upis.pib : null,
      maticniBroj: upis.vrsta === "FIRMA" ? upis.maticniBroj : null,
      bpg: upis.vrsta === "GAZDINSTVO" ? upis.bpg : null,
      zastupnikImePrezime: imePrezime,
      kontaktEmail: upis.kontaktEmail,
      kontaktTelefon: upis.kontaktTelefon,
      opis: podaci.opis,
      brojVaucera: podaci.brojVaucera,
      cenaPoJedinici: podaci.cenaPoJedinici,
      ...(drzava === "RS" ? {} : { valuta: podaci.valuta.kod, cenaUValuti: podaci.cenaUValuti, odnosPremaDinaru: podaci.valuta.uDinarima }),
      vrednostRsd: podaci.vrednostRsd,
      rokVazenjaMeseci: ROK_VAZENJA_MESECI,
      mesto,
      adresaPredaje: podaci.adresaPredaje,
      dodatnaMestaPredaje: podaci.dodatnaMestaPredaje.map((m) => m.mesto),
      dodatneAdresePredaje: podaci.dodatnaMestaPredaje.map((m) => m.adresa),
      // Tačne tačke mesta predaje (bez njih mapa prikazuje centar naselja).
      tackePredaje: podaci.tackePredaje.some(Boolean)
        ? (podaci.tackePredaje as unknown as Prisma.InputJsonValue)
        : undefined,
      logoUrl: upis.logoUrl,
      // Set 5.0.5 (čl. 31 st. 1) — ugovor se generiše pri podnošenju i podnosilac ga odmah
      // potpisuje; zaključen je kad ga Fondacija potpiše prihvatanjem prijave.
      status: "CEKA_POTPIS",
      ugovorTekst: generisiUgovorDobraTekst({
        vrstaDavaoca: upis.vrsta,
        bpg: upis.vrsta === "GAZDINSTVO" ? upis.bpg : null,
        naziv: upis.naziv,
        pib: upis.vrsta === "FIRMA" ? upis.pib : null,
        maticniBroj: upis.vrsta === "FIRMA" ? upis.maticniBroj : null,
        zastupnikImePrezime: imePrezime,
        kontaktEmail: upis.kontaktEmail,
        kontaktTelefon: upis.kontaktTelefon,
        opis: podaci.opis,
        brojVaucera: podaci.brojVaucera,
        cenaPoJedinici: podaci.cenaPoJedinici,
        drzava,
        cenaUValuti: podaci.cenaUValuti,
        vrednostRsd: podaci.vrednostRsd,
        mesto,
        adresaPredaje: podaci.adresaPredaje,
        dodatnaMestaPredaje: podaci.dodatnaMestaPredaje.map((m) => m.mesto),
        dodatneAdresePredaje: podaci.dodatnaMestaPredaje.map((m) => m.adresa),
        datum: sada,
      }),
    },
    select: { id: true, ugovorTekst: true },
    }),
  ]);

  // Admin dobija obaveštenje tek kad podnosilac potpiše (potpisiUgovorDobra).
  return ugovor;
}

// ─── Pregled Fondacije (čl. 29 st. 2) ───────────────────────────────────────

/**
 * Prihvatanje prijave (čl. 32; set 5.0.5). Fondacija cenu ne procenjuje. Prijavu je podnosilac
 * već potpisao, pa se prihvatanjem ugovor zaključuje: izdaju se vaučeri i Protokol beleži POEN
 * (čl. 33). Zatečene prijave bez potpisa podnosioca idu starim tokom: generiše se ugovor i čeka
 * potpis.
 */
export async function prihvatiPrijavu(
  id: string,
  adminId: string,
  requestOrigin?: string,
) {
  const u = await prisma.ugovorDobra.findUnique({
    where: { id },
    include: {
      upis: { select: { status: true, obrisanAt: true, aprProveraAt: true, statusURegistru: true } },
    },
  });
  if (!u) throw new VaucerGreska("Prijava nije pronađena.", 404);
  const gazdinstvo = u.vrstaDavaoca === "GAZDINSTVO";
  if (!u.upis || u.upis.status !== "ODOBREN" || u.upis.obrisanAt)
    throw new VaucerGreska("Upis pokrovitelja nije odobren. Prvo odobri upis (kartica Pokrovitelji, Upisi).", 409);
  // Čl. 18 st. 1 i čl. 29 st. 6 (set 5.2.6): status se mogao promeniti posle podnošenja prijave.
  if (statusZatvaraPokroviteljstvo(u.upis.statusURegistru))
    throw new VaucerGreska(`${PORUKA_STATUS_ZATVARA} Odbij prijavu uz obrazloženje.`, 409);
  const obim = obimPoStatusu(u.upis.statusURegistru, u.brojVaucera, Number(u.cenaPoJedinici), await jePrviUgovor(u.upisId!));
  if (!obim.ok) throw new VaucerGreska(`${obim.razlog} Odbij prijavu uz obrazloženje.`, 409);
  if (u.status !== "NA_PREGLEDU") throw new VaucerGreska("Prijava je već obrađena.", 409);
  if (!u.kontaktEmail || !u.kontaktTelefon)
    throw new VaucerGreska("Prijava nema kontakt davaoca. Odbij je uz obrazloženje.", 409);
  if (ishodUpisa(await potvrdjenoIme(u.podnosilacId), u.zastupnikImePrezime) === "RAZLIKUJE_SE")
    throw new VaucerGreska(PORUKA_DRUGO_IME, 409);

  const sada = new Date();
  // Za firmu se beleži samo DA je poređenje sa registrom izvršeno — pri odobrenju
  // upisa (čl. 18 st. 1); gazdinstvo se ne poredi sa APR-om.
  const aprUporedjenAt = gazdinstvo ? null : u.upis.aprProveraAt;

  if (u.podnosilacPotpisaoAt && u.ugovorTekst) {
    const ishod = await realizujUgovorDobra(
      id, u.podnosilacId, sada, "NA_PREGLEDU", { podnosilacPotpisaoAt: { not: null } }, requestOrigin,
      { adminId, aprUporedjenAt },
    );
    await logAdminAkcija(adminId, "POKROVITELJSTVO_DOBRA_PRIHVACENO", id, `vaučera ${u.brojVaucera}, ugovor zaključen`);
    return ishod;
  }

  // Zatečena prijava (pre seta 5.0.5): generiše se ugovor i čeka potpis podnosioca.
  const ugovorTekst = generisiUgovorDobraTekst({
    vrstaDavaoca: u.vrstaDavaoca,
    bpg: u.bpg,
    naziv: u.naziv,
    pib: u.pib,
    maticniBroj: u.maticniBroj,
    zastupnikImePrezime: u.zastupnikImePrezime,
    kontaktEmail: u.kontaktEmail,
    kontaktTelefon: u.kontaktTelefon,
    opis: u.opis,
    brojVaucera: u.brojVaucera,
    cenaPoJedinici: Number(u.cenaPoJedinici),
    vrednostRsd: Number(u.vrednostRsd),
    mesto: u.mesto,
    adresaPredaje: u.adresaPredaje,
    dodatnaMestaPredaje: u.dodatnaMestaPredaje,
    dodatneAdresePredaje: u.dodatneAdresePredaje,
    datum: sada,
  });
  const r = await prisma.ugovorDobra.updateMany({
    where: { id, status: "NA_PREGLEDU" },
    data: { status: "CEKA_POTPIS", ugovorTekst, pregledaoId: adminId, pregledanoAt: sada, aprUporedjenAt },
  });
  if (r.count === 0) throw new VaucerGreska("Prijava je već obrađena.", 409);

  await logAdminAkcija(adminId, "POKROVITELJSTVO_DOBRA_PRIHVACENO", id, `vaučera ${u.brojVaucera}`);
  await obavesti(u.podnosilacId, {
    tip: "pokroviteljstvo_dobra",
    kljuc: "notifikacije.pokroviteljstvo_dobra_prihvaceno",
    naslov: "Prijava prihvaćena — ugovor čeka potpis",
    tekst: "Fondacija je prihvatila prijavu pokroviteljstva dobrima. Ugovor čeka tvoj potpis.",
    link: "/vauceri/davalac",
  });
  return null;
}

export async function odbijPrijavuDobra(id: string, adminId: string, razlog: string) {
  const r0 = razlog.trim();
  if (r0.length < 5) throw new VaucerGreska("Obrazloženje je obavezno.");
  const u = await prisma.ugovorDobra.findUnique({ where: { id }, select: { podnosilacId: true, status: true } });
  if (!u) throw new VaucerGreska("Prijava nije pronađena.", 404);
  const r = await prisma.ugovorDobra.updateMany({
    where: { id, status: { in: ["NA_PREGLEDU", "CEKA_POTPIS"] } },
    data: {
      status: "ODBIJEN", odbijenoRazlog: r0, pregledaoId: adminId, pregledanoAt: new Date(),
      potpisKodHash: null, potpisKodIstice: null,
    },
  });
  if (r.count === 0) throw new VaucerGreska("Prijava je već obrađena.", 409);
  await logAdminAkcija(adminId, "POKROVITELJSTVO_DOBRA_ODBIJENO", id, r0);
  await obavesti(u.podnosilacId, {
    tip: "pokroviteljstvo_dobra",
    kljuc: "notifikacije.pokroviteljstvo_dobra_odbijeno",
    parametri: { razlog: r0 },
    naslov: "Prijava pokroviteljstva dobrima odbijena",
    tekst: `Prijava je odbijena. Razlog: ${r0}`,
    link: "/vauceri/davalac",
  });
}

// ─── Potpis (čl. 32 st. 1) ──────────────────────────────────────────────────

/**
 * Potpis ugovora (čl. 32 st. 1; odluka vlasnika 24.12.2026, br. 8): jedno dugme, sa sopstvenog
 * naloga, bez koda sa mejla i bez kvačica. Beleže se vreme potpisa i kontrolni broj snimljenog
 * teksta, i izjava o propisima koju ugovor nosi (čl. 28 st. 3). Zatečen nacrt se potpisuje isto.
 *
 * 🔴 Potpis ne izdaje vaučere: ugovor je zaključen tek kad ga prihvati Fondacija, osim
 * zatečenih koje je prihvatila pre potpisa (`pregledanoAt`).
 * 🔴 Ne beleže se IP adresa ni podaci o uređaju.
 */
export async function potpisiUgovorDobra(id: string, userId: string, requestOrigin?: string) {
  const u = await prisma.ugovorDobra.findUnique({ where: { id } });
  if (!u) throw new VaucerGreska("Ugovor nije pronađen.", 404);
  if (u.podnosilacId !== userId) throw new VaucerGreska("Nije tvoj ugovor.", 403);
  if (u.status !== "CEKA_POTPIS" || !u.ugovorTekst) throw new VaucerGreska("Ugovor nije u stanju čekanja potpisa.", 409);
  if (ishodUpisa(await potvrdjenoIme(userId), u.zastupnikImePrezime) === "RAZLIKUJE_SE")
    throw new VaucerGreska(PORUKA_DRUGO_IME, 409);

  const sada = new Date();
  if (!u.pregledanoAt) {
    const r = await prisma.ugovorDobra.updateMany({
      where: { id, status: "CEKA_POTPIS" },
      data: {
        status: "NA_PREGLEDU", podnosilacPotpisaoAt: sada, kontrolniBroj: kontrolniBrojTeksta(u.ugovorTekst),
        izjavaPropisiAt: u.izjavaPropisiAt ?? sada, potpisKodHash: null, potpisKodIstice: null,
      },
    });
    if (r.count === 0) throw new VaucerGreska("Ugovor je već potpisan.", 409);
    void posaljiAdminAlert("Nova prijava pokroviteljstva dobrima (potpisana)", `Davalac: ${u.naziv}`, { mejl: "sazetak" });
    return { cekaFondaciju: true as const };
  }
  return realizujUgovorDobra(id, userId, sada, "CEKA_POTPIS", {}, requestOrigin);
}

/**
 * Zaključenje ugovora (čl. 32–33): ugovor prelazi u POTPISAN, izdaju se vaučeri, snimaju
 * koeficijent i broj POEN-a, a doprinos se BELEŽI (`cekaPeriod`); evidentira ga noćni
 * obračun narednog obračunskog perioda (set 5.1.2, donacije čl. 33 st. 1).
 * Poziva se iz prihvatanja prijave (set 5.0.5) ili iz potpisa zatečenog ugovora.
 */
async function realizujUgovorDobra(
  id: string,
  userId: string,
  sada: Date,
  statusPre: "CEKA_POTPIS" | "NA_PREGLEDU",
  dodatniUslov: Prisma.UgovorDobraWhereInput,
  requestOrigin?: string,
  pregled?: { adminId: string; aprUporedjenAt: Date | null },
) {
  const u = await prisma.ugovorDobra.findUnique({ where: { id } });
  if (!u || !u.ugovorTekst) throw new VaucerGreska("Ugovor nije pronađen.", 404);
  const podnosilac = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, jezik: true, pseudonim: true, wallet: { select: { id: true } } },
  });
  if (!podnosilac || !podnosilac.wallet)
    throw new VaucerGreska("Ugovor ne može potpisati ovaj nalog.", 403);
  if (ishodUpisa(await potvrdjenoIme(userId), u.zastupnikImePrezime) === "RAZLIKUJE_SE")
    throw new VaucerGreska(PORUKA_DRUGO_IME, 409);

  // Koeficijent evidencije pokroviteljstva dobrima je 1,00, i za hranu (čl. 22 st. 2, čl. 33
  // st. 2, odluka vlasnika 24.12.2026). Prijava o hrani podneta ranije nosi snimljen
  // `hranaKoeficijent` i zaključuje se sa njim (čl. 33 st. 5). Snima se uz ugovor, jer otpis po
  // raskidu ide po koeficijentu sa kojim je ugovor evidentiran (čl. 35 st. 2).
  const jeHrana = u.hranaKoeficijent != null;
  const koeficijent = koeficijentZaUgovor(jeHrana ? Number(u.hranaKoeficijent) : null);
  const vrednost = Number(u.vrednostRsd);
  const poen = poenZaUgovor(vrednost, koeficijent);
  const poPoVauceru = poenaPoVauceru(vrednost, u.brojVaucera, jeHrana ? koeficijent : null);
  const vaziDo = vaziDoOd(sada, ROK_VAZENJA_MESECI);
  const kontrolniBroj = kontrolniBrojTeksta(u.ugovorTekst);

  // 🔴 Set 5.1.2 (donacije čl. 33 st. 1, čl. 34 st. 2; Pravilnik čl. 37 st. 1): zaključenjem
  // ugovora doprinos se BELEŽI (`cekaPeriod`), a Protokol ga evidentira u narednom obračunskom
  // periodu — noćni obračun, `evidentirajZabelezenoPokroviteljstvoDobrima`. Ovde nema emisije.
  await prisma.$transaction(async (tx) => {
    const r = await tx.ugovorDobra.updateMany({
      where: { id, status: statusPre, ...dodatniUslov },
      data: {
        status: "POTPISAN", potpisanoAt: sada, kontrolniBroj, vaziDo, koeficijent, poenEvidentirano: poen,
        poenaPoVauceru: poPoVauceru, rokVazenjaMeseci: ROK_VAZENJA_MESECI,
        potpisKodHash: null, potpisKodIstice: null, cekaPeriod: poen > 0,
        ...(pregled ? { pregledaoId: pregled.adminId, pregledanoAt: sada, aprUporedjenAt: pregled.aprUporedjenAt } : {}),
      },
    });
    if (r.count === 0) throw new VaucerGreska("Ugovor je već potpisan.", 409);
    const kodovi = new Set<string>();
    while (kodovi.size < u.brojVaucera) kodovi.add(noviKod());
    await tx.vaucer.createMany({ data: [...kodovi].map((kod) => ({ ugovorId: id, kod })) });
  });

  // Evidencija identiteta (čl. 28 st. 4, Pravilnik čl. 31 st. 2) — kad Fondacija utvrdi da je
  // ugovor zaključen; ishod je proveren gore.
  await upisiIdentitet(userId, u.zastupnikImePrezime, "POKROVITELJSTVO").catch((e) =>
    console.error("[pokroviteljstvo-dobra] upis u evidenciju identiteta nije uspeo", { id, e }),
  );

  await obavesti(userId, {
    tip: "pokroviteljstvo_dobra",
    kljuc: "notifikacije.pokroviteljstvo_dobra_zakljuceno",
    parametri: { poen, broj: u.brojVaucera },
    naslov: "Ugovor zaključen, vaučeri izdati",
    tekst: `Ugovor je zaključen i izdato je ${u.brojVaucera} vaučera. Zabeleženo je ${poen.toLocaleString("sr-RS")} POEN; doprinos se evidentira u narednom obračunskom periodu.`,
    link: "/vauceri/davalac",
  });

  // Primerak ugovora za štampu (čl. 32 st. 1): davaocu na kontakt mejl i podnosiocu.
  await posaljiPrimerakUgovora({
    id,
    ugovorTekst: u.ugovorTekst,
    potpisanoAt: sada,
    kontrolniBroj,
    kontaktEmail: u.kontaktEmail,
    podnosilac: { email: podnosilac.email, jezik: podnosilac.jezik, pseudonim: podnosilac.pseudonim },
    requestOrigin,
  });

  return { poen, koeficijent, brojVaucera: u.brojVaucera, kontrolniBroj };
}

/**
 * Noćni obračun (donacije čl. 33 st. 1, čl. 34 st. 2; Pravilnik čl. 37 st. 1; set 5.1.2):
 * zabeležen doprinos po ugovoru o pokroviteljstvu dobrima zaključenom pre
 * početka ovog obračunskog perioda evidentira se sada, u zapisu podnosioca prijave.
 * Ugovor raskinut pre evidentiranja nije POTPISAN i ne evidentira se (zabeleženo je
 * poništeno raskidom). Emisija ide jedna po jedna, van transakcije (pravilo 8); red se
 * preuzima uslovnim upisom, pa dva prolaza ne emituju dvaput.
 */
export async function evidentirajZabelezenoPokroviteljstvoDobrima(doTrenutka: Date = new Date()): Promise<number> {
  const redovi = await prisma.ugovorDobra.findMany({
    where: { status: "POTPISAN", cekaPeriod: true, emisijaTxId: null, potpisanoAt: { lt: doTrenutka } },
    select: { id: true, podnosilacId: true, poenEvidentirano: true },
    orderBy: { potpisanoAt: "asc" },
  });
  let evidentirano = 0;
  for (const r of redovi) {
    const poen = r.poenEvidentirano ?? 0;
    const preuzet = await prisma.ugovorDobra.updateMany({
      where: { id: r.id, status: "POTPISAN", cekaPeriod: true, emisijaTxId: null },
      data: { cekaPeriod: false },
    });
    if (preuzet.count !== 1) continue;
    if (poen <= 0) continue;
    const w = await prisma.wallet.findUnique({ where: { userId: r.podnosilacId }, select: { id: true } });
    if (!w) {
      await prisma.ugovorDobra.updateMany({ where: { id: r.id, status: "POTPISAN" }, data: { cekaPeriod: true } });
      continue;
    }
    try {
      const { transaction } = await emitujPoen(
        w.id,
        poen,
        TransactionType.EMISIJA_POKROVITELJ_DOBRA,
        `Evidentiran doprinos po pokroviteljstvu dobrima: ${poen.toLocaleString("sr-RS")} POEN`,
        { kljuc: "transakcije.pokroviteljstvo_dobra", parametri: { iznos: poen } },
      );
      await prisma.ugovorDobra.update({ where: { id: r.id }, data: { emisijaTxId: transaction.id } });
      evidentirano++;
    } catch (e) {
      console.error("[pokroviteljstvo-dobra] evidentiranje zabeleženog nije uspelo", { id: r.id, e });
      await prisma.ugovorDobra.updateMany({ where: { id: r.id, status: "POTPISAN" }, data: { cekaPeriod: true } });
      continue;
    }
    await obavesti(r.podnosilacId, {
      tip: "pokroviteljstvo_dobra",
      kljuc: "notifikacije.pokroviteljstvo_dobra_evidentirano",
      parametri: { poen },
      naslov: "Doprinos pokroviteljstva dobrima je evidentiran",
      tekst: `Zabeležen doprinos po ugovoru o pokroviteljstvu dobrima evidentiran je u obračunskom periodu koji je počeo: ${poen.toLocaleString("sr-RS")} POEN.`,
      link: "/novcanik",
    }).catch(() => {});
    // Pokroviteljstvo je trag učešća (dokaz stvarnosti čl. 19). Ne baca.
    await probajEvidentiratiPotvrde(r.podnosilacId);
  }
  return evidentirano;
}

/** Zaglavlje primerka: „Zaključeno elektronski na Platformi KOLO, dana …, u … časova, kontrolni broj …". */
export function zaglavljePrimerka(jezik: string | null | undefined, potpisanoAt: Date, kontrolniBroj: string): string {
  const vreme = (o: Intl.DateTimeFormatOptions) =>
    potpisanoAt.toLocaleString("sr-RS", { timeZone: "Europe/Belgrade", ...o });
  return prevedi(jezik, "vauceri.primerak_zaglavlje", {
    datum: vreme({ day: "2-digit", month: "2-digit", year: "numeric" }),
    vreme: vreme({ hour: "2-digit", minute: "2-digit", hour12: false }),
    kontrolni: kontrolniBroj,
  });
}

async function posaljiPrimerakUgovora(p: {
  id: string;
  ugovorTekst: string;
  potpisanoAt: Date;
  kontrolniBroj: string;
  kontaktEmail: string | null;
  podnosilac: { email: string | null; jezik: string | null; pseudonim: string };
  requestOrigin?: string;
}) {
  const telo = (jezik: string) => [
    esc(zaglavljePrimerka(jezik, p.potpisanoAt, p.kontrolniBroj)),
    ...p.ugovorTekst.split("\n").filter((r) => r.trim()).map((r) => esc(r)),
  ];
  try {
    if (p.kontaktEmail) {
      // Davalac nije nužno korisnik platforme — dobija ceo tekst u mejlu.
      await posaljiEmailRaw(
        p.kontaktEmail,
        prevedi("sr", "vauceri.mejl_primerak_naslov"),
        emailLayout({
          naslov: prevedi("sr", "vauceri.mejl_primerak_naslov"),
          telo: [prevedi("sr", "vauceri.mejl_primerak_davalac"), ...telo("sr")],
          jezik: "sr",
        }),
        "primerak-ugovora-dobra",
      );
    }
    if (p.podnosilac.email && p.podnosilac.email !== p.kontaktEmail) {
      const jezik = p.podnosilac.jezik ?? "sr";
      await posaljiEmailRaw(
        p.podnosilac.email,
        prevedi(jezik, "vauceri.mejl_primerak_naslov"),
        emailLayout({
          naslov: prevedi(jezik, "vauceri.mejl_primerak_naslov"),
          pozdrav: p.podnosilac.pseudonim,
          telo: [prevedi(jezik, "vauceri.mejl_primerak_podnosilac"), ...telo(jezik)],
          dugme: {
            tekst: prevedi(jezik, "vauceri.mejl_primerak_dugme"),
            link: `${bazniUrl(p.requestOrigin)}/vauceri/davalac/ugovor/${p.id}`,
          },
          jezik,
        }),
        "primerak-ugovora-dobra",
      );
    }
  } catch (e) {
    console.error("[pokroviteljstvo-dobra] primerak ugovora nije poslat", p.id, e);
  }
}

// ─── Uzimanje vaučera (nabavke čl. 30, 32, 33) ────────────────────────────

/**
 * Korisnik uzima vaučer (nabavke čl. 33). Reda i roka za prijavu nema: vaučer
 * dobija korisnik koji ga prvi zatraži (čl. 32 st. 2).
 *
 * Sve ide u JEDNOJ transakciji:
 *  1. zapis korisnika se zaključava (`FOR UPDATE`), pa dva istovremena uzimanja
 *     istog korisnika ne mogu oba da prođu proveru „najviše dva" ni proveru POEN-a;
 *  2. uslovi se proveravaju nad zaključanim stanjem (`smeUzetiVaucer`): korisnik
 *     iz čl. 4 nabavki, ne vodi upis i nije njegov radnik, najviše dva
 *     neiskorišćena vaučera i najviše jedan iz istog ugovora, dovoljno raspoloživih POEN-a (stanje − rezervacije
 *     nabavke) — zapis ne ide u minus;
 *  3. slobodan vaučer se uzima uz `FOR UPDATE SKIP LOCKED` i uslovnim upisom
 *     (`status: "SLOBODAN"`), pa dva korisnika ne mogu uzeti isti vaučer;
 *  4. u zapisu korisnika se poništava broj POEN-a po vaučeru sopstvenim tipom
 *     `PONISTENJE_VAUCER`, u korist Protokola, sa opisom dobra odnosno usluge i
 *     nazivom davaoca — zapis se prikazuje uz pseudonim kao svaki drugi (čl. 33 st. 2);
 *     🔴 pristanak se za to ne traži (set 5.3.1, odluka vlasnika 07.12.2026);
 *  5. `izjavaNepovezanAt`, `pristanakPrikazAt`, `pristanakPrikazTekst` i `pristanakPovucenAt`
 *     nose samo zatečeni redovi i ne upisuju se više (izjava ukinuta 31.12.2026).
 */
export async function uzmiVaucer(userId: string, ugovorId: string) {
  const sada = new Date();
  const ishod = await prisma.$transaction(async (tx) => {
    const korisnik = await tx.user.findUnique({
      where: { id: userId },
      select: {
        deaktiviranAt: true, status: true, verified: true, indeksStvarnosti: true,
        wallet: { select: { id: true } },
      },
    });
    if (!korisnik || !korisnik.wallet) throw new VaucerGreska("Korisnik nije pronađen.", 404);
    const walletId = korisnik.wallet.id;
    await tx.$queryRaw`SELECT id FROM "Wallet" WHERE id = ${walletId} FOR UPDATE`;

    const u = await tx.ugovorDobra.findUnique({
      where: { id: ugovorId },
      select: {
        status: true, podnosilacId: true, upisId: true, opis: true, naziv: true, vaziDo: true, vrednostRsd: true,
        brojVaucera: true, poenaPoVauceru: true,
        upis: { select: { vlasnikUserId: true, obrisanAt: true, naziv: true } },
      },
    });
    // Obrisan upis: ponuda vaučera prestaje (donacije čl. 18 st. 4).
    if (!u || u.status !== "POTPISAN" || !u.vaziDo || u.vaziDo.getTime() <= sada.getTime() || u.upis?.obrisanAt)
      throw new VaucerGreska("Vaučeri ovog ugovora nisu dostupni.", 404);
    const poenaPoV = u.poenaPoVauceru ?? poenaPoVauceru(Number(u.vrednostRsd), u.brojVaucera);

    const [w, nab, aktivnihDobra, aktivnihLanca, aktivnihIzUgovora, ovlascenja] = await Promise.all([
      tx.wallet.findUniqueOrThrow({ where: { id: walletId }, select: { balance: true } }),
      rezervisanoZaNabavku(userId, tx),
      tx.vaucer.count({ where: { imalacId: userId, status: "DODELJEN" } }),
      // Nabavke čl. 43 st. 3 (set 5.1.2): u granicu od dva ulaze i vaučeri programa raspodele
      // hrane i lanca (`protokol/lanac.ts`).
      tx.lanacVaucer.count({ where: { imalacId: userId, status: "DODELJEN" } }),
      // Nabavke čl. 30 st. 3 (set 5.1.0): najviše jedan neiskorišćen iz istog ugovora.
      tx.vaucer.count({ where: { imalacId: userId, ugovorId, status: "DODELJEN" } }),
      // Radnik koji očitava vaučere ovog upisa (donacije čl. 36).
      u.upisId
        ? tx.davalacZaposleni.count({ where: { upisId: u.upisId, zaposleniUserId: userId, opozvanAt: null } })
        : 0,
    ]);
    const provera = smeUzetiVaucer({
      ...korisnik,
      userId,
      // Ni korisnik koji vodi upis ne uzima vaučere svog pokrovitelja (čl. 36).
      podnosilacId: u.upis?.vlasnikUserId === userId ? userId : u.podnosilacId,
      jeRadnik: ovlascenja > 0,
      aktivnihVaucera: aktivnihDobra + aktivnihLanca,
      aktivnihIzUgovora,
      // Ograničen iznos se ne koristi (donacije čl. 6 st. 7, set 5.0.9).
      raspolozivo: raspolozivo(w.balance) - nab,
      poenaPoVauceru: poenaPoV,
    });
    if (!provera.ok) throw new VaucerGreska(provera.razlog, 403);

    // Prvi slobodan vaučer; zaključan red koji drugi upravo uzima se preskače.
    const slobodni = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Vaucer"
      WHERE "ugovorId" = ${ugovorId} AND status = 'SLOBODAN'
      ORDER BY "createdAt" ASC, id ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED`;
    const vaucerId = slobodni[0]?.id;
    if (!vaucerId) throw new VaucerGreska("Svi vaučeri ovog ugovora su uzeti.", 409);
    const r = await tx.vaucer.updateMany({
      where: { id: vaucerId, status: "SLOBODAN", imalacId: null },
      data: {
        status: "DODELJEN", imalacId: userId, dodeljenAt: sada, ponisteno: poenaPoV,
      },
    });
    if (r.count !== 1) throw new VaucerGreska("Vaučer je u međuvremenu uzet. Pokušaj ponovo.", 409);

    const txId = await upisiPar(tx, {
      fromWalletId: walletId,
      toWalletId: PROTOKOL_WALLET_ID,
      iznos: poenaPoV,
      type: TransactionType.PONISTENJE_VAUCER,
      description: `Vaučer: ${u.opis} — ${u.naziv}`,
      opisKljuc: "transakcije.vaucer_uzet",
      opisParametri: { opis: u.opis, davalac: u.naziv },
    });
    await tx.vaucer.update({ where: { id: vaucerId }, data: { ponistenjeTxId: txId } });
    return { vaucerId, opis: u.opis, davalac: u.naziv, poen: poenaPoV };
  });

  try {
    await obavesti(userId, {
      tip: "vaucer",
      kljuc: "notifikacije.vaucer_uzet",
      parametri: { opis: ishod.opis, davalac: ishod.davalac, poen: ishod.poen },
      naslov: "Uzeo si vaučer",
      tekst: `Uzeo si vaučer: ${ishod.opis} (${ishod.davalac}). Poništeno je ${ishod.poen} POEN.`,
      link: "/pijaca?tip=VAUCERI",
    });
  } catch (e) {
    console.error("[vaucer] obaveštenje o uzimanju nije poslato", userId, e);
  }
  return ishod;
}

// ─── Davalac: provera koda i realizacija (nabavke čl. 34) ───────────────────

/** Ugovor za proveru ovlašćenja: podnosilac i upis (sa korisnikom koji ga vodi). */
const UGOVOR_ZA_OVLASCENJE = {
  podnosilacId: true,
  upisId: true,
  upis: { select: { vlasnikUserId: true } },
} as const;

/**
 * Šta davalac vidi za uneti kod (nabavke čl. 34 st. 1, Politika čl. 29): opis,
 * stanje, rok važenja i PSEUDONIM imaoca. 🔴 Ništa drugo o imaocu — ni id, ni
 * ime, ni mejl, ni evidencija identiteta. Kod tuđeg davaoca se ponaša kao nepoznat.
 */
export async function proveriKodZaDavaoca(korisnikId: string, kodUnos: string): Promise<{
  stanje: StanjeZaDavaoca;
  opis: string | null;
  vaziDo: string | null;
  pseudonim: string | null;
}> {
  const kod = normalizujKod(kodUnos);
  const v = kod
    ? await prisma.vaucer.findUnique({
        where: { kod },
        select: {
          status: true,
          imalac: { select: { pseudonim: true } },
          ugovor: { select: { ...UGOVOR_ZA_OVLASCENJE, opis: true, vaziDo: true } },
        },
      })
    : null;
  // Kod tuđeg davaoca ponaša se kao nepoznat.
  if (!v || !(await smePotvrditiVaucer(korisnikId, v.ugovor)))
    return { stanje: "NEPOZNAT", opis: null, vaziDo: null, pseudonim: null };
  return {
    stanje: stanjeZaDavaoca({ status: v.status, vaziDo: v.ugovor.vaziDo, sada: new Date() }),
    opis: v.ugovor.opis,
    vaziDo: v.ugovor.vaziDo?.toISOString() ?? null,
    pseudonim: v.imalac?.pseudonim ?? null,
  };
}

/**
 * Davalac — korisnik koji vodi upis (odnosno podnosilac ugovora) ili radnik koga je
 * odredio za taj upis — potvrđuje predaju dobra odnosno pružanje usluge (nabavke čl.
 * 34 st. 1–2). Ko je potvrdio, beleži se u `Vaucer.potvrdioId`.
 *
 * 🔴 Potvrdom je vaučer samo ISKORIŠĆEN — POEN se ne pomera, jer je poništen već
 * pri uzimanju (čl. 33). Nema upisa u istoriju i nema provere stanja imaoca.
 */
export async function potvrdiRealizaciju(korisnikId: string, kodUnos: string) {
  const kod = normalizujKod(kodUnos);
  if (!kod) throw new VaucerGreska("Upiši kod vaučera.");
  const v = await prisma.vaucer.findUnique({
    where: { kod },
    select: {
      id: true, status: true, imalacId: true,
      ugovor: { select: { ...UGOVOR_ZA_OVLASCENJE, id: true, opis: true, naziv: true, vaziDo: true } },
    },
  });
  if (!v || !(await smePotvrditiVaucer(korisnikId, v.ugovor)))
    throw new VaucerGreska("Nepoznat kod.", 404);
  const stanje = stanjeZaDavaoca({ status: v.status, vaziDo: v.ugovor.vaziDo, sada: new Date() });
  if (stanje !== "VAZI" || !v.imalacId) throw new VaucerGreska("Vaučer se ne može realizovati.", 409);
  // Niko ne potvrđuje sopstveni vaučer.
  if (v.imalacId === korisnikId) throw new VaucerGreska("Sopstveni vaučer ne možeš potvrditi.", 403);
  const opis = v.ugovor.opis;

  const r = await prisma.vaucer.updateMany({
    where: { id: v.id, status: "DODELJEN" },
    data: { status: "ISKORISCEN", iskoriscenAt: new Date(), potvrdioId: korisnikId },
  });
  if (r.count !== 1) throw new VaucerGreska("Vaučer je već iskorišćen.", 409);

  try {
    await obavesti(v.imalacId, {
      tip: "vaucer",
      kljuc: "notifikacije.vaucer_iskoriscen",
      parametri: { opis, dana: 30 },
      naslov: "Vaučer je iskorišćen",
      tekst:
        `Davalac je potvrdio da je vaučer „${opis}" iskorišćen. ` +
        "Ako dobro nisi primio, odnosno usluga nije pružena, možeš da podneseš prigovor sa svog profila.",
      link: "/pijaca?tip=VAUCERI",
    });
  } catch (e) {
    console.error("[vaucer] obaveštenje o realizaciji nije poslato", v.imalacId, e);
  }
  return { opis };
}

/**
 * Iskorišćeni vaučeri ugovora jednog upisa, za stranicu pokrovitelja (nabavke čl.
 * 34 st. 2: iskorišćen vaučer se beleži kod davaoca uz pseudonim imaoca). Samo
 * korisniku koji vodi upis — radnik ugovore ne vidi. 🔴 Samo pseudonimi imaoca i
 * potvrdioca, nikad id ni ime.
 */
export async function iskorisceniVauceriUpisa(upisId: string) {
  const redovi = await prisma.vaucer.findMany({
    where: { status: "ISKORISCEN", ugovor: { upisId } },
    orderBy: { iskoriscenAt: "desc" },
    take: 500,
    select: {
      id: true,
      ugovorId: true,
      iskoriscenAt: true,
      ugovor: { select: { opis: true } },
      imalac: { select: { pseudonim: true } },
      potvrdio: { select: { pseudonim: true } },
    },
  });
  return redovi.map((r) => ({
    id: r.id,
    ugovorId: r.ugovorId,
    opis: r.ugovor.opis,
    iskoriscenAt: r.iskoriscenAt?.toISOString() ?? null,
    pseudonim: r.imalac?.pseudonim ?? null,
    potvrdio: r.potvrdio?.pseudonim ?? null,
  }));
}

// ─── Radnik koji očitava vaučere (donacije čl. 32 st. 3, nabavke čl. 34 st. 1) ───

/**
 * Ovlašćenje kojim se vaučer sme očitati: nije opozvano, upis nije obrisan, a nalog radnika je
 * aktivan i u Kolu U TRENUTKU provere — ko u međuvremenu izgubi status ne potvrđuje.
 */
const vazeceOvlascenje = (userId: string) =>
  ({
    zaposleniUserId: userId,
    opozvanAt: null,
    upis: { obrisanAt: null },
    zaposleni: { verified: true, status: "ACTIVE", deaktiviranAt: null },
  }) satisfies Prisma.DavalacZaposleniWhereInput;

/**
 * 🔴 Vaučer proverava i potvrđuje korisnik koji vodi upis davaoca ili radnik koga je on odredio
 * za TAJ upis, i niko drugi (donacije čl. 32 st. 3, nabavke čl. 34 st. 1; odluka vlasnika
 * 31.12.2026). Zatečen ugovor bez upisa potvrđuje samo podnosilac prijave.
 */
export async function smePotvrditiVaucer(
  korisnikId: string,
  ugovor: { podnosilacId: string; upisId?: string | null; upis?: { vlasnikUserId: string } | null },
): Promise<boolean> {
  if (!korisnikId) return false;
  if (korisnikId === (ugovor.upis?.vlasnikUserId ?? ugovor.podnosilacId)) return true;
  if (!ugovor.upisId) return false;
  return (await prisma.davalacZaposleni.count({ where: { ...vazeceOvlascenje(korisnikId), upisId: ugovor.upisId } })) > 0;
}

/** Živ upis koji vodi korisnik — inače 403/409. */
async function upisKojiVodi(userId: string, upisId: string) {
  const u = upisId
    ? await prisma.upisPokrovitelja.findUnique({
        where: { id: upisId },
        select: { id: true, vlasnikUserId: true, obrisanAt: true, naziv: true },
      })
    : null;
  if (!u || u.vlasnikUserId !== userId) throw new VaucerGreska("Radnike dodaje korisnik koji vodi upis.", 403);
  if (u.obrisanAt) throw new VaucerGreska("Upis je obrisan.", 409);
  return u;
}

/** Radnik nije u Kolu: ekran traži njegov kod, pa ga korisnik koji vodi upis potvrđuje. */
export type RadnikNijeUKolu = { nijeUKolu: true; pseudonim: string; potvrdaUProzoru: number };
export type RadnikDodat = { nijeUKolu: false; pseudonim: string; upozorenjeDnevno: number | null };

/**
 * Korisnik koji vodi upis dodaje radnika po nadimku. 🔴 Radnik mora biti u Kolu. Ako nije, a uz
 * nadimak je stigao njegov kod, prvo ide OBIČNA potvrda kroz `izvrsiVerifikaciju` (vrsta po
 * statusu, dnevni tempo, nadzor, POEN po dokazu stvarnosti čl. 19), pa tek onda dodavanje.
 *
 * 🔴 To su dve radnje jedna za drugom, nikad jedna u transakciji druge: potvrda upisuje POEN
 * (pravilo 8). Ako potvrda ne prođe, baca njenu grešku i radnik se ne dodaje. Kod mora da pripada
 * baš tom radniku (`korisnikId`), inače bi se potvrdio neko drugi.
 */
export async function odrediZaposlenog(
  davalacUserId: string,
  upisId: string,
  unos: { pseudonim: string; kod?: string; potvrdaPoznavanja?: boolean },
): Promise<RadnikNijeUKolu | RadnikDodat> {
  const pseudonim = unos.pseudonim.trim();
  if (!pseudonim) throw new VaucerGreska("Upiši nadimak radnika.");
  const upis = await upisKojiVodi(davalacUserId, upisId);

  const nalog = await prisma.user.findFirst({
    where: gdePseudonim(pseudonim),
    select: { id: true, pseudonim: true, status: true, deaktiviranAt: true, verified: true },
  });
  if (!nalog) throw new VaucerGreska("Korisnik sa tim nadimkom nije pronađen.", 404);
  const provera = smeBitiZaposleni(nalog, davalacUserId);
  if (!provera.ok) throw new VaucerGreska(provera.razlog);
  const postoji = await prisma.davalacZaposleni.count({
    where: { upisId: upis.id, zaposleniUserId: nalog.id, opozvanAt: null },
  });
  if (postoji > 0) throw new VaucerGreska("Radnik je već dodat.", 409);

  let upozorenjeDnevno: number | null = null;
  if (!nalog.verified) {
    const { izvrsiVerifikaciju, obavestiVerifikovanog, vremenaPotvrdaUProzoru } = await import("./verifikacija-service");
    if (!unos.kod?.trim())
      return {
        nijeUKolu: true,
        pseudonim: nalog.pseudonim,
        potvrdaUProzoru: (await vremenaPotvrdaUProzoru(davalacUserId)).length,
      };
    const potvrda = await izvrsiVerifikaciju({
      verifikatorId: davalacUserId,
      tokenIliBroj: unos.kod,
      potvrdaPoznavanja: unos.potvrdaPoznavanja === true,
      nacin: "LICNO",
      korisnikId: nalog.id,
    });
    obavestiVerifikovanog(potvrda);
    upozorenjeDnevno = potvrda.upozorenjeDnevno;
  }

  try {
    await prisma.davalacZaposleni.create({
      data: { upisId: upis.id, davalacUserId, zaposleniUserId: nalog.id },
    });
  } catch (e) {
    // Delimičan jedinstveni indeks (aktivan par po upisu): istovremen dvostruki zahtev.
    if (e instanceof PrismaVrednosti.PrismaClientKnownRequestError && e.code === "P2002")
      throw new VaucerGreska("Radnik je već dodat.", 409);
    throw e;
  }
  await obavestiRadnika(nalog.id, upis.naziv, true);
  return { nijeUKolu: false, pseudonim: nalog.pseudonim, upozorenjeDnevno };
}

/** Obaveštenje radniku da je dodat, odnosno uklonjen. Ne baca. */
export async function obavestiRadnika(radnikId: string, naziv: string, dodat: boolean) {
  try {
    await obavesti(radnikId, {
      tip: "vaucer",
      kljuc: dodat ? "notifikacije.vaucer_zaposleni_dodat" : "notifikacije.vaucer_zaposleni_opozvan",
      // Ime parametra je `davalac` i u ranijim obaveštenjima u bazi.
      parametri: { davalac: naziv },
      naslov: "Očitavanje vaučera",
      tekst: dodat ? `Možeš da očitavaš vaučere za „${naziv}“.` : `Više ne očitavaš vaučere za „${naziv}“.`,
      link: "/postani-pokrovitelj",
    });
  } catch (e) {
    console.error("[vaucer] obaveštenje radniku nije poslato", radnikId, e);
  }
}

/** Korisnik koji vodi upis uklanja radnika, u svakom trenutku. Red ostaje kao istorija. */
export async function opozoviZaposlenog(davalacUserId: string, id: string) {
  const red = await prisma.davalacZaposleni.findFirst({
    where: { id, opozvanAt: null, upis: { vlasnikUserId: davalacUserId } },
    select: { id: true, zaposleniUserId: true, upis: { select: { naziv: true } } },
  });
  if (!red?.upis) throw new VaucerGreska("Radnik nije pronađen.", 404);
  const r = await prisma.davalacZaposleni.updateMany({
    where: { id: red.id, opozvanAt: null },
    data: { opozvanAt: new Date(), opozvanRazlog: "DAVALAC" },
  });
  if (r.count === 1) await obavestiRadnika(red.zaposleniUserId, red.upis.naziv, false);
}

/** Radnici upisa, uz broj vaučera koje je svaki očitao. Samo korisniku koji vodi upis. */
export async function spisakZaposlenih(davalacUserId: string, upisId: string) {
  const upis = await upisKojiVodi(davalacUserId, upisId);
  const redovi = await prisma.davalacZaposleni.findMany({
    where: { upisId: upis.id, opozvanAt: null },
    orderBy: { dodatAt: "asc" },
    select: { id: true, dodatAt: true, zaposleniUserId: true, zaposleni: { select: { pseudonim: true } } },
  });
  const potvrde = redovi.length
    ? await prisma.vaucer.groupBy({
        by: ["potvrdioId"],
        where: { potvrdioId: { in: redovi.map((r) => r.zaposleniUserId) }, ugovor: { upisId: upis.id } },
        _count: { _all: true },
      })
    : [];
  return redovi.map((r) => ({
    id: r.id,
    pseudonim: r.zaposleni.pseudonim,
    dodatAt: r.dodatAt.toISOString(),
    potvrdjeno: potvrde.find((p) => p.potvrdioId === r.zaposleniUserId)?._count._all ?? 0,
  }));
}

/** Firme za koje korisnik očitava vaučere — samo naziv i logotip, ništa o ugovorima. */
export async function davaociZaposlenog(userId: string) {
  const redovi = await prisma.davalacZaposleni.findMany({
    where: vazeceOvlascenje(userId),
    orderBy: { dodatAt: "asc" },
    select: { upis: { select: { id: true, naziv: true, logoUrl: true } } },
  });
  return redovi.flatMap((r) => (r.upis ? [{ upisId: r.upis.id, naziv: r.upis.naziv, logoUrl: r.upis.logoUrl }] : []));
}

/** Gašenje naloga jedne strane: ovlašćenja prestaju, a radnik se obaveštava. Ne baca. */
export async function opozoviZaposlenePriGasenjuNaloga(userId: string) {
  try {
    const redovi = await prisma.davalacZaposleni.findMany({
      where: { opozvanAt: null, OR: [{ davalacUserId: userId }, { zaposleniUserId: userId }, { upis: { vlasnikUserId: userId } }] },
      select: { id: true, zaposleniUserId: true, upis: { select: { naziv: true } } },
    });
    if (redovi.length === 0) return;
    await prisma.davalacZaposleni.updateMany({
      where: { id: { in: redovi.map((r) => r.id) }, opozvanAt: null },
      data: { opozvanAt: new Date(), opozvanRazlog: "GASENJE_NALOGA" },
    });
    for (const r of redovi)
      if (r.zaposleniUserId !== userId && r.upis) await obavestiRadnika(r.zaposleniUserId, r.upis.naziv, false);
  } catch (e) {
    console.error("[vaucer] opoziv radnika pri gašenju naloga nije uspeo", userId, e);
  }
}

// ─── Istek (nabavke čl. 34 st. 4) ───────────────────────────────────────────

/**
 * Istekli vaučeri prestaju (nabavke čl. 34 st. 4): poništenje izvršeno pri
 * uzimanju se NE ispravlja i ništa se ne otpisuje (donacije čl. 35 st. 4). Zove
 * se iz noćnog posla nabavki.
 */
export async function obradiVaucere(sada = new Date()): Promise<{ isteklo: number }> {
  const r = await prisma.vaucer.updateMany({
    where: { status: { in: ["SLOBODAN", "DODELJEN"] }, ugovor: { vaziDo: { lte: sada } } },
    data: { status: "ISTEKAO", istekaoAt: sada },
  });
  return { isteklo: r.count };
}

/**
 * Gašenje naloga: uzeti, a neiskorišćeni vaučeri se vraćaju u SLOBODAN, da bi
 * dobro ipak stigli do nekog člana. Poništenje izvršeno pri
 * uzimanju se ne ispravlja — zapis ugašenog naloga se ionako poništava (Pravilnik čl. 33).
 */
export async function oslobodiPriGasenjuNaloga(userId: string) {
  try {
    await prisma.vaucer.updateMany({
      where: { imalacId: userId, status: "DODELJEN" },
      data: {
        status: "SLOBODAN", imalacId: null, dodeljenAt: null, ponisteno: 0, ponistenjeTxId: null,
        izjavaNepovezanAt: null, pristanakPrikazAt: null, pristanakPrikazTekst: null,
      },
    });
  } catch (e) {
    console.error("[vaucer] oslobađanje pri gašenju naloga nije uspelo", userId, e);
  }
}

// ─── Raskid po neizvršenju (donacije čl. 35 — sedmi osnov) ───────────────────

/**
 * Fondacija je po prigovoru imaoca (Uslovi čl. 40, vrsta VAUCER) utvrdila da
 * davalac dobro nije predao, odnosno uslugu nije pružio, ni u roku od petnaest
 * dana od poziva — UGOVOR SE RASKIDA (čl. 35 st. 1).
 *
 * Jedna transakcija:
 *  1. ugovor → RASKINUT, a davalac (po MB, odnosno BPG) se upisuje na LISTU
 *     ZABRANE (`ZabranaDavaoca`, čl. 35 st. 5) — nov ugovor nije moguć dok ga
 *     Fondacija sa liste ne skine (`smeNoviUgovor`);
 *  2. svaki vaučer koji do raskida nije iskorišćen (`ulaziURaskid`) prestaje
 *     (NEIZVRSEN), uzet ili ne; imaocu uzetog poništenje izvršeno pri uzimanju
 *     ispravlja se sopstvenim tipom `ISPRAVKA_VAUCER` (nabavke čl. 35 st. 1 t. 3,
 *     Pravilnik čl. 18 st. 5);
 *  3. podnosiocu se otpisuje `otpisPoVauceru × broj vaučera u raskidu` tipom
 *     `OTPIS_POKROVITELJ_DOBRA` — otpisani iznos obuhvata i uvećanje po
 *     koeficijentu. 🔴 Otpis SME u minus (peti osnov, Pravilnik čl. 17 st. 2 t. 5) —
 *     kapirati na nulu bi bila greška (pravilo 4). Teret se ne prenosi.
 *
 * Podnosilac dobija SOPSTVENO obaveštenje (pravilo 3: minus se nikad ne pojavljuje
 * bez reči), a svaki imalac čije je poništenje ispravljeno — svoje.
 */
export async function raskiniUgovorDobra(
  ugovorId: string,
  vaucerPrigovoraId: string,
  adminId: string,
  obrazlozenje: string,
) {
  const razlog = typeof obrazlozenje === "string" ? obrazlozenje.trim() : "";
  if (razlog.length < 10) throw new VaucerGreska("Upiši obrazloženje; ide podnosiocu i u dnevnik izmena.");

  // Raskid ide samo po prigovoru imaoca na vaučer OVOG ugovora, koji nije odbijen.
  const vp = await prisma.vaucer.findFirst({ where: { id: vaucerPrigovoraId, ugovorId }, select: { id: true, imalacId: true } });
  if (!vp || !vp.imalacId) throw new VaucerGreska("Raskid se vrši po prigovoru imaoca vaučera ovog ugovora.", 409);
  const prigovor = await prisma.prigovorNaOdluku.findFirst({
    where: { tipOdluke: "VAUCER", predmetId: vp.id, userId: vp.imalacId, status: { not: "ODBIJENO" } },
    select: { id: true },
  });
  if (!prigovor) throw new VaucerGreska("Raskid se vrši samo po prigovoru imaoca vaučera.", 409);
  return izvrsiRaskid(ugovorId, adminId, razlog, { vrsta: "PRIGOVOR", vaucerId: vp.id, prigovorId: prigovor.id });
}

/**
 * Raskid ugovora sa vaučerima koji važe, pri brisanju upisa na zahtev firme (donacije čl. 18
 * st. 5 → čl. 35 st. 2–4, bez liste zabrane). Poziva se samo iz `obrisiUpisNaZahtevFirme`. Vraća broj raskinutih.
 */
export async function raskiniUgovoreObrisanogUpisa(upisId: string, adminId: string, razlog: string): Promise<number> {
  const ugovori = await prisma.ugovorDobra.findMany({
    where: {
      upisId, status: "POTPISAN", vaziDo: { gt: new Date() },
      vauceri: { some: { status: { in: ["SLOBODAN", "DODELJEN"] } } },
    },
    select: { id: true },
  });
  for (const u of ugovori) await izvrsiRaskid(u.id, adminId, razlog, { vrsta: "BRISANJE_UPISA" });
  return ugovori.length;
}

type OsnovRaskida = { vrsta: "PRIGOVOR"; vaucerId: string; prigovorId: string } | { vrsta: "BRISANJE_UPISA" };

async function izvrsiRaskid(ugovorId: string, adminId: string, razlog: string, osnov: OsnovRaskida) {
  const poPrigovoru = osnov.vrsta === "PRIGOVOR";
  const u = await prisma.ugovorDobra.findUnique({
    where: { id: ugovorId },
    select: {
      id: true, status: true, podnosilacId: true, opis: true, brojVaucera: true, poenEvidentirano: true,
      cekaPeriod: true, emisijaTxId: true, vrstaDavaoca: true, maticniBroj: true, bpg: true, naziv: true, upisId: true,
      upis: { select: { drzava: true } },
      podnosilac: { select: { wallet: { select: { id: true } } } },
      vauceri: { select: { id: true, status: true, imalacId: true, ponisteno: true, pristanakPovucenAt: true } },
    },
  });
  if (!u) throw new VaucerGreska("Ugovor nije pronađen.", 404);
  if (u.status !== "POTPISAN") throw new VaucerGreska("Raskida se samo potpisan ugovor.", 409);
  const podWalletId = u.podnosilac.wallet?.id;
  if (!podWalletId) throw new VaucerGreska("Podnosilac nema zapis u Protokolu.", 500);

  // 🔴 Set 5.1.2 (donacije čl. 33 st. 1): ugovor raskinut pre evidentiranja — zabeleženo se
  // poništava bez otpisa (uslovnim upisom `cekaPeriod` u transakciji ispod, pa ga noćni
  // obračun više ne vidi). Evidentiranje u toku (noćni obračun je preuzeo red) čeka se.
  const stanjeEvidencije = stanjeEvidencijeDobra(u);
  if (stanjeEvidencije === "U_TOKU")
    throw new VaucerGreska("Doprinos po ovom ugovoru se upravo zapisuje. Pokušaj ponovo za minut.", 409);
  const evidentiran = stanjeEvidencije === "EVIDENTIRAN" ? (u.poenEvidentirano ?? 0) : 0;
  const uRaskidu = u.vauceri.filter((v) => ulaziURaskid(v, osnov.vrsta === "PRIGOVOR" ? osnov.vaucerId : ""));
  const poVauceru = otpisPoVauceru(evidentiran, u.brojVaucera);
  const otpis = otpisPriRaskidu(evidentiran, u.brojVaucera, uRaskidu.length);
  const zaIspravku = uRaskidu.filter((v) => v.imalacId && v.ponisteno > 0);
  const imaoci = await prisma.wallet.findMany({
    where: { userId: { in: zaIspravku.map((v) => v.imalacId!) } },
    select: { id: true, userId: true },
  });
  const opis = u.opis;
  const sada = new Date();
  const ispravljeno: { userId: string; poen: number }[] = [];
  const kljuc = kljucDavaoca(u);
  const drzavaUgovora = drzavaDavaoca(u.upis?.drzava);

  await prisma.$transaction(async (tx) => {
    // Pravilo 1: zbir svih stanja (zero-sum) se proverava na kraju ove transakcije;
    // po novčaniku proveru radi `upisiPar`.
    const snimak = await snimiZbir(tx, []);
    const r = await tx.ugovorDobra.updateMany({
      where: { id: u.id, status: "POTPISAN", cekaPeriod: u.cekaPeriod, emisijaTxId: u.emisijaTxId },
      data: {
        status: "RASKINUT", raskinutoAt: sada, raskidObrazlozenje: razlog, raskinuoId: adminId, raskidOtpis: otpis,
        cekaPeriod: false,
      },
    });
    if (r.count !== 1) throw new VaucerGreska("Ugovor je u međuvremenu promenio stanje.", 409);

    // Čl. 35 st. 5 — lista zabrane, do odluke Fondacije. Davalac koji je već na
    // listi ne dobija drugi aktivan red.
    // Lista zabrane se vezuje za upis (čl. 18 st. 3). 🔴 Firma koju je neko upisao bez njenog
    // znanja ne ide na listu (čl. 18 st. 5, odluka vlasnika 25.12.2026): upisuje je pravi vlasnik.
    const naListu = poPrigovoru && !(await tx.zabranaDavaoca.findFirst({
      where: { skinutoAt: null, OR: [
        ...(u.upisId ? [{ upisId: u.upisId }] : []),
        // Isti broj u drugoj državi je drugi davalac; red bez upisa je zatečen, iz Srbije.
        { ...kljuc, upis: { drzava: drzavaUgovora } },
        ...(drzavaUgovora === "RS" ? [{ ...kljuc, upisId: null }] : []),
      ] },
      select: { id: true },
    }));
    if (naListu)
      await tx.zabranaDavaoca.create({
        data: {
          upisId: u.upisId,
          vrstaDavaoca: u.vrstaDavaoca,
          maticniBroj: u.vrstaDavaoca === "FIRMA" ? u.maticniBroj : null,
          bpg: u.vrstaDavaoca === "GAZDINSTVO" ? u.bpg : null,
          naziv: u.naziv,
          ugovorId: u.id,
          razlog,
          upisaoId: adminId,
          upisanoAt: sada,
        },
      });

    for (const v of uRaskidu) {
      const rv = await tx.vaucer.updateMany({
        where: { id: v.id, status: v.status },
        data: { status: "NEIZVRSEN", neizvrsenAt: sada, otpisano: poVauceru },
      });
      if (rv.count !== 1) throw new VaucerGreska("Vaučer je u međuvremenu promenio stanje.", 409);
      const w = v.imalacId && v.ponisteno > 0 ? imaoci.find((x) => x.userId === v.imalacId) : null;
      if (w) {
        const id = await upisiPar(tx, {
          fromWalletId: PROTOKOL_WALLET_ID,
          toWalletId: w.id,
          iznos: v.ponisteno,
          type: TransactionType.ISPRAVKA_VAUCER,
          // Imalac koji je povukao pristanak na prikaz dok se tražio (do seta 5.3.1) ne dobija opis
          // dobra ni u ispravci — zapis ostaje, opis ne.
          ...(v.pristanakPovucenAt
            ? { description: null, opisKljuc: null }
            : {
                description: `Ispravka evidencije — vaučer „${opis}"`,
                opisKljuc: "transakcije.vaucer_ispravka",
                opisParametri: { opis },
              }),
        });
        await tx.vaucer.update({ where: { id: v.id }, data: { ispravkaTxId: id } });
        ispravljeno.push({ userId: v.imalacId!, poen: v.ponisteno });
      }
    }

    if (otpis > 0) {
      const id = await upisiPar(tx, {
        fromWalletId: podWalletId,
        toWalletId: PROTOKOL_WALLET_ID,
        iznos: otpis,
        type: TransactionType.OTPIS_POKROVITELJ_DOBRA,
        description: `Otpis po raskidu ugovora o pokroviteljstvu dobrima — ${opis}`,
        opisKljuc: "transakcije.pokroviteljstvo_dobra_otpis",
        opisParametri: { opis },
      });
      await tx.ugovorDobra.update({ where: { id: u.id }, data: { raskidOtpisTxId: id } });
      await tx.vaucer.updateMany({ where: { id: { in: uRaskidu.map((v) => v.id) } }, data: { otpisTxId: id } });
    }
    await proveriZbir(tx, snimak, "Ispravka po vaučeru i otpis po raskidu ugovora o dobrima");
  });

  const stanje = await prisma.wallet.findUnique({ where: { id: podWalletId }, select: { balance: true } });
  try {
    const uMinusu = (stanje?.balance ?? 0) < 0;
    if (!poPrigovoru) {
      await obavesti(u.podnosilacId, {
        tip: "pokroviteljstvo_dobra",
        kljuc: uMinusu ? "notifikacije.pokroviteljstvo_dobra_raskid_brisanje_minus" : "notifikacije.pokroviteljstvo_dobra_raskid_brisanje",
        parametri: { opis, poen: otpis, broj: uRaskidu.length, stanje: stanje?.balance ?? 0, razlog },
        naslov: uMinusu ? "Ugovor o vaučerima je raskinut: zapis je u minusu" : "Ugovor o vaučerima je raskinut",
        tekst:
          `Upis se briše na zahtev firme, pa je raskinut i ugovor „${opis}“. Prestali su vaučeri koji nisu iskorišćeni (${uRaskidu.length}), a otpisano je ${otpis} POEN.` +
          (uMinusu ? ` Tvoj zapis je sada ${stanje?.balance ?? 0} POEN; POEN koji pristigne prvo popunjava minus.` : "") +
          ` Razlog: ${razlog}`,
        link: "/novcanik",
      });
    } else if (stanjeEvidencije === "ZABELEZEN") {
      await obavesti(u.podnosilacId, {
        tip: "pokroviteljstvo_dobra",
        kljuc: "notifikacije.pokroviteljstvo_dobra_raskid_ponisteno",
        parametri: { opis, zabelezeno: u.poenEvidentirano ?? 0, broj: uRaskidu.length, obrazlozenje: razlog },
        naslov: "Ugovor o vaučerima je raskinut",
        tekst:
          `Fondacija je po prigovoru utvrdila da obaveza iz ugovora „${opis}" nije izvršena i ugovor je raskinut. ` +
          `Vaučeri koji nisu iskorišćeni (${uRaskidu.length}) su prestali. Zabeležen doprinos po ugovoru (${u.poenEvidentirano ?? 0} POEN) ` +
          `nije bio evidentiran i poništen je, bez otpisa. Davalac je upisan na listu zabrane i ne može zaključiti nov ugovor o pokroviteljstvu dobrima dok ga Fondacija sa liste ne skine. Obrazloženje: ${razlog}`,
        link: "/vauceri/davalac",
      });
    } else await obavesti(u.podnosilacId, {
      tip: "pokroviteljstvo_dobra",
      kljuc: uMinusu ? "notifikacije.pokroviteljstvo_dobra_raskid_zabrana_minus" : "notifikacije.pokroviteljstvo_dobra_raskid_zabrana",
      parametri: { opis, poen: otpis, broj: uRaskidu.length, stanje: stanje?.balance ?? 0, obrazlozenje: razlog },
      naslov: uMinusu ? "Ugovor o vaučerima je raskinut: zapis je u minusu" : "Ugovor o vaučerima je raskinut",
      tekst:
        `Fondacija je po prigovoru utvrdila da obaveza iz ugovora „${opis}" nije izvršena i ugovor je raskinut. ` +
        `Vaučeri koji nisu iskorišćeni (${uRaskidu.length}) su prestali i otpisano je ${otpis} POEN.` +
        (uMinusu ? ` Tvoj zapis je sada ${stanje?.balance ?? 0} POEN; POEN koji pristigne prvo popunjava minus.` : "") +
        ` Davalac je upisan na listu zabrane i ne može zaključiti nov ugovor o pokroviteljstvu dobrima dok ga Fondacija sa liste ne skine. Obrazloženje: ${razlog}`,
      link: "/vauceri/davalac",
    });
  } catch (e) {
    console.error("[vaucer] obaveštenje o raskidu nije poslato", u.podnosilacId, e);
  }
  for (const i of ispravljeno) {
    try {
      await obavesti(i.userId, {
        tip: "vaucer",
        kljuc: poPrigovoru ? "notifikacije.vaucer_raskid_ispravka" : "notifikacije.vaucer_raskid_brisanje",
        parametri: { opis, poen: i.poen },
        naslov: "Vaučer je prestao, poništenje je ispravljeno",
        tekst: poPrigovoru
          ? `Ugovor za vaučer „${opis}" je raskinut jer davalac nije izvršio obavezu. Vaučer je prestao, a u tvoj zapis je vraćeno ${i.poen} POEN.`
          : `Vaučer „${opis}“ više ne važi, jer je upis davaoca obrisan. U tvoj zapis je vraćeno ${i.poen} POEN.`,
        link: "/pijaca?tip=VAUCERI",
      });
    } catch (e) {
      console.error("[vaucer] obaveštenje imaocu nije poslato", i.userId, e);
    }
  }

  await logAdminAkcija(adminId, "UGOVOR_DOBRA_RASKID", u.id,
    `vaučera u raskidu ${uRaskidu.length}, otpis ${otpis} POEN${stanjeEvidencije === "ZABELEZEN" ? " (zabeleženo poništeno pre evidentiranja)" : ""}, ispravki ${ispravljeno.length}; ${osnov.vrsta === "PRIGOVOR" ? `prigovor ${osnov.prigovorId}` : "brisanje upisa na zahtev firme"}${poPrigovoru ? "; lista zabrane" : ""}; razlog: ${razlog}`);
  return { otpis, uRaskidu: uRaskidu.length, ispravki: ispravljeno.length };
}

// ─── Lista zabrane (donacije čl. 35 st. 5) ──────────────────────────────────

/** Lista zabrane za administratorski tim — aktivni redovi i istorija skidanja. */
export async function listaZabrana() {
  const redovi = await prisma.zabranaDavaoca.findMany({
    include: { upis: { select: { drzava: true } } },
    orderBy: [{ skinutoAt: { sort: "asc", nulls: "first" } }, { upisanoAt: "desc" }],
    take: 200,
  });
  return redovi.map((z) => ({
    id: z.id,
    vrstaDavaoca: z.vrstaDavaoca,
    maticniBroj: z.maticniBroj,
    bpg: z.bpg,
    drzava: drzavaDavaoca(z.upis?.drzava),
    naziv: z.naziv,
    razlog: z.razlog,
    upisanoAt: z.upisanoAt.toISOString(),
    skinutoAt: z.skinutoAt?.toISOString() ?? null,
    skidanjeRazlog: z.skidanjeRazlog,
  }));
}

/**
 * Fondacija skida davaoca sa liste zabrane (čl. 35 st. 5), uz obrazloženje.
 * Red ostaje kao istorija; posle toga davalac ponovo sme da podnese prijavu.
 */
export async function skiniZabranu(id: string, adminId: string, obrazlozenje: string) {
  const razlog = typeof obrazlozenje === "string" ? obrazlozenje.trim() : "";
  if (razlog.length < 5) throw new VaucerGreska("Obrazloženje je obavezno.");
  const r = await prisma.zabranaDavaoca.updateMany({
    where: { id, skinutoAt: null },
    data: { skinutoAt: new Date(), skinuoId: adminId, skidanjeRazlog: razlog },
  });
  if (r.count === 0) throw new VaucerGreska("Zabrana nije pronađena ili je već skinuta.", 404);
  await logAdminAkcija(adminId, "ZABRANA_DAVAOCA_SKINUTA", id, razlog);
}

/**
 * Odluka Fondacije da davalac sme da zaključi naredni ugovor iako nije iskorišćena
 * polovina vaučera prethodnog (čl. 29 st. 4, set 4.8.4; N2-M6). Samo superadmin
 * (ruta), obrazloženje obavezno. Odnosi se na poslednji potpisan ugovor.
 */
export async function dozvoliNaredniUgovor(ugovorId: string, adminId: string, obrazlozenje: string) {
  const razlog = typeof obrazlozenje === "string" ? obrazlozenje.trim() : "";
  if (razlog.length < 5) throw new VaucerGreska("Obrazloženje je obavezno.");
  const r = await prisma.ugovorDobra.updateMany({
    where: { id: ugovorId, potpisanoAt: { not: null }, naredniDozvoljenAt: null },
    data: { naredniDozvoljenAt: new Date(), naredniDozvolioId: adminId, naredniDozvolaRazlog: razlog },
  });
  if (r.count === 0) throw new VaucerGreska("Ugovor nije potpisan ili je naredni ugovor već dozvoljen.", 404);
  await logAdminAkcija(adminId, "UGOVOR_DOBRA_NAREDNI_DOZVOLJEN", ugovorId, razlog);
}

/** Odgovor rute na izuzetak iz ovog modula — poruka i status iz `VaucerGreska`. */
export async function odgovorNaGresku(e: unknown) {
  const { greska, greskaPoPoljima } = await import("@/lib/greska-api");
  if (e instanceof VaucerGreska) return e.polja ? greskaPoPoljima(e.message, e.polja, e.status) : greska(e.message, e.status);
  console.error("[pokroviteljstvo-dobra]", e);
  return greska(e instanceof Error ? e.message : "Greška.", 500);
}

// ─── Rang-lista pokrovitelja, deo „Dobra" (donacije čl. 25 st. 1) ───

/**
 * Javna rang-lista pokroviteljstva dobrima: zbir vrednosti svih
 * potpisanih ugovora (potpisanih, pa i kasnije raskinutih) po davaocu. 🔴 Bira se
 * samo ono što pravilo `rangListaDobara` treba — nikad `poenEvidentirano`,
 * koeficijent, podnosilac ni kontakt — a izlaz nosi samo naziv i iznos u dinarima.
 */
export async function javnaRangListaDobara() {
  const ugovori = await prisma.ugovorDobra.findMany({
    where: { potpisanoAt: { not: null }, status: { in: ["POTPISAN", "RASKINUT"] } },
    select: {
      vrstaDavaoca: true, maticniBroj: true, bpg: true, naziv: true, logoUrl: true, vrednostRsd: true, potpisanoAt: true,
      upis: { select: { drzava: true, naziv: true, logoUrl: true, uklonjenSaRangListeAt: true } },
    },
  });
  // Naziv i logotip iz upisa (čl. 26 st. 2); obrisan upis ostaje na rang-listi,
  // uklanja se samo na zahtev korisnika koji ga je vodio (čl. 18 st. 4).
  return rangListaDobara(
    ugovori
      .filter((u) => naRangListi(u.upis))
      .map((u) => ({
        drzava: u.upis?.drzava,
        vrstaDavaoca: u.vrstaDavaoca,
        maticniBroj: u.maticniBroj,
        bpg: u.bpg,
        naziv: u.upis?.naziv ?? u.naziv,
        logoUrl: u.upis ? u.upis.logoUrl : u.logoUrl,
        vrednostRsd: Number(u.vrednostRsd),
        potpisanoAt: u.potpisanoAt,
      })),
  );
}
