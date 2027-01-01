/**
 * Servis za izvršenje verifikacije (Pravilnik o dokazu stvarnosti, set 4.8.3,
 * čl. 2, 4–7, 15–17, 19, 21, 28).
 *
 * Verifikacija je POTVRDA ili UVOĐENJE U KOLO (čl. 4 st. 1):
 *  - član Kola, čuvar ili osnivač koji osobu lično zna je POTVRĐUJE → član Kola;
 *  - član Kola posle razgovora telefonom sa korisnikom sa spiska za poziv ga UVODI
 *    (`poPozivu`) → gost Kola;
 *  - gost Kola UVEK samo uvodi (čl. 4 st. 2) → gost Kola.
 *
 * Potvrda gosta Kola (čl. 5) NIJE nova verifikacija: ne nastaje
 * nova `VerifikacionaVeza`, ne upisuje se POEN, nego se uz uvođenje beleži
 * `PotvrdaClana` sa načinom potvrde: lično (čl. 5 st. 1 t. 1), čuvar Kola posle razgovora
 * telefonom (čl. 16) ili sa spiska povezanih (čl. 17).
 *
 * 🔴 Automatska potvrda lanca je UKINUTA (set 4.8.3): potvrda nikad ne nastupa
 * automatski. Ko postane član Kola dobija spisak povezanih — jedan nivo naniže (koje je
 * uveo dok je bio bez potvrde) i jedan naviše (ko je njega uveo) — i sa njega lično
 * potvrđuje one koje zna (`potvrdiSaSpiskaPovezanih`). Potvrda uvodioca je izuzetak
 * od čl. 28 i uvek je u nadzoru. Stari zapisi `izvor: LANAC` ostaju.
 *
 * 🔴 Keš statusa (`verified`, `indeksStvarnosti`, `potvrdjenAt`, `tipKorisnika`)
 * ovde se NE piše ručno — samo `preracunajStatusNaloga()` (status.ts).
 *
 * Pattern (CLAUDE.md pravilo 8):
 *   - DB promene unutar prisma.$transaction (atomarno), uz preračun statusa;
 *   - upis POEN-a i posledice promene statusa sekvencijalno VAN transakcije.
 */
import crypto from "node:crypto";
import { probajEvidentiratiDomacuHranu } from "@/lib/protokol/domaca-hrana";
import { prisma } from "@/lib/prisma";
import {
  TOKEN_VAZI_SEKUNDI,
  podlezeNadzoru,
  podlezeNadzoruPotvrda,
  proveriLanacBezKruga,
  type IzvorPotvrdeClana,
  type NacinPotvrdeClana,
  type VrstaVerifikacije,
} from "@/lib/protokol/dokaz-stvarnosti";
import { dnevniTempo, pocetakProzora, MAKS_POTVRDA } from "@/lib/potvrde-dnevno-pravila";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { logAdminAkcija } from "@/lib/audit";
import { obavesti } from "@/lib/notifikacije";
import { Prisma } from "@/generated/prisma/client";
import { probajUpisatiPotvrdu, javiZabelezeno } from "@/lib/protokol/potvrda-poen";
import {
  jeOtvorioPoziv,
  ukloniSaSpiskaPoVerifikaciji,
  uslovRazgovoraRadiPotvrde,
  porukaUslovaRazgovora,
  zahtevZaUvodjenje,
  ZahtevGreska,
} from "@/lib/protokol/zahtev-razgovor";
import { spisakPovezanih, type Povezan } from "@/lib/potvrda-clana-pravila";
import { MIN_POEN_RAZMENE, USLOV_RAZMENE } from "@/lib/razmena-brojac-pravila";
import {
  jeCuvar,
  jePotvrdjen,
  jeVerifikovan,
  posledicePromeneStatusa,
  preracunajStatusNaloga,
  sme,
  statusUcesnika,
  type StatusUcesnika,
} from "@/lib/protokol/status";
import { jeSuperadmin } from "@/lib/dozvole";

type Tx = Prisma.TransactionClient;

export class VerifikacijaGreska extends Error {
  constructor(
    message: string,
    public statusCode: number = 400,
    /** Šesta potvrda u 24 časa — potvrđivanje je zaustavljeno (dokaz stvarnosti čl. 21). */
    public zaustavljeno: boolean = false
  ) {
    super(message);
    this.name = "VerifikacijaGreska";
  }
}

/** Najveća dužina slobodne oznake (nadimka) koju verifikator daje verifikovanome. */
export const MAX_OZNAKA_DUZINA = 80;

/**
 * Normalizuje oznaku verifikatora: trimuje, sažima razmake i seče na MAX_OZNAKA_DUZINA.
 * Prazna/whitespace oznaka → null (briše postojeću).
 */
export function normalizujOznaku(oznaka: unknown): string | null {
  if (typeof oznaka !== "string") return null;
  const ocisceno = oznaka.replace(/\s+/g, " ").trim();
  if (ocisceno.length === 0) return null;
  return ocisceno.slice(0, MAX_OZNAKA_DUZINA);
}

/**
 * Generiše jednokratan token za verifikaciju za datog korisnika.
 * Token važi 24 sata. Vraća { token, brojCifara, expiresAt }.
 */
export async function generisiTokenZaVerifikaciju(korisnikId: string) {
  const korisnik = await prisma.user.findUnique({ where: { id: korisnikId } });
  if (!korisnik) {
    throw new VerifikacijaGreska("Korisnik ne postoji", 404);
  }
  // Kod generiše onaj ko verifikaciju prima (tabela dozvola 1.5, red 13): korisnik
  // (od bilo kog verifikovanog) i gost Kola (da ga potvrdi član Kola). Član
  // Kola i osnivač ne primaju ništa (čl. 2 st. 2, čl. 29 st. 4).
  if (!sme("PRIMA_VERIFIKACIJU", statusUcesnika(korisnik))) {
    throw new VerifikacijaGreska("Ovaj član je već potvrđen. Stvarnost se potvrđuje jednom.", 409);
  }

  // Generiše unique token i 6-cifren broj
  // Retry pri kolizijama (vrlo retke — 32 bajta hex ima 2^256 prostor)
  for (let pokusaj = 0; pokusaj < 5; pokusaj++) {
    const token = crypto.randomBytes(32).toString("hex");
    // `crypto.randomInt`, ne `Math.random`: kod je tajna kojom se ulazi u lanac.
    const brojCifara = String(crypto.randomInt(100000, 1000000));
    try {
      const expiresAt = new Date(Date.now() + TOKEN_VAZI_SEKUNDI * 1000);
      const zapis = await prisma.verifikacijaToken.create({
        data: {
          token,
          brojCifara,
          korisnikId,
          expiresAt,
        },
      });
      return {
        token: zapis.token,
        brojCifara: zapis.brojCifara,
        expiresAt: zapis.expiresAt,
      };
    } catch (e) {
      // Unique violation — pokušaj ponovo
      if (pokusaj === 4) throw e;
    }
  }
  throw new VerifikacijaGreska("Kod nije napravljen. Pokušaj ponovo.", 500);
}

/** Kako je član Kola upoznao osobu sa spiska za poziv (otvoreno pitanje 1). */
export type NacinVerifikacije = "LICNO" | "TELEFONOM";

/** Ishod: verifikacija (potvrda ili uvođenje) ili potvrda gosta Kola. */
export type VrstaIshoda = "POTVRDA" | "UVODJENJE" | "POTVRDA_CLANA";

export type IzvrsiVerifikacijuInput = {
  verifikatorId: string;
  tokenIliBroj: string; // 64-char hex ili 6-cifren broj
  potvrdaPoznavanja: boolean;
  oznaka?: string; // opciona slobodna oznaka (nadimak) za verifikovanog — samo verifikator/UO
  /**
   * Kad je meta na spisku za poziv, a verifikator nije otvarao njen poziv: „Znam ga
   * lično" (potvrda) ili „Upoznali smo se telefonom" (uvođenje u Kolo). Ako je
   * verifikator otvorio poziv te osobe, verifikacija je uvek uvođenje (čl. 12 st. 2).
   */
  nacin?: NacinVerifikacije;
  /** Kad se zna koga verifikator potvrđuje: kod koji pripada nekom drugom je nepostojeći kod. */
  korisnikId?: string;
};

export type IzvrsiVerifikacijuRezultat = {
  vrsta: VrstaIshoda;
  /** Verifikaciona veza (kod potvrde gosta Kola — uvođenje uz koje se beleži). */
  verifikacijaId: string;
  /** Samo kod potvrde gosta Kola. */
  potvrdaClanaId: string | null;
  verifikovaniId: string;
  verifikovaniPseudonim: string;
  verifikatorPseudonim: string;
  /** Interni zapis (≥ 10 = verifikovan). Ne prikazuje se kao procenat. */
  verifikovaniNoviIndeks: number;
  /** Status verifikovanog posle radnje. */
  status: StatusUcesnika;
  /**
   * Koliko ljudi ima na spisku povezanih onaj ko je ovom radnjom postao član Kola
   * (čl. 17). 0 kad nije postao član Kola ili kad je spisak prazan.
   */
  povezani: number;
  /**
   * Koja je ovo verifikacija u danu, ako ide uz upozorenje (3. ili 4. — dokaz
   * stvarnosti čl. 21). `null` kad upozorenja nema.
   */
  upozorenjeDnevno: number | null;
};

type Promena = { userId: string; pre: StatusUcesnika; posle: StatusUcesnika };

/** Rezultat Faze 1 (unutar transakcije). */
type FazaJedan = {
  vrsta: VrstaIshoda;
  verifikacijaId: string;
  potvrdaClanaId: string | null;
  verifikatorId: string;
  verifikatorPseudonim: string;
  verifikovaniId: string;
  verifikovaniPseudonim: string;
  verifikovaniNoviIndeks: number;
  upozorenjeDnevno: number | null;
  /** Promena statusa mete. */
  promena: Promena;
};

const IZBOR_UCESNIKA = {
  id: true,
  pseudonim: true,
  jeOsnivac: true,
  verified: true,
  indeksStvarnosti: true,
  potvrdjenAt: true,
  tipKorisnika: true,
} as const;

/**
 * Vremena verifikacija koje je verifikator obavio u poslednja 24 časa, za dnevni tempo
 * (čl. 21 st. 1): verifikacije (potvrde i uvođenja) i potvrde gosta Kola koje je on dao —
 * lično, telefonom i sa spiska povezanih (sve su `izvor: CLAN_KOLA`). Odluka Fondacije i
 * stari zapisi automatske potvrde lanca se ne broje. Ekran `/verifikacija`
 * koristi isti spisak, da upozorenje stoji PRE unosa koda.
 */
export async function vremenaPotvrdaUProzoru(
  verifikatorId: string,
  db: Tx | typeof prisma = prisma,
): Promise<Date[]> {
  const od = pocetakProzora();
  const [veze, potvrde] = await Promise.all([
    db.verifikacionaVeza.findMany({
      where: { verifikatorId, vremenskiZig: { gt: od } },
      select: { vremenskiZig: true },
    }),
    db.potvrdaClana.findMany({
      where: { potvrdioId: verifikatorId, izvor: "CLAN_KOLA", ponistenaAt: null, createdAt: { gt: od } },
      select: { createdAt: true },
    }),
  ]);
  return [...veze.map((v) => v.vremenskiZig), ...potvrde.map((p) => p.createdAt)];
}

/** Dnevni tempo (čl. 21): baca na šestoj, vraća redni broj uz 3, 4. i 5. */
async function proveriTempo(tx: Tx, verifikatorId: string): Promise<number | null> {
  const tempo = dnevniTempo((await vremenaPotvrdaUProzoru(verifikatorId, tx)).length);
  if (!tempo.sme) {
    throw new VerifikacijaGreska(
      // Tekst bez promenljivih: srpska rečenica je ključ prevoda (`kljucGreske`), pa
      // trenutak od kog je moguća sledeća potvrda pokazuje ekran, ne poruka.
      "Najviše pet potvrda može da se upiše u 24 časa. Sledeća je moguća kad istekne 24 časa od ranije potvrde. Fondacija je obaveštena, a sve ostalo na platformi radi kao i do sada.",
      429,
      true
    );
  }
  return tempo.upozorenje ? tempo.sledeca : null;
}

/** Lanac bez kruga (čl. 28) — važi i za potvrdu gosta Kola (čl. 5 st. 4). */
async function proveriKrug(tx: Tx, verifikatorId: string, metaId: string): Promise<void> {
  const zapisi = await tx.verifikacionaVeza.findMany({
    select: { verifikatorId: true, verifikovaniId: true },
  });
  const lanac = proveriLanacBezKruga(verifikatorId, metaId, zapisi);
  if (!lanac.dozvoljeno) {
    throw new VerifikacijaGreska(lanac.razlog, 403);
  }
}

/**
 * Potvrda gosta Kola (čl. 5, 16, 17). NIJE nova verifikacija: nema
 * `verifikacionaVeza.create`, nema POEN-a; beleži se `PotvrdaClana` uz uvođenje kojim
 * je član verifikovan, sa načinom potvrde, i preračunava se status. Potvrđeni silazi
 * sa spiska za poziv (dokaz stvarnosti čl. 12 st. 3). 🔴 Ništa se ne potvrđuje automatski.
 */
async function potvrdiClana(
  tx: Tx,
  ulaz: {
    potvrdjeniId: string;
    izvor: Extract<IzvorPotvrdeClana, "CLAN_KOLA" | "FONDACIJA">;
    potvrdioId: string;
    davalacStatus: StatusUcesnika | null;
    obrazlozenje?: string | null;
    /** Samo uz CLAN_KOLA. */
    nacin?: NacinPotvrdeClana;
    /** Potvrda uvodioca sa spiska povezanih (čl. 17 st. 3). */
    premaUvodiocu?: boolean;
  },
): Promise<{ potvrdaId: string; verifikacijaId: string; promena: Promena }> {
  const uvodjenje = await tx.verifikacionaVeza.findFirst({
    where: {
      verifikovaniId: ulaz.potvrdjeniId,
      vrsta: "UVODJENJE",
      potvrdeClana: { none: { aktivnaKljuc: { not: null } } },
    },
    orderBy: { vremenskiZig: "asc" },
    select: { id: true },
  });
  if (!uvodjenje) {
    throw new VerifikacijaGreska("Ovaj član je već potvrđen. Stvarnost se potvrđuje jednom.", 409);
  }
  const nacin = ulaz.izvor === "CLAN_KOLA" ? ulaz.nacin ?? "LICNO" : null;
  const premaUvodiocu = ulaz.izvor === "CLAN_KOLA" && ulaz.premaUvodiocu === true;
  const potvrda = await tx.potvrdaClana.create({
    data: {
      verifikacijaId: uvodjenje.id,
      potvrdjeniId: ulaz.potvrdjeniId,
      izvor: ulaz.izvor,
      potvrdioId: ulaz.potvrdioId,
      obrazlozenje: ulaz.obrazlozenje ?? null,
      nacin,
      premaUvodiocu,
      podlezeNadzoru: podlezeNadzoruPotvrda(ulaz.davalacStatus, ulaz.izvor, { nacin, premaUvodiocu }),
      aktivnaKljuc: uvodjenje.id,
    },
    select: { id: true },
  });
  // Zahtev radi potvrde (čl. 16 st. 2) više nema svrhu — briše se sa brojem.
  await ukloniSaSpiskaPoVerifikaciji(ulaz.potvrdjeniId, tx);
  const promena = await preracunajStatusNaloga(tx, ulaz.potvrdjeniId);
  return {
    potvrdaId: potvrda.id,
    verifikacijaId: uvodjenje.id,
    promena: { userId: ulaz.potvrdjeniId, ...promena },
  };
}

/**
 * Spisak povezanih (dokaz stvarnosti čl. 17 st. 1): za člana Kola, odnosno osnivača,
 * oni koje je uveo dok je bio gost Kola (naniže) i onaj ko je njega uveo
 * (naviše) — samo dok su još gosti Kola. Prazan za svakog ko nije potvrđen.
 * Sastavlja se iz grafa verifikacija; ništa se ne prikuplja.
 */
export async function spisakPovezanihZa(
  userId: string,
  db: Tx | typeof prisma = prisma,
): Promise<(Povezan & { pseudonim: string })[]> {
  const ja = await db.user.findUnique({ where: { id: userId }, select: IZBOR_UCESNIKA });
  if (!ja || !jePotvrdjen(statusUcesnika(ja))) return [];
  const [uveo, uvodilac] = await Promise.all([
    db.verifikacionaVeza.findMany({
      where: { verifikatorId: userId, vrsta: "UVODJENJE", verifikatorBezPotvrde: true },
      orderBy: { vremenskiZig: "asc" },
      select: { verifikovaniId: true },
    }),
    db.verifikacionaVeza.findFirst({
      where: { verifikovaniId: userId, vrsta: "UVODJENJE" },
      orderBy: { vremenskiZig: "asc" },
      select: { verifikatorId: true },
    }),
  ]);
  const ids = [...uveo.map((v) => v.verifikovaniId), ...(uvodilac ? [uvodilac.verifikatorId] : [])];
  if (ids.length === 0) return [];
  const ljudi = await db.user.findMany({
    where: { id: { in: ids }, status: "ACTIVE", deaktiviranAt: null },
    select: IZBOR_UCESNIKA,
  });
  const poId = new Map(ljudi.map((l) => [l.id, l]));
  const lista = spisakPovezanih({
    uveo: uveo.map((v) => v.verifikovaniId),
    uvodilac: uvodilac?.verifikatorId ?? null,
    bezPotvrde: (id) => {
      const l = poId.get(id);
      return !!l && statusUcesnika(l) === "CLAN_BEZ_POTVRDE";
    },
  });
  return lista.map((p) => ({ ...p, pseudonim: poId.get(p.userId)!.pseudonim }));
}

/**
 * Jezgro verifikacije unutar otvorene transakcije: učita oba učesnika, sprovede SVE
 * provere (statusi, čl. 3, 4, 6; jedna verifikacija, čl. 2; lanac bez kruga, čl. 28;
 * osnivač nije meta, čl. 29; dnevni tempo, čl. 21) i grana po statusu mete:
 *
 *  1. meta je ČLAN BEZ POTVRDE → potvrda gosta Kola (samo potvrđen davalac);
 *  2. meta je KORISNIK → verifikacija; vrsta po statusu verifikatora i spisku za poziv;
 *  3. meta je potvrđena ili osnivač → 409/403.
 *
 * Ne dira token — to je stvar pozivaoca.
 */
async function izvrsiJezgroVerifikacije(
  tx: Tx,
  verifikatorId: string,
  verifikovaniId: string,
  oznaka: string | null,
  opcije: { nacin?: NacinVerifikacije } = {},
): Promise<FazaJedan> {
  if (verifikovaniId === verifikatorId) {
    throw new VerifikacijaGreska("Ne možeš da potvrdiš samog sebe.", 400);
  }

  const verifikator = await tx.user.findUnique({ where: { id: verifikatorId }, select: IZBOR_UCESNIKA });
  if (!verifikator) {
    throw new VerifikacijaGreska("Član koji potvrđuje ne postoji.", 404);
  }
  const verifikovani = await tx.user.findUnique({ where: { id: verifikovaniId }, select: IZBOR_UCESNIKA });
  if (!verifikovani) {
    throw new VerifikacijaGreska("Član koga potvrđuješ ne postoji.", 404);
  }

  const statusVerifikatora = statusUcesnika(verifikator);
  const statusMete = statusUcesnika(verifikovani);

  // Korisnik ne verifikuje nikoga (čl. 15 st. 1: verifikator je član Kola, osnivač
  // ili gost Kola). 🔴 Imunitet NOSILAC_ZRNA je ukinut — status se čita iz
  // grafa, ne iz `tipKorisnika`.
  if (!jeVerifikovan(statusVerifikatora)) {
    throw new VerifikacijaGreska(
      "Ne možeš da potvrđuješ druge: tebe još niko nije potvrdio.",
      403
    );
  }

  // Osnivač ne može biti verifikovan u lancu potvrda (čl. 29 st. 4).
  if (verifikovani.jeOsnivac) {
    throw new VerifikacijaGreska("Početni član se ne potvrđuje u lancu potvrda.", 403);
  }
  // Jedna potvrda (čl. 2 st. 2): potvrđen član ne prima ništa više.
  if (jePotvrdjen(statusMete)) {
    throw new VerifikacijaGreska("Ovaj član je već potvrđen. Stvarnost se potvrđuje jednom.", 409);
  }

  // ── 1. Potvrda gosta Kola (čl. 5) ────────────────────────────
  if (statusMete === "CLAN_BEZ_POTVRDE") {
    if (!jePotvrdjen(statusVerifikatora)) {
      throw new VerifikacijaGreska(
        "Gosta Kola potvrđuje samo član Kola koji ga lično zna.",
        403
      );
    }
    // Potvrda posle razgovora telefonom (čl. 16): kad je verifikator otvorio njegov
    // zahtev radi potvrde, ili sam kaže da su se upoznali telefonom. Daje je samo
    // čuvar Kola, pod uslovima iz čl. 16 st. 1, i uvek ide u nadzor.
    const zahtev = await tx.zahtevZaRazgovor.findUnique({
      where: { userId: verifikovani.id },
      select: { osnov: true },
    });
    const otvorio = zahtev?.osnov === "POTVRDA" && (await jeOtvorioPoziv(verifikatorId, verifikovani.id, tx));
    const telefonom = otvorio || opcije.nacin === "TELEFONOM";
    if (telefonom) {
      if (!jeCuvar(statusVerifikatora)) {
        throw new VerifikacijaGreska(
          "Posle razgovora telefonom gosta Kola potvrđuje samo čuvar Kola.",
          403
        );
      }
      const uslov = await uslovRazgovoraRadiPotvrde(verifikovani.id, tx);
      if (!uslov.ok) throw new VerifikacijaGreska(porukaUslovaRazgovora(uslov), 403);
    }
    const upozorenjeDnevno = await proveriTempo(tx, verifikatorId);
    await proveriKrug(tx, verifikatorId, verifikovani.id);
    const p = await potvrdiClana(tx, {
      potvrdjeniId: verifikovani.id,
      izvor: "CLAN_KOLA",
      potvrdioId: verifikatorId,
      davalacStatus: statusVerifikatora,
      nacin: telefonom ? "TELEFONOM" : "LICNO",
    });
    return {
      vrsta: "POTVRDA_CLANA",
      verifikacijaId: p.verifikacijaId,
      potvrdaClanaId: p.potvrdaId,
      verifikatorId,
      verifikatorPseudonim: verifikator.pseudonim,
      verifikovaniId: verifikovani.id,
      verifikovaniPseudonim: verifikovani.pseudonim,
      verifikovaniNoviIndeks: verifikovani.indeksStvarnosti,
      upozorenjeDnevno,
      promena: p.promena,
    };
  }

  // ── 2. Meta je korisnik: verifikacija (potvrda ili uvođenje) ──────────────────
  // Jedna verifikacija (čl. 2): ko ima važeću verifikaciju, ne prima drugu. Broje se
  // veze koje stoje — poništena verifikacija je obrisana (čl. 37).
  const vecPrimljenihVerifikacija = await tx.verifikacionaVeza.count({
    where: { verifikovaniId: verifikovani.id },
  });
  if (vecPrimljenihVerifikacija > 0) {
    throw new VerifikacijaGreska(
      "Ovaj član je već potvrđen. Stvarnost se potvrđuje jednom.",
      409
    );
  }

  // Dnevni tempo (čl. 21) — važi i za osnivače, čuvare i goste Kola.
  const upozorenjeDnevno = await proveriTempo(tx, verifikatorId);
  await proveriKrug(tx, verifikatorId, verifikovani.id);

  // Vrsta verifikacije (čl. 4 st. 1–2; otvoreno pitanje 1).
  const verifikatorBezPotvrde = statusVerifikatora === "CLAN_BEZ_POTVRDE";
  let vrsta: VrstaVerifikacije;
  let poPozivu = false;
  if (verifikatorBezPotvrde) {
    // Gost Kola uvek samo uvodi (čl. 4 st. 2).
    vrsta = "UVODJENJE";
  } else {
    const naSpisku = await tx.zahtevZaRazgovor.findUnique({
      where: { userId: verifikovani.id },
      select: { id: true },
    });
    const otvorio = await jeOtvorioPoziv(verifikatorId, verifikovani.id, tx);
    if (otvorio || (naSpisku && opcije.nacin === "TELEFONOM")) {
      // Uvođenje u Kolo posle razgovora telefonom sa korisnikom sa spiska (čl. 12 st. 2).
      vrsta = "UVODJENJE";
      poPozivu = true;
    } else {
      vrsta = "POTVRDA";
    }
  }

  // Izračunaj redniBroj — najveći postojeći + 1, NE broj veza + 1. Veze se brišu
  // (lažna verifikacija, prestanak statusa), pa broj ume da bude
  // manji od najvećeg rednog broja: tada bi `count + 1` udario u
  // @@unique([verifikatorId, redniBroj]) i potvrda bi pala sa „već postoji".
  const poslednja = await tx.verifikacionaVeza.aggregate({
    where: { verifikatorId },
    _max: { redniBroj: true },
  });
  const redniBroj = (poslednja._max.redniBroj ?? 0) + 1;
  const treboNadzor = podlezeNadzoru({ verifikatorStatus: statusVerifikatora, vrsta, poPozivu });

  // Spisak za poziv: korisnik silazi sa spiska pri SVAKOJ verifikaciji (dokaz stvarnosti čl.
  // 12 st. 3), ne i pri potvrdi gosta Kola.
  await ukloniSaSpiskaPoVerifikaciji(verifikovani.id, tx);

  const veza = await tx.verifikacionaVeza.create({
    data: {
      verifikatorId,
      verifikovaniId: verifikovani.id,
      redniBroj,
      podlezeNadzoru: treboNadzor,
      oznakaVerifikatora: oznaka,
      vrsta,
      poPozivu,
      verifikatorBezPotvrde,
    },
  });

  // Status verifikovanog se izvodi iz grafa (jedan pisac keša, status.ts).
  const promena = await preracunajStatusNaloga(tx, verifikovani.id);
  const posle = await tx.user.findUnique({
    where: { id: verifikovani.id },
    select: { indeksStvarnosti: true },
  });

  // Osiguraj wallet za obe strane (POEN po verifikaciji, čl. 19).
  for (const userId of [verifikovani.id, verifikator.id]) {
    const w = await tx.wallet.findUnique({ where: { userId }, select: { id: true } });
    if (!w) await tx.wallet.create({ data: { userId, type: "USER", balance: 0 } });
  }

  return {
    vrsta,
    verifikacijaId: veza.id,
    potvrdaClanaId: null,
    verifikatorId: verifikator.id,
    verifikatorPseudonim: verifikator.pseudonim,
    verifikovaniId: verifikovani.id,
    verifikovaniPseudonim: verifikovani.pseudonim,
    verifikovaniNoviIndeks: posle?.indeksStvarnosti ?? 0,
    upozorenjeDnevno,
    promena: { userId: verifikovani.id, ...promena },
  };
}

/** Mapira Prisma greške iz Faze 1 (serijalizacija/dupli par) u čiste poruke. */
function mapTransakcijaGreska(e: unknown): never {
  if (e instanceof VerifikacijaGreska) throw e;
  const code = e && typeof e === "object" && "code" in e ? (e as { code?: string }).code : undefined;
  if (code === "P2002") {
    throw new VerifikacijaGreska("Ova potvrda već postoji.", 409);
  }
  if (code === "P2034") {
    throw new VerifikacijaGreska("Potvrda je u toku, pokušaj ponovo.", 409);
  }
  throw e;
}

/**
 * Ko je ovom radnjom postao član Kola dobija spisak povezanih (čl. 17 st. 1). Kad
 * spisak nije prazan, javlja mu se gde je. Ne baca. Vraća broj ljudi na spisku.
 */
async function javiSpisakPovezanih(promena: Promena): Promise<number> {
  if (!jePotvrdjen(promena.posle) || jePotvrdjen(promena.pre)) return 0;
  try {
    const lista = await spisakPovezanihZa(promena.userId);
    if (lista.length > 0) {
      await obavesti(promena.userId, {
        tip: "SPISAK_POVEZANIH",
        kljuc: "notifikacije.spisak_povezanih",
        parametri: { broj: lista.length },
        naslov: "Spisak povezanih",
        tekst:
          `Sada si član Kola. Na stranici Potvrde imaš spisak povezanih (${lista.length}): one koje si uveo u Kolo i onoga ko je tebe uveo, ako još nisu potvrđeni. Potvrdi samo one koje lično znaš.`,
        link: "/verifikacija#povezani",
        email: false,
      });
    }
    return lista.length;
  } catch (e) {
    console.error("[verifikacija] spisak povezanih nije javljen", promena.userId, e);
    return 0;
  }
}

/**
 * Faza 2: sve što ide POSLE upisa i VAN transakcije iz Faze 1 — upis POEN-a po
 * verifikaciji (čl. 19; i uvođenje nosi POEN, čl. 4 st. 3), doprinos za domaću hranu i
 * posledice promene statusa (ZRNO).
 *
 * 🔴 Potvrda gosta Kola ne nosi POEN (čl. 5 st. 3, 16 st. 3, 17 st. 2):
 * za `POTVRDA_CLANA` se `probajUpisatiPotvrdu` NE zove.
 */
async function dovrsiVerifikaciju(fazaJedan: FazaJedan): Promise<IzvrsiVerifikacijuRezultat> {
  const { verifikacijaId, verifikovaniId } = fazaJedan;

  if (fazaJedan.vrsta !== "POTVRDA_CLANA") {
    // 🔴 POEN PO VERIFIKACIJI NE NASTAJE SAMIM ČINOM (dokaz stvarnosti čl. 19): upisuje se
    // kad verifikovani ostvari prvi potvrđen doprinos. Sam čin verifikacije se ne
    // vezuje za uslov. Ne baca: verifikacija je u bazi.
    const upis = await probajUpisatiPotvrdu(verifikacijaId);
    if (!upis.upisano) {
      await javiZabelezeno(verifikacijaId);
    }
    // Doprinos za domaću hranu (Pravilnik čl. 39) čeka i verifikaciju. Ne baca.
    await probajEvidentiratiDomacuHranu(verifikovaniId);
  }

  // Posledice promene statusa (ZRNO). Obaveštenje mete šalje
  // pozivalac (ruta), pa se ovde isključuje — inače bi stigla dva.
  try {
    await posledicePromeneStatusa(verifikovaniId, fazaJedan.promena.pre, fazaJedan.promena.posle, {
      obavestiUcesnika: false,
    });
  } catch (e) {
    console.error("[verifikacija] posledice promene statusa nisu izvršene", verifikovaniId, e);
  }
  const povezani = await javiSpisakPovezanih(fazaJedan.promena);

  return {
    vrsta: fazaJedan.vrsta,
    verifikacijaId,
    potvrdaClanaId: fazaJedan.potvrdaClanaId,
    verifikovaniId,
    verifikovaniPseudonim: fazaJedan.verifikovaniPseudonim,
    verifikatorPseudonim: fazaJedan.verifikatorPseudonim,
    verifikovaniNoviIndeks: fazaJedan.verifikovaniNoviIndeks,
    status: fazaJedan.promena.posle,
    povezani,
    upozorenjeDnevno: fazaJedan.upozorenjeDnevno,
  };
}

/**
 * Šesta potvrda u 24 časa je odbijena (čl. 21 st. 3): Fondacija se obaveštava. Jednom
 * u 24 časa po članu — ponovljeni pokušaji ne šalju novo obaveštenje.
 * Ne baca: obaveštenje ne sme da pokvari odgovor korisniku.
 */
async function javiZaustavljanje(verifikatorId: string): Promise<void> {
  try {
    const vec = await prisma.auditLog.findFirst({
      where: {
        akcija: "POTVRDJIVANJE_ZAUSTAVLJENO",
        targetId: verifikatorId,
        createdAt: { gt: pocetakProzora() },
      },
      select: { id: true },
    });
    if (vec) return;
    const u = await prisma.user.findUnique({ where: { id: verifikatorId }, select: { pseudonim: true } });
    await logAdminAkcija(verifikatorId, "POTVRDJIVANJE_ZAUSTAVLJENO", verifikatorId, `pokušaj ${MAKS_POTVRDA + 1}. potvrde u 24 časa`);
    await posaljiAdminAlert(
      "Potvrđivanje zaustavljeno: dostignuta granica u 24 časa",
      `Član „${u?.pseudonim ?? verifikatorId}" je pokušao ${MAKS_POTVRDA + 1}. potvrdu u 24 časa (dokaz stvarnosti čl. 21). Potvrđivanje mu stoji dok ne istekne 24 časa od ranije potvrde; ostalo radi. Proceniti da li treba pokrenuti postupak iz Glave IX ili suspenziju po Uslovima.`,
      { mejl: "odmah" }
    );
  } catch (e) {
    console.error("[verifikacija] obaveštenje o zaustavljanju nije poslato", e);
  }
}

/**
 * Izvršava verifikaciju preko TOKENA (QR / 6-cifren broj) — verifikacija uživo.
 * Token-match + provere (jezgro) + DB upis + POEN emisija.
 *
 * Isti ulaz služi za potvrdu, uvođenje u Kolo i potvrdu gosta Kola — vrstu
 * određuje jezgro po statusu obe strane (vidi `izvrsiJezgroVerifikacije`).
 */
export async function izvrsiVerifikaciju(
  input: IzvrsiVerifikacijuInput
): Promise<IzvrsiVerifikacijuRezultat> {
  const { verifikatorId, tokenIliBroj, potvrdaPoznavanja } = input;
  const oznaka = normalizujOznaku(input.oznaka);

  if (!potvrdaPoznavanja) {
    throw new VerifikacijaGreska(
      "Moraš potvrditi da osobu lično poznaješ i da preuzimaš odgovornost za potvrdu.",
      400
    );
  }
  if (!tokenIliBroj || tokenIliBroj.trim().length === 0) {
    throw new VerifikacijaGreska("Kod je obavezan.", 400);
  }

  // Faza 1: DB promene u jednoj transakciji
  // Skini sve whitespace karaktere (razmaci, tab, novi red) — QR ekran prikazuje "384 729"
  const trimmed = tokenIliBroj.replace(/\s+/g, "");

  // K6: SERIALIZABLE izolacija + jedinstven par (verifikatorId, verifikovaniId).
  // Time se sprečava da dve istovremene verifikacije (npr. recipročno A→B i B→A, ili
  // dupli A→B) obe prođu anti-cirkularnu proveru protiv grafa koji još ne sadrži onu
  // drugu vezu. Konflikt serijalizacije (P2034) ili dupli par (P2002) → čista poruka.
  let fazaJedan: FazaJedan;
  try {
    fazaJedan = await prisma.$transaction(async (tx) => {
      // Pronađi token: bilo po 64-char hex ili 6-cifrenom broju
      const token = await tx.verifikacijaToken.findFirst({
        where: {
          OR: [{ token: trimmed }, { brojCifara: trimmed }],
          ...(input.korisnikId ? { korisnikId: input.korisnikId } : {}),
        },
      });
      if (!token) {
        if (process.env.NODE_ENV !== "production") {
          // Dev-only dijagnostika
          const aktivniTokeni = await tx.verifikacijaToken.findMany({
            where: { used: false, expiresAt: { gt: new Date() } },
            select: { brojCifara: true, expiresAt: true, korisnikId: true },
            take: 5,
          });
          console.warn(
            "[verifikacija] Token NIJE pronađen. Unos:",
            JSON.stringify(trimmed),
            "dužina:",
            trimmed.length,
            "Aktivni tokeni u bazi:",
            aktivniTokeni.map((t) => ({
              brojCifara: t.brojCifara,
              istice: t.expiresAt.toISOString(),
            }))
          );
        }
        throw new VerifikacijaGreska(
          `Nevažeći kod (uneseno: "${trimmed}"). Proveri da li si tačno preneo cifre.`,
          404
        );
      }
      if (token.used) {
        throw new VerifikacijaGreska("Kod je već iskorišćen.", 409);
      }
      if (token.expiresAt.getTime() < Date.now()) {
        throw new VerifikacijaGreska(
          "Kod je istekao. Neka osoba generiše novi.",
          410
        );
      }

      const fj = await izvrsiJezgroVerifikacije(tx, verifikatorId, token.korisnikId, oznaka, {
        nacin: input.nacin,
      });

      // Obeleži token kao iskorišćen
      await tx.verifikacijaToken.update({
        where: { id: token.id },
        data: { used: true, usedAt: new Date() },
      });

      return fj;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (e) {
    if (e instanceof VerifikacijaGreska && e.zaustavljeno) {
      await javiZaustavljanje(verifikatorId);
    }
    mapTransakcijaGreska(e);
  }

  return dovrsiVerifikaciju(fazaJedan);
}

/**
 * Obaveštenje verifikovanome posle verifikacije ili potvrde gosta Kola (čl. 5 st. 5):
 * tekst zavisi od ishoda. Isto za kod i za pozivnicu. Ne baca i ne blokira odgovor.
 */
export function obavestiVerifikovanog(rez: IzvrsiVerifikacijuRezultat): void {
  const parametri = { verifikator: rez.verifikatorPseudonim };
  const obavestenje =
    rez.vrsta === "POTVRDA"
      ? {
          kljuc: "notifikacije.potvrda_clan_kola",
          naslov: "Postao si član Kola",
          tekst:
            `„${rez.verifikatorPseudonim}" te je potvrdio, pa si sada član Kola. ` +
            `Možeš da potvrđuješ ljude koje lično znaš. Pripadnost Kolu nije članstvo u Fondaciji. ` +
            `Ako ne poznaješ ovu osobu, prijavi to na stranici Potvrde.`,
        }
      : rez.vrsta === "UVODJENJE"
        ? {
            kljuc: "notifikacije.uvodjenje_u_kolo",
            naslov: "Uveden si u Kolo",
            tekst:
              `„${rez.verifikatorPseudonim}" te je uveo u Kolo, pa si sada gost Kola. ` +
              `Kao gost Kola ne možeš da potvrđuješ druge ni da glasaš. Ništa se ne plaća. ` +
              `Onaj ko te uvede u Kolo ne dobija ništa dok ti sam ne doprineseš. ` +
              `Pripadnost Kolu nije članstvo u Fondaciji. ` +
              `Član Kola koji te lično zna može da te potvrdi. Pokaži mu svoj kod. ` +
              `Ako ne poznaješ ovu osobu, prijavi to na stranici Potvrde.`,
          }
        : {
            kljuc: "notifikacije.potvrda_clana_bez_potvrde",
            naslov: "Postao si član Kola",
            tekst:
              `„${rez.verifikatorPseudonim}" te je potvrdio, pa si od gosta Kola postao član Kola. ` +
              `Na stranici Potvrde imaš spisak povezanih: potvrdi sa njega samo one koje lično znaš. ` +
              `Pripadnost Kolu nije članstvo u Fondaciji. Ako ne poznaješ ovu osobu, prijavi to na stranici Potvrde.`,
          };
  void obavesti(rez.verifikovaniId, {
    tip: "VERIFIKOVAN",
    kljuc: obavestenje.kljuc,
    parametri,
    naslov: obavestenje.naslov,
    tekst: obavestenje.tekst,
    link: "/verifikacija",
    emailDugme: "Otvori Potvrde",
  }).catch(() => {});
}

/**
 * Uvođenje u Kolo posle razgovora telefonom, bez koda (dokaz stvarnosti čl. 12 st. 2 i 15
 * st. 4; set 5.5.3; odluka vlasnika 31.12.2026). Pristanak dat uz zahtev za razgovor ima
 * dejstvo koda prema članu Kola koji je otvorio poziv (`zahtevZaUvodjenje`).
 *
 * 🔴 Isto jezgro kao posle unetog koda: pošto je poziv otvorio, vrsta je uvek uvođenje
 * (`poPozivu`), uz dnevni tempo, nadzor, lanac bez kruga i POEN po čl. 19 van transakcije.
 * 🔴 Traži izjavu člana Kola da je razgovarao; platforma razgovor ne može da utvrdi.
 */
export async function izvrsiUvodjenjePoslePoziva(input: {
  verifikatorId: string;
  zahtevId: string;
  potvrdaRazgovora: boolean;
}): Promise<IzvrsiVerifikacijuRezultat> {
  const { verifikatorId, zahtevId } = input;
  if (!input.potvrdaRazgovora) {
    throw new VerifikacijaGreska("Označi da si razgovarao sa ovom osobom.", 400);
  }
  let fazaJedan: FazaJedan;
  try {
    fazaJedan = await prisma.$transaction(async (tx) => {
      const ja = await tx.user.findUnique({ where: { id: verifikatorId }, select: IZBOR_UCESNIKA });
      // Sa spiska uvodi samo član Kola (čl. 12 st. 2) — i ako je u međuvremenu izgubio potvrdu.
      if (!ja || !jePotvrdjen(statusUcesnika(ja))) {
        throw new VerifikacijaGreska("Spisak za poziv vide samo članovi Kola.", 403);
      }
      const { userId } = await zahtevZaUvodjenje(verifikatorId, zahtevId, tx);
      const meta = await tx.user.findUnique({ where: { id: userId }, select: IZBOR_UCESNIKA });
      if (!meta || statusUcesnika(meta) !== "KORISNIK") {
        throw new VerifikacijaGreska("Ova osoba više nije na spisku.", 409);
      }
      return izvrsiJezgroVerifikacije(tx, verifikatorId, userId, null, { nacin: "TELEFONOM" });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (e) {
    if (e instanceof ZahtevGreska) throw new VerifikacijaGreska(e.message, e.status);
    if (e instanceof VerifikacijaGreska && e.zaustavljeno) {
      await javiZaustavljanje(verifikatorId);
    }
    mapTransakcijaGreska(e);
  }
  const rez = await dovrsiVerifikaciju(fazaJedan);
  obavestiVerifikovanog(rez);
  return rez;
}

/**
 * Verifikacija preko pozivnice (dokaz stvarnosti čl. 15 st. 4; stavke 444–468): pozivalac
 * upisuje onoga ko je stigao preko njegove pozivnice i rekao „Poznajemo se" — bez koda.
 * Prihvatanje pozivnice ima dejstvo koda prema tom verifikatoru.
 *
 * 🔴 Isto jezgro kao posle unetog koda (`izvrsiJezgroVerifikacije`): vrsta po statusu
 * verifikatora, način LIČNO, dnevni tempo, nadzor, lanac bez kruga, POEN po čl. 19 van
 * transakcije. 🔴 Nikad automatski: traži i pristanak pozvanog (`poznajemoSeAt`) i izjavu
 * pozivaoca (`potvrdaPoznavanja`). Zapis pozivnice se briše u istoj transakciji.
 */
export async function izvrsiVerifikacijuPozivnicom(input: {
  verifikatorId: string;
  pozvaniId: string;
  potvrdaPoznavanja: boolean;
}): Promise<IzvrsiVerifikacijuRezultat> {
  const { verifikatorId, pozvaniId } = input;
  if (!input.potvrdaPoznavanja) {
    throw new VerifikacijaGreska(
      "Moraš potvrditi da osobu lično poznaješ i da preuzimaš odgovornost za potvrdu.",
      400
    );
  }
  let fazaJedan: FazaJedan;
  try {
    fazaJedan = await prisma.$transaction(async (tx) => {
      const pozivnica = await tx.pozivnica.findUnique({
        where: { pozvaniId },
        select: { id: true, pozivalacId: true, poznajemoSeAt: true },
      });
      // Pristanak pozvanog je uslov: bez „Poznajemo se" pozivalac ga i ne vidi.
      if (!pozivnica || pozivnica.pozivalacId !== verifikatorId || !pozivnica.poznajemoSeAt) {
        throw new VerifikacijaGreska("Ova pozivnica više ne važi.", 404);
      }
      const meta = await tx.user.findUnique({ where: { id: pozvaniId }, select: IZBOR_UCESNIKA });
      // Pozivnica vodi samo kandidata Kola u Kolo; gosta potvrđuje kod ili spisak povezanih.
      if (!meta || statusUcesnika(meta) !== "KORISNIK") {
        throw new VerifikacijaGreska("Već si u Kolu.", 409);
      }
      const fj = await izvrsiJezgroVerifikacije(tx, verifikatorId, pozvaniId, null, { nacin: "LICNO" });
      await tx.pozivnica.deleteMany({ where: { id: pozivnica.id } });
      return fj;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (e) {
    if (e instanceof VerifikacijaGreska && e.zaustavljeno) {
      await javiZaustavljanje(verifikatorId);
    }
    mapTransakcijaGreska(e);
  }
  const rez = await dovrsiVerifikaciju(fazaJedan);
  obavestiVerifikovanog(rez);
  return rez;
}

/**
 * Potvrda sa spiska povezanih (dokaz stvarnosti čl. 17): član Kola, odnosno osnivač,
 * označava povezanog koga lično zna — bez koda i bez novog razgovora. Svaka označena
 * osoba je posebna potvrda gosta Kola (čl. 5): ulazi u dnevni tempo,
 * podleže nadzoru po čl. 22, ne nosi POEN. Potvrda uvodioca (naviše) je izuzetak od
 * čl. 28 i uvek je u nadzoru (čl. 17 st. 3). Potvrđeni dobija sopstveni spisak.
 */
export async function potvrdiSaSpiskaPovezanih(
  potvrdilacId: string,
  metaId: string,
  potvrdaPoznavanja: boolean,
): Promise<IzvrsiVerifikacijuRezultat> {
  if (!potvrdaPoznavanja) {
    throw new VerifikacijaGreska("Moraš potvrditi da osobu poznaješ lično i da za to odgovaraš.", 400);
  }
  let fazaJedan: FazaJedan;
  try {
    fazaJedan = await prisma.$transaction(
      async (tx) => {
        const ja = await tx.user.findUnique({ where: { id: potvrdilacId }, select: IZBOR_UCESNIKA });
        if (!ja) throw new VerifikacijaGreska("Član koji potvrđuje ne postoji.", 404);
        const statusJa = statusUcesnika(ja);
        if (!jePotvrdjen(statusJa)) {
          throw new VerifikacijaGreska("Spisak povezanih ima samo član Kola.", 403);
        }
        const povezan = (await spisakPovezanihZa(potvrdilacId, tx)).find((p) => p.userId === metaId);
        if (!povezan) {
          throw new VerifikacijaGreska("Ova osoba nije na tvom spisku povezanih.", 404);
        }
        const meta = await tx.user.findUnique({ where: { id: metaId }, select: IZBOR_UCESNIKA });
        if (!meta) throw new VerifikacijaGreska("Član koga potvrđuješ ne postoji.", 404);
        const upozorenjeDnevno = await proveriTempo(tx, potvrdilacId);
        const navise = povezan.smer === "NAVISE";
        // Naniže važi zabrana iz čl. 28; naviše je izuzetak (čl. 17 st. 3).
        if (!navise) await proveriKrug(tx, potvrdilacId, metaId);
        const p = await potvrdiClana(tx, {
          potvrdjeniId: metaId,
          izvor: "CLAN_KOLA",
          potvrdioId: potvrdilacId,
          davalacStatus: statusJa,
          nacin: "SPISAK_POVEZANIH",
          premaUvodiocu: navise,
        });
        return {
          vrsta: "POTVRDA_CLANA" as const,
          verifikacijaId: p.verifikacijaId,
          potvrdaClanaId: p.potvrdaId,
          verifikatorId: potvrdilacId,
          verifikatorPseudonim: ja.pseudonim,
          verifikovaniId: metaId,
          verifikovaniPseudonim: meta.pseudonim,
          verifikovaniNoviIndeks: meta.indeksStvarnosti,
          upozorenjeDnevno,
          promena: p.promena,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof VerifikacijaGreska && e.zaustavljeno) {
      await javiZaustavljanje(potvrdilacId);
    }
    mapTransakcijaGreska(e);
  }
  const rez = await dovrsiVerifikaciju(fazaJedan);
  try {
    await obavesti(metaId, {
      tip: "POTVRDA_CLANA",
      kljuc: "notifikacije.potvrda_sa_spiska_povezanih",
      parametri: { verifikator: rez.verifikatorPseudonim },
      naslov: "Postao si član Kola",
      tekst:
        `„${rez.verifikatorPseudonim}" te je potvrdio sa spiska povezanih, pa si od gosta Kola postao član Kola. ` +
        `Na stranici Potvrde imaš i ti spisak povezanih: potvrdi sa njega samo one koje lično znaš. ` +
        `Pripadnost Kolu nije članstvo u Fondaciji. Ako ne poznaješ ovu osobu, prijavi to na stranici Potvrde.`,
      link: "/verifikacija",
    });
  } catch {
    /* obaveštenje ne obara potvrdu */
  }
  return rez;
}

/**
 * Spisak razmena (dokaz stvarnosti čl. 5 st. 1 t. 1 i st. 5; set 5.2.3): za člana Kola,
 * odnosno osnivača, gosti Kola sa kojima ima bar jednu razmenu (`USLOV_RAZMENE`),
 * u bilo kom smeru. Prazan za svakog ko nije potvrđen. Sastavlja se iz evidencije
 * prepisa između te dve strane. Čuva se samo „Nismo se upoznali lično"
 * (`RazmenaBezSusreta`): takav gost se ne prikazuje dok sa njim nema nove razmene.
 *
 * 🔴 Ovo NIJE praćenje prepisa: čita se samo da li su dve strane razmenile, da bi
 * član Kola dobio priliku da da ličnu izjavu. Bez izjave se ništa ne potvrđuje.
 */
export async function spisakRazmenaZa(
  userId: string,
  db: Tx | typeof prisma = prisma,
): Promise<{ userId: string; pseudonim: string }[]> {
  const ja = await db.user.findUnique({
    where: { id: userId },
    select: { ...IZBOR_UCESNIKA, wallet: { select: { id: true } } },
  });
  if (!ja || !ja.wallet || !jePotvrdjen(statusUcesnika(ja))) return [];
  const w = ja.wallet.id;
  const prepisi = await db.transaction.findMany({
    where: { ...USLOV_RAZMENE, OR: [{ fromWalletId: w }, { toWalletId: w }] },
    select: { fromWalletId: true, toWalletId: true, createdAt: true },
  });
  const poslednja = new Map<string, Date>();
  for (const p of prepisi) {
    const id = p.fromWalletId === w ? p.toWalletId : p.fromWalletId;
    if (!id) continue;
    const pre = poslednja.get(id);
    if (!pre || p.createdAt > pre) poslednja.set(id, p.createdAt);
  }
  if (poslednja.size === 0) return [];
  const [ljudi, sklonjeni] = await Promise.all([
    db.user.findMany({
      where: { wallet: { id: { in: [...poslednja.keys()] } }, status: "ACTIVE", deaktiviranAt: null },
      select: { ...IZBOR_UCESNIKA, wallet: { select: { id: true } } },
      orderBy: { pseudonim: "asc" },
    }),
    db.razmenaBezSusreta.findMany({ where: { clanId: userId }, select: { gostId: true, createdAt: true } }),
  ]);
  const sklonjenAt = new Map(sklonjeni.map((s) => [s.gostId, s.createdAt]));
  return ljudi
    .filter((l) => {
      const sklonjen = sklonjenAt.get(l.id);
      const razmena = l.wallet && poslednja.get(l.wallet.id);
      return !sklonjen || (!!razmena && razmena > sklonjen);
    })
    .filter((l) => statusUcesnika(l) === "CLAN_BEZ_POTVRDE")
    .map((l) => ({ userId: l.id, pseudonim: l.pseudonim }));
}

/**
 * Potvrda posle razmene (dokaz stvarnosti čl. 5 st. 1 t. 1 i st. 5; set 5.2.3): član Kola,
 * odnosno osnivač, potvrđuje gosta Kola sa kojim je razmenio i sreo se — bez koda.
 * Posebna potvrda gosta Kola (čl. 5): ulazi u dnevni tempo, podleže nadzoru po
 * čl. 22, važi lanac bez kruga (čl. 28), ne nosi POEN.
 *
 * 🔴 Razmena sama ne potvrđuje nikoga: bez lične izjave (`izjavaSusreta`) nema potvrde.
 */
export async function potvrdiPosleRazmene(
  potvrdilacId: string,
  metaId: string,
  izjavaSusreta: boolean,
): Promise<IzvrsiVerifikacijuRezultat> {
  if (!izjavaSusreta) {
    throw new VerifikacijaGreska("Moraš potvrditi da ste se sreli pri razmeni i da za to odgovaraš.", 400);
  }
  let fazaJedan: FazaJedan;
  try {
    fazaJedan = await prisma.$transaction(
      async (tx) => {
        const ja = await tx.user.findUnique({ where: { id: potvrdilacId }, select: IZBOR_UCESNIKA });
        if (!ja) throw new VerifikacijaGreska("Član koji potvrđuje ne postoji.", 404);
        const statusJa = statusUcesnika(ja);
        if (!jePotvrdjen(statusJa)) {
          throw new VerifikacijaGreska("Gosta Kola posle razmene potvrđuje samo član Kola.", 403);
        }
        const naSpisku = (await spisakRazmenaZa(potvrdilacId, tx)).some((p) => p.userId === metaId);
        if (!naSpisku) {
          throw new VerifikacijaGreska("Sa ovom osobom nemaš razmenu ili ona više nije gost Kola.", 404);
        }
        const meta = await tx.user.findUnique({ where: { id: metaId }, select: IZBOR_UCESNIKA });
        if (!meta) throw new VerifikacijaGreska("Član koga potvrđuješ ne postoji.", 404);
        const upozorenjeDnevno = await proveriTempo(tx, potvrdilacId);
        await proveriKrug(tx, potvrdilacId, metaId);
        const p = await potvrdiClana(tx, {
          potvrdjeniId: metaId,
          izvor: "CLAN_KOLA",
          potvrdioId: potvrdilacId,
          davalacStatus: statusJa,
          nacin: "RAZMENOM",
        });
        return {
          vrsta: "POTVRDA_CLANA" as const,
          verifikacijaId: p.verifikacijaId,
          potvrdaClanaId: p.potvrdaId,
          verifikatorId: potvrdilacId,
          verifikatorPseudonim: ja.pseudonim,
          verifikovaniId: metaId,
          verifikovaniPseudonim: meta.pseudonim,
          verifikovaniNoviIndeks: meta.indeksStvarnosti,
          upozorenjeDnevno,
          promena: p.promena,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof VerifikacijaGreska && e.zaustavljeno) {
      await javiZaustavljanje(potvrdilacId);
    }
    mapTransakcijaGreska(e);
  }
  const rez = await dovrsiVerifikaciju(fazaJedan);
  try {
    await obavesti(metaId, {
      tip: "POTVRDA_CLANA",
      kljuc: "notifikacije.potvrda_posle_razmene",
      parametri: { verifikator: rez.verifikatorPseudonim },
      naslov: "Postao si član Kola",
      tekst:
        `„${rez.verifikatorPseudonim}" je posle razmene označio da se poznajete, pa si od gosta Kola postao član Kola. ` +
        `Pripadnost Kolu nije članstvo u Fondaciji. Ako se sa ovom osobom nisi sreo, prijavi to na stranici Poznanstva.`,
      link: "/verifikacija",
    });
  } catch {
    /* obaveštenje ne obara potvrdu */
  }
  return rez;
}

/**
 * Posle prepisa: kad su razmenili član Kola (odnosno osnivač) i gost Kola, član Kola
 * dobija obaveštenje da gosta može da potvrdi (dokaz stvarnosti čl. 5 st. 5).
 * Javlja se samo po PRVOJ razmeni tog para i samo za razmenu (`MIN_POEN_RAZMENE`).
 * Ne baca: obaveštenje ne sme da pokvari prepis. 🔴 Ne potvrđuje ništa.
 */
export async function javiRazmenuSaGostom(aId: string, bId: string, iznos: number): Promise<void> {
  if (iznos < MIN_POEN_RAZMENE) return;
  try {
    const ljudi = await prisma.user.findMany({
      where: { id: { in: [aId, bId] }, status: "ACTIVE", deaktiviranAt: null },
      select: { ...IZBOR_UCESNIKA, wallet: { select: { id: true } } },
    });
    if (ljudi.length !== 2) return;
    const clan = ljudi.find((l) => jePotvrdjen(statusUcesnika(l)));
    const gost = ljudi.find((l) => statusUcesnika(l) === "CLAN_BEZ_POTVRDE");
    if (!clan || !gost || !clan.wallet || !gost.wallet) return;
    const razmena = await prisma.transaction.count({
      where: {
        ...USLOV_RAZMENE,
        OR: [
          { fromWalletId: clan.wallet.id, toWalletId: gost.wallet.id },
          { fromWalletId: gost.wallet.id, toWalletId: clan.wallet.id },
        ],
      },
    });
    if (razmena !== 1) return;
    await obavesti(clan.id, {
      tip: "RAZMENA_SA_GOSTOM",
      kljuc: "notifikacije.razmena_sa_gostom",
      parametri: { pseudonim: gost.pseudonim },
      naslov: "Razmenio si sa gostom Kola",
      tekst:
        `Razmenio si sa „${gost.pseudonim}", koji je gost Kola. Ako ste se sreli i znaš da je stvaran čovek, ` +
        `označi na stranici Poznanstva da se poznajete. Tada postaje član Kola.`,
      link: "/verifikacija#razmene",
      email: false,
    });
  } catch (e) {
    console.error("[verifikacija] razmena sa gostom nije javljena", aId, bId, e);
  }
}

/**
 * „Nismo se upoznali lično": član Kola sklanja gosta Kola sa svog spiska razmena.
 * 🔴 Ne potvrđuje, ne odbija i ne menja ničiji status; gosta i dalje može da potvrdi
 * neko drugi, a posle nove razmene se vraća na spisak.
 */
export async function skloniRazmenuBezSusreta(clanId: string, gostId: string): Promise<void> {
  const naSpisku = (await spisakRazmenaZa(clanId)).some((p) => p.userId === gostId);
  // Već sklonjen ili više nije gost Kola: nema šta da se skloni, spisak je već tačan.
  if (!naSpisku) return;
  const sada = new Date();
  await prisma.razmenaBezSusreta.upsert({
    where: { clanId_gostId: { clanId, gostId } },
    create: { clanId, gostId, createdAt: sada },
    update: { createdAt: sada },
  });
}

/** Najkraće obrazloženje odluke Fondacije o potvrdi gosta Kola. */
export const MIN_OBRAZLOZENJE_FONDACIJE = 10;

/**
 * Potvrda gosta Kola odlukom Fondacije (dokaz stvarnosti čl. 5 st. 1 t. 4;
 * Pravilnik čl. 28 st. 3). Fondacija potvrđuje po sopstvenoj odluci, uz obrazloženje;
 * merila posebnom odlukom ne postoje (brisana u setu 4.9.0). Radnju sme samo superadmin,
 * a obrazloženje je obavezno.
 *
 * Nije nova verifikacija i ne nosi POEN; ne ulazi u dnevni tempo i ne podleže nadzoru
 * (čl. 22 st. 2) — trag ide u audit. Potvrđeni dobija spisak povezanih.
 */
export async function potvrdiClanaOdlukomFondacije(
  adminId: string,
  userId: string,
  obrazlozenje: string,
): Promise<IzvrsiVerifikacijuRezultat> {
  const tekst = (obrazlozenje ?? "").trim();
  if (tekst.length < MIN_OBRAZLOZENJE_FONDACIJE) {
    throw new VerifikacijaGreska("Obrazloženje odluke je obavezno (najmanje 10 znakova).", 400);
  }
  let fazaJedan: FazaJedan;
  try {
    fazaJedan = await prisma.$transaction(
      async (tx) => {
        const admin = await tx.user.findUnique({ where: { id: adminId }, select: { id: true, pseudonim: true, admin: true } });
        if (!admin || !jeSuperadmin(admin)) {
          throw new VerifikacijaGreska("Ovu odluku upisuje samo superadmin.", 403);
        }
        const clan = await tx.user.findUnique({ where: { id: userId }, select: IZBOR_UCESNIKA });
        if (!clan) throw new VerifikacijaGreska("Član ne postoji.", 404);
        if (statusUcesnika(clan) !== "CLAN_BEZ_POTVRDE") {
          throw new VerifikacijaGreska("Odlukom Fondacije potvrđuje se samo gost Kola.", 409);
        }
        const p = await potvrdiClana(tx, {
          potvrdjeniId: clan.id,
          izvor: "FONDACIJA",
          potvrdioId: admin.id,
          davalacStatus: null,
          obrazlozenje: tekst,
        });
        return {
          vrsta: "POTVRDA_CLANA" as const,
          verifikacijaId: p.verifikacijaId,
          potvrdaClanaId: p.potvrdaId,
          verifikatorId: admin.id,
          verifikatorPseudonim: admin.pseudonim,
          verifikovaniId: clan.id,
          verifikovaniPseudonim: clan.pseudonim,
          verifikovaniNoviIndeks: clan.indeksStvarnosti,
          upozorenjeDnevno: null,
          promena: p.promena,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    mapTransakcijaGreska(e);
  }
  const rez = await dovrsiVerifikaciju(fazaJedan);
  await logAdminAkcija(
    adminId,
    "POTVRDA_CLANA_ODLUKOM_FONDACIJE",
    userId,
    `${rez.verifikovaniPseudonim}: ${tekst}`
  );
  try {
    await obavesti(userId, {
      tip: "POTVRDA_CLANA",
      kljuc: "notifikacije.potvrda_clana_bez_potvrde_fondacija",
      naslov: "Postao si član Kola",
      tekst:
        "Fondacija te je potvrdila svojom odlukom, pa si sada član Kola. Možeš da potvrđuješ ljude koje lično znaš. Pripadnost Kolu nije članstvo u Fondaciji.",
      link: "/verifikacija",
    });
  } catch {
    /* obaveštenje ne obara odluku */
  }
  return rez;
}

/**
 * Postavlja/menja/briše oznaku verifikatora za jednu verifikacionu vezu.
 * Sme je menjati ISKLJUČIVO verifikator koji je obavio tu verifikaciju (vlasnik veze).
 * Prazna oznaka briše postojeću (postavlja na null).
 */
export async function postaviOznakuVerifikatora(input: {
  verifikatorId: string;
  verifikacijaId: string;
  oznaka: string;
}): Promise<{ verifikacijaId: string; oznaka: string | null }> {
  const { verifikatorId, verifikacijaId } = input;
  const oznaka = normalizujOznaku(input.oznaka);

  const veza = await prisma.verifikacionaVeza.findUnique({
    where: { id: verifikacijaId },
    select: { verifikatorId: true },
  });
  if (!veza) {
    throw new VerifikacijaGreska("Potvrda ne postoji.", 404);
  }
  if (veza.verifikatorId !== verifikatorId) {
    throw new VerifikacijaGreska(
      "Oznaku može da menja samo član koji je dao potvrdu.",
      403
    );
  }

  await prisma.verifikacionaVeza.update({
    where: { id: verifikacijaId },
    data: { oznakaVerifikatora: oznaka },
  });

  return { verifikacijaId, oznaka };
}

/**
 * Čisti istekle, neiskorišćene tokene starije od 1h.
 * Poziva se iz cron-a (ili pre svakog generate-a kao garbage collection).
 */
export async function ocistiIstekleTokene(): Promise<{ obrisano: number }> {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000);
  const rez = await prisma.verifikacijaToken.deleteMany({
    where: { expiresAt: { lt: cutoff } },
  });
  return { obrisano: rez.count };
}
