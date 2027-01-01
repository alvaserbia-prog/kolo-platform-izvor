/**
 * Upis pokrovitelja u evidenciju — ČISTA pravila (bez Prisme).
 *
 * Osnov: Pravilnik o pokroviteljstvu i donacijama čl. 16–18 (upis), čl. 19 i čl. 28
 * (prijave iz odobrenog upisa), čl. 26 st. 2 (šta se javno prikazuje), čl. 18 st.
 * 3 (lista zabrane se vezuje za upis).
 *
 * Zaseban fajl jer ova pravila čita i obrazac u pretraživaču. Servisni sloj
 * (`protokol/upis-pokrovitelja.ts`) ih re-eksportuje, pa server ima jedan ulaz.
 *
 * ─── Brane koje se mogu izgubiti bez vidljivog kvara ─────────────────────────
 *
 * 🔴 Upis i svaku prijavu (novac, vaučeri, partnerstvo) podnosi SAMO ko je u Kolu, i samo iz
 * odobrenog upisa koji vodi (`upisSpremanZaPrijavu`, odluka vlasnika 24.12.2026, br. 13).
 * Odnos prema firmi se ne navodi i ne proverava (odluka br. 2). Podaci o pokrovitelju u
 * prijavi su snimak upisa, ne unos iz obrasca prijave.
 * 🔴 Isti pokrovitelj se upisuje jednom: najviše jedan živ upis po matičnom broju,
 * odnosno BPG-u (delimičan jedinstveni indeks u bazi + provera u servisu).
 * 🔴 Adresa na mapi je sastavni deo upisa, bez posebne izjave (odluka vlasnika
 * 24.12.2026). Izlaz je samo brisanje upisa, i to kad pokrovitelj
 * nema ugovor sa neiskorišćenim vaučerima (`smeObrisatiUpis`).
 * 🔴 Javno (mapa, rang-lista, vaučeri) idu samo naziv, logotip, mesto i adresa —
 * nikad MB, PIB, BPG, sedište, ime ni kontakt (`javniPrikazUpisa`).
 */

import { procitajImePrezime } from "@/lib/identitet-pravila";
import { mestaPredaje, tackaMestaPredaje } from "@/lib/mesta-pravila";
import { drzavaMesta, tackaUDrzavi } from "@/lib/drzava-pravila";
import {
  CIFARA_BROJA_FIRME, CIFARA_BROJA_OBRTA, PORUKA_SAMO_DOBRA_VAN_SRBIJE, drzavaDavaoca, jeDrzavaDavaoca, ocistiBrojFirme,
  ocistiBrojGazdinstvaVanSrbije, type DrzavaDavaoca,
} from "@/lib/drzava-davaoca-pravila";
import {
  ocistiBpgDavaoca,
  ocistiKontaktEmail,
  ocistiKontaktTelefon,
  statusZatvaraPokroviteljstvo,
  PORUKA_STATUS_ZATVARA,
  type GreskePolja,
  type VrstaDavaoca,
  type IshodProvere,
} from "@/lib/pokroviteljstvo-dobrima-pravila";

export type StatusUpisa = "NA_PROVERI" | "ODOBREN" | "ODBIJEN";

const MAX_NAZIV = 200;
const MAX_ADRESA = 200;

const tekst = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export function ocistiPib(v: unknown): string | null {
  const s = tekst(v).replace(/\s/g, "");
  return /^\d{9}$/.test(s) ? s : null;
}

export function ocistiMaticniBroj(v: unknown): string | null {
  const s = tekst(v).replace(/\s/g, "");
  return /^\d{8}$/.test(s) ? s : null;
}

/** Broj firme iz registra njene države, uz poruku koliko cifara ima. */
export function procitajMaticniBroj(v: unknown, drzava: DrzavaDavaoca): { ok: true; broj: string } | { ok: false; razlog: string } {
  const broj = drzava === "RS" ? ocistiMaticniBroj(v) : ocistiBrojFirme(v, drzava);
  if (broj) return { ok: true, broj };
  return {
    ok: false,
    razlog:
      drzava === "RS" ? "Matični broj ima 8 cifara."
      : drzava === "BA" ? `JIB ima ${CIFARA_BROJA_FIRME.BA} cifara.`
      : drzava === "ME" ? `PIB firme iz Crne Gore ima ${CIFARA_BROJA_FIRME.ME} cifara.`
      : drzava === "SI" ? `Matični broj firme iz Slovenije ima ${CIFARA_BROJA_FIRME.SI} cifara.`
      : `Upiši OIB firme (${CIFARA_BROJA_FIRME.HR} cifara) ili matični broj obrta (${CIFARA_BROJA_OBRTA} cifara, počinje sa 9). OIB vlasnika se ne upisuje.`,
  };
}

export function ocistiNaziv(v: unknown): string | null {
  const s = tekst(v);
  return s && s.length <= MAX_NAZIV ? s : null;
}

/** Podaci upisa posle provere (mesto za mapu razrešava servis kroz `razresiNaselje`). */
export type PodaciUpisa = {
  vrsta: VrstaDavaoca;
  /** Država u čijem je registru pokrovitelj upisan. */
  drzava: DrzavaDavaoca;
  naziv: string;
  /** Van Srbije: broj firme u toj državi (JIB, PIB, OIB, matični broj obrta ili matični broj); `pib` je tada `null`. */
  maticniBroj: string | null;
  pib: string | null;
  bpg: string | null;
  imePrezime: string;
  kontaktEmail: string;
  kontaktTelefon: string;
  mapaAdresa: string;
  mapaLat: number;
  mapaLng: number;
};

/**
 * Mesto, adresa i tačka za mapu (čl. 16 st. 2 t. 3) — zajednička provera za upis i izmenu.
 * Greške nose ime polja (`mapaMesto`, `mapaAdresa`).
 */
export function procitajMapu(
  b: Record<string, unknown>,
  /** Izabrano mesto: tačka mora biti u njegovoj državi. `null` = mesto nije izabrano sa spiska. */
  mesto: string | null,
): { ok: true; mapaAdresa: string; mapaLat: number; mapaLng: number } | { ok: false; greske: GreskePolja } {
  const greske: GreskePolja = {};
  if (!mesto) greske.mapaMesto = "Izaberi mesto sa spiska.";
  const mapaAdresa = tekst(b.mapaAdresa);
  if (mapaAdresa.length < 3 || mapaAdresa.length > MAX_ADRESA) greske.mapaAdresa = "Upiši ulicu i broj.";
  const lat = Number(b.mapaLat);
  const lng = Number(b.mapaLng);
  if (mesto && !greske.mapaAdresa && (!Number.isFinite(lat) || !Number.isFinite(lng) || !tackaUDrzavi(lat, lng, drzavaMesta(mesto))))
    greske.mapaAdresa = "Postavi tačku na mapi, u državi izabranog mesta.";
  if (Object.keys(greske).length > 0) return { ok: false, greske };
  return { ok: true, mapaAdresa, mapaLat: lat, mapaLng: lng };
}

/**
 * Provera upisa (čl. 16 st. 2 i 4) — SVE greške odjednom, po poljima, redom kojim polja stoje
 * na obrascu. Firma: naziv i broj iz registra; gazdinstvo: naziv i BPG. Za oba: ime i prezime
 * korisnika, kontakt, mesto i adresa za mapu. Odnos prema firmi, pravni oblik, sedište i izjave
 * se ne traže (odluke vlasnika 24.12.2026). Logotip proverava servis, mesto `razresiNaselje`.
 */
export function procitajUpis(
  b: Record<string, unknown>,
  mesto: string | null,
): { ok: true; podaci: PodaciUpisa } | { ok: false; razlog: string; greske: GreskePolja } {
  const vrsta: VrstaDavaoca = b.vrsta === "GAZDINSTVO" ? "GAZDINSTVO" : "FIRMA";
  const gazdinstvo = vrsta === "GAZDINSTVO";
  const greske: GreskePolja = {};
  if (b.drzava !== undefined && b.drzava !== null && !jeDrzavaDavaoca(b.drzava)) greske.drzava = "Izaberi državu.";
  const drzava = drzavaDavaoca(b.drzava as string | undefined);

  const naziv = ocistiNaziv(b.naziv);
  if (!naziv) greske.naziv = "Upiši naziv.";

  let maticniBroj: string | null = null;
  let pib: string | null = null;
  let bpg: string | null = null;
  if (gazdinstvo) {
    bpg = drzava === "RS" ? ocistiBpgDavaoca(b.bpg) : ocistiBrojGazdinstvaVanSrbije(b.bpg);
    if (!bpg) greske.bpg = drzava === "RS" ? "BPG ima 12 cifara." : "Upiši broj gazdinstva iz registra.";
  } else {
    const mb = procitajMaticniBroj(b.maticniBroj, drzava);
    if (mb.ok) maticniBroj = mb.broj;
    else greske.maticniBroj = mb.razlog;
    if (drzava === "RS") {
      pib = ocistiPib(b.pib);
      if (!pib) greske.pib = "PIB ima 9 cifara.";
    }
  }

  const mapa = procitajMapu(b, mesto);
  if (!mapa.ok) Object.assign(greske, mapa.greske);

  const ime = procitajImePrezime(b.imePrezime);
  if (!ime.ok) greske.imePrezime = ime.razlog;
  const kontaktTelefon = ocistiKontaktTelefon(b.kontaktTelefon);
  if (!kontaktTelefon) greske.kontaktTelefon = "Upiši ispravan broj telefona za kontakt.";
  const kontaktEmail = ocistiKontaktEmail(b.kontaktEmail);
  if (!kontaktEmail) greske.kontaktEmail = "Upiši ispravan imejl za kontakt.";

  if (!naziv || !mapa.ok || !ime.ok || !kontaktTelefon || !kontaktEmail || Object.keys(greske).length > 0)
    return { ok: false, razlog: Object.values(greske)[0], greske };
  return {
    ok: true,
    podaci: {
      vrsta, drzava, naziv, maticniBroj, pib, bpg, imePrezime: ime.imePrezime, kontaktEmail, kontaktTelefon,
      mapaAdresa: mapa.mapaAdresa, mapaLat: mapa.mapaLat, mapaLng: mapa.mapaLng,
    },
  };
}

export type UpisZaPrijavu = {
  status: StatusUpisa;
  vrsta: VrstaDavaoca;
  vlasnikUserId: string;
  obrisanAt: Date | null;
  naziv: string;
  imePrezime: string | null;
  kontaktEmail: string | null;
  kontaktTelefon: string | null;
  maticniBroj: string | null;
  pib: string | null;
  bpg: string | null;
  /** Država registra; `null` kod zatečenog upisa = Srbija. */
  drzava?: string | null;
  /** Status u registru (čl. 18 st. 1, set 5.2.6); `null` = zatečen upis. */
  statusURegistru?: string | null;
};

/** Odluka vlasnika 24.12.2026 (br. 13): ceo deo je zatvoren onome ko nije u Kolu. */
export const PORUKA_SAMO_U_KOLU = "Firmu ili gazdinstvo upisuješ kad uđeš u Kolo.";

/**
 * Sme li korisnik da podnese prijavu iz upisa (čl. 18 st. 3–4, čl. 19 st. 1, čl. 28
 * st. 1): upis vodi on, odobren je i nije obrisan; podaci za ugovor su potpuni
 * (zatečeni upisi iz ranijih prijava ih ponekad nemaju — dopunjuju se u „Podaci").
 *
 * Novčano pokroviteljstvo daje pravno lice, preduzetnik ili nosilac registrovanog
 * poljoprivrednog gazdinstva (čl. 15 st. 1, set 4.7.9 — odluka vlasnika 20.10.2026), pa
 * iz svakog odobrenog upisa idu obe vrste prijave. Lista zabrane (čl. 35 st. 5)
 * zatvara samo nov ugovor o pokroviteljstvu dobrima.
 */
export function upisSpremanZaPrijavu(
  u: UpisZaPrijavu,
  p: {
    userId: string;
    /** Set 5.1.2: partnerstvo (donacije čl. 38 st. 1) — pod uslovima iz čl. 28 st. 1, kao dobra. */
    vrstaPrijave: "NOVAC" | "DOBRA" | "PARTNERSTVO";
    naListiZabrane: boolean;
    /** Da li je podnosilac u Kolu — čita se iz baze, ne iz tokena. */
    ucesnik: boolean;
  },
): IshodProvere {
  if (u.vlasnikUserId !== p.userId) return { ok: false, razlog: "Prijavu podnosi korisnik koji vodi upis pokrovitelja." };
  if (u.obrisanAt) return { ok: false, razlog: "Upis pokrovitelja je obrisan." };
  // Čl. 16 st. 1 i čl. 28 st. 1: i upis i svaka prijava samo za učesnika.
  if (!p.ucesnik) return { ok: false, razlog: PORUKA_SAMO_U_KOLU };
  if (u.status !== "ODOBREN")
    return { ok: false, razlog: "Prijava se podnosi iz odobrenog upisa. Sačekaj da Fondacija odobri upis." };
  // Čl. 18 st. 1 (set 5.2.6): brisan, u likvidaciji ili u stečaju — nijedna prijava.
  if (statusZatvaraPokroviteljstvo(u.statusURegistru)) return { ok: false, razlog: PORUKA_STATUS_ZATVARA };
  // Novac i partnerstvo su otvoreni samo pokrovitelju iz Srbije, ma ko vodio upis.
  if (p.vrstaPrijave !== "DOBRA" && drzavaDavaoca(u.drzava) !== "RS") return { ok: false, razlog: PORUKA_SAMO_DOBRA_VAN_SRBIJE };
  if (p.vrstaPrijave === "DOBRA" && p.naListiZabrane)
    return {
      ok: false,
      razlog: "Posle raskida ugovora nove vaučere praviš tek kad Fondacija to dozvoli.",
    };
  const nedostaje =
    !u.imePrezime || !u.naziv ||
    (u.vrsta === "FIRMA" ? !u.maticniBroj || (drzavaDavaoca(u.drzava) === "RS" && !u.pib) : !u.bpg) ||
    (p.vrstaPrijave !== "NOVAC" && (!u.kontaktEmail || !u.kontaktTelefon));
  if (nedostaje) return { ok: false, razlog: "Upis nema sve podatke potrebne za ugovor. Dopuni ih u podacima pokrovitelja." };
  return { ok: true };
}

/**
 * Ključ novčanog pokrovitelja — reda `Pokrovitelj` koji nosi kumulativni novčani
 * doprinos i nivo (donacije čl. 21 i 22): pravno lice i preduzetnik po PIB-u,
 * registrovano poljoprivredno gazdinstvo po BPG-u.
 *
 * 🔴 Gazdinstvo ima SOPSTVENI kumulativ (čl. 22 st. 3, set 4.7.9) — ne sabira se ni
 * sa ličnim donacijama nosioca ni sa firmom sa kojom je nosilac povezan. Isti ključ
 * čita i koeficijent za pokroviteljstvo dobrima (čl. 33 st. 2), pa
 * gazdinstvo koje je doniralo novac dobija koeficijent svog novčanog nivoa, a bez
 * novca 1,00. `null` = nema ključa (nepotpun zatečeni zapis) → nema kumulativa.
 */
export function kljucNovcanogPokrovitelja(
  p: { vrsta: VrstaDavaoca; pib: string | null; bpg: string | null },
): { pib: string } | { bpg: string } | null {
  if (p.vrsta === "GAZDINSTVO") return p.bpg ? { bpg: p.bpg } : null;
  return p.pib ? { pib: p.pib } : null;
}

/**
 * Da li je upis odobren tako da se novčana prijava iz njega sme potvrditi (čl. 18
 * st. 1, čl. 19 st. 3): pravno lice i preduzetnik — odobren uz poređenje sa
 * registrom; registrovano gazdinstvo — odobren (sa APR-om se ne poredi).
 */
export function upisOdobrenZaPotvrdu(u: {
  vrsta: VrstaDavaoca;
  status: StatusUpisa;
  aprProveraAt: Date | null;
  odlukaAt: Date | null;
}): boolean {
  if (u.status === "ODBIJEN") return false;
  return u.vrsta === "GAZDINSTVO" ? !!u.odlukaAt : !!u.aprProveraAt;
}

// ─── Izmena upisa (čl. 18 st. 2) ─────────────────────────────────────────────

export type IzmenaUpisa = {
  /** Menja se odmah, bez provere: kontakt i podaci za mapu. */
  odmah: Partial<{
    kontaktEmail: string;
    kontaktTelefon: string;
    mapaMesto: string;
    mapaAdresa: string;
    mapaLat: number;
    mapaLng: number;
    imePrezime: string;
  }>;
  /** Ide na ponovnu proveru Fondacije: naziv, matični broj, logotip. */
  naProveru: Partial<{ naziv: string; maticniBroj: string; logoUrl: string }>;
};

/**
 * Razvrstava izmenu na ono što važi odmah i ono što ide na ponovnu proveru. PIB i
 * BPG se ne menjaju (drugi PIB je drugi pokrovitelj — nov upis). Ime se može dopuniti
 * samo dok ga zatečeni upis nema.
 */
export function razvrstajIzmenu(
  b: Record<string, unknown>,
  trenutno: {
    vrsta: VrstaDavaoca;
    drzava?: string | null;
    naziv: string;
    maticniBroj: string | null;
    logoUrl: string | null;
    imePrezime: string | null;
    mapaMesto: string | null;
  },
  mesto: string | null,
): { ok: true; izmena: IzmenaUpisa } | { ok: false; razlog: string; greske: GreskePolja } {
  const izmena: IzmenaUpisa = { odmah: {}, naProveru: {} };
  const greske: GreskePolja = {};
  const ima = (k: string) => b[k] !== undefined && b[k] !== null;

  if (ima("naziv")) {
    const n = ocistiNaziv(b.naziv);
    if (!n) greske.naziv = "Upiši naziv.";
    else if (n !== trenutno.naziv) izmena.naProveru.naziv = n;
  }
  if (ima("maticniBroj") && trenutno.vrsta === "FIRMA") {
    const mb = procitajMaticniBroj(b.maticniBroj, drzavaDavaoca(trenutno.drzava));
    if (!mb.ok) greske.maticniBroj = mb.razlog;
    else if (mb.broj !== trenutno.maticniBroj) izmena.naProveru.maticniBroj = mb.broj;
  }
  if (ima("mapaAdresa") || ima("mapaLat") || ima("mapaLng")) {
    const m = procitajMapu(b, mesto ?? trenutno.mapaMesto);
    if (!m.ok) Object.assign(greske, m.greske);
    else {
      Object.assign(izmena.odmah, { mapaAdresa: m.mapaAdresa, mapaLat: m.mapaLat, mapaLng: m.mapaLng });
      if (mesto) izmena.odmah.mapaMesto = mesto;
    }
  }
  if (ima("imePrezime") && !trenutno.imePrezime) {
    const r = procitajImePrezime(b.imePrezime);
    if (!r.ok) greske.imePrezime = r.razlog;
    else izmena.odmah.imePrezime = r.imePrezime;
  }
  if (ima("kontaktEmail")) {
    const e = ocistiKontaktEmail(b.kontaktEmail);
    if (!e) greske.kontaktEmail = "Upiši ispravan imejl za kontakt.";
    else izmena.odmah.kontaktEmail = e;
  }
  if (ima("kontaktTelefon")) {
    const t = ocistiKontaktTelefon(b.kontaktTelefon);
    if (!t) greske.kontaktTelefon = "Upiši ispravan broj telefona za kontakt.";
    else izmena.odmah.kontaktTelefon = t;
  }
  if (Object.keys(greske).length > 0) return { ok: false, razlog: Object.values(greske)[0], greske };
  if (typeof b.logoUrl === "string" && b.logoUrl && b.logoUrl !== trenutno.logoUrl) izmena.naProveru.logoUrl = b.logoUrl;
  return { ok: true, izmena };
}

// ─── Brisanje upisa (čl. 18 st. 4) i gazdinstva (gazdinstva čl. 21) ───

export type VaucerZaBrisanje = {
  status: string;
  ugovor: { status: string; vaziDo: Date | null };
};

/**
 * Neiskorišćen vaučer (čl. 18 st. 4): vaučer potpisanog ugovora koji nije
 * iskorišćen, nije istekao i nije prestao — slobodan ili uzet, dok važi.
 */
export function jeNeiskoriscenVaucer(v: VaucerZaBrisanje, sada: Date): boolean {
  if (v.status !== "SLOBODAN" && v.status !== "DODELJEN") return false;
  if (v.ugovor.status !== "POTPISAN") return false;
  return !!v.ugovor.vaziDo && v.ugovor.vaziDo.getTime() > sada.getTime();
}

/**
 * Sme li se upis (odnosno gazdinstvo koje je i pokrovitelj) obrisati: samo kad nema
 * ugovora o pokroviteljstvu dobrima sa neiskorišćenim vaučerima.
 */
export function smeObrisatiUpis(vauceri: VaucerZaBrisanje[], sada: Date): IshodProvere {
  if (vauceri.some((v) => jeNeiskoriscenVaucer(v, sada)))
    return {
      ok: false,
      razlog: "Ne može dok ima vaučera koji važe.",
    };
  return { ok: true };
}

// ─── Javni prikaz (čl. 26 st. 2) ─────────────────────────────────────────────

export type TackaPokrovitelja = {
  id: string;
  naziv: string;
  logoUrl: string | null;
  mesto: string;
  adresa: string | null;
  lat: number;
  lng: number;
};

/**
 * Šta o upisu ide na mapu: naziv, logotip, mesto i adresa — 🔴 ništa drugo (čl. 26
 * st. 2). Adresa samo uz datu izjavu (zatečeni upis bez izjave nema ni tačku).
 * Upis koji nije odobren ili je obrisan ne ide na mapu.
 */
export function javniPrikazUpisa(u: {
  id: string;
  status: StatusUpisa;
  obrisanAt: Date | null;
  naziv: string;
  logoUrl: string | null;
  mapaMesto: string | null;
  mapaAdresa: string | null;
  mapaLat: number | null;
  mapaLng: number | null;
}): TackaPokrovitelja | null {
  if (u.status !== "ODOBREN" || u.obrisanAt) return null;
  if (u.mapaLat == null || u.mapaLng == null || !u.mapaMesto) return null;
  return {
    id: u.id,
    naziv: u.naziv,
    logoUrl: u.logoUrl,
    mesto: u.mapaMesto,
    adresa: u.mapaAdresa,
    lat: u.mapaLat,
    lng: u.mapaLng,
  };
}

/** Tačka mesta predaje, odnosno pružanja (čl. 18 st. 4, čl. 26 st. 2; set 5.1.2). */
export type TackaPredaje = TackaPokrovitelja & { upisId: string };

/**
 * Mesta predaje, odnosno pružanja na mapi (čl. 16 st. 2 t. 3, čl. 18 st. 4, čl. 26 st. 2;
 * set 5.1.2): pokrovitelj dobrima prikazuje se i na mestima iz ugovora, dok ima
 * vaučere koji važe. Ugovor ulazi samo ako ima bar jedan neiskorišćen vaučer koji važi
 * (`jeNeiskoriscenVaucer`). Tačka nosi samo naziv, logotip, mesto i adresu predaje —
 * 🔴 ništa drugo. Mesto koje se poklapa sa adresom iz upisa i ponovljena mesta se preskaču.
 * Tačka je tačna kad ju je davalac postavio na mapi (`UgovorDobra.tackePredaje`); inače
 * koordinate daje pozivalac (`koordinateZaMesto` — centar naselja).
 */
export function tackePredaje(
  upis: {
    id: string; status: StatusUpisa; obrisanAt: Date | null; naziv: string; logoUrl: string | null;
    mapaMesto: string | null; mapaAdresa: string | null;
  },
  ugovori: {
    status: string; vaziDo: Date | null; mesto: string; adresaPredaje: string | null;
    dodatnaMestaPredaje: string[]; dodatneAdresePredaje: string[];
    /** Tačne tačke mesta (paralelno sa `mestaPredaje()`); bez tačke — centar naselja. */
    tackePredaje?: unknown;
    vauceri: { status: string }[];
  }[],
  koordinate: (mesto: string) => readonly [number, number] | null,
  sada: Date,
): TackaPredaje[] {
  if (upis.status !== "ODOBREN" || upis.obrisanAt) return [];
  const kljuc = (m: string, a: string | null) => `${m.trim().toLowerCase()}|${(a ?? "").trim().toLowerCase()}`;
  const vidjeno = new Set<string>();
  if (upis.mapaMesto) vidjeno.add(kljuc(upis.mapaMesto, upis.mapaAdresa));
  const izlaz: TackaPredaje[] = [];
  for (const u of ugovori) {
    const vazi = u.vauceri.some((v) => jeNeiskoriscenVaucer({ status: v.status, ugovor: { status: u.status, vaziDo: u.vaziDo } }, sada));
    if (!vazi) continue;
    for (const [i, m] of mestaPredaje(u).entries()) {
      const k = kljuc(m.mesto, m.adresa);
      if (vidjeno.has(k)) continue;
      vidjeno.add(k);
      const tacna = tackaMestaPredaje(u.tackePredaje, i);
      const c = tacna ? ([tacna.lat, tacna.lng] as const) : koordinate(m.mesto);
      if (!c) continue;
      izlaz.push({
        id: `${upis.id}~${izlaz.length + 1}`,
        upisId: upis.id,
        naziv: upis.naziv,
        logoUrl: upis.logoUrl,
        mesto: m.mesto,
        adresa: m.adresa,
        lat: c[0],
        lng: c[1],
      });
    }
  }
  return izlaz;
}

/**
 * Da li se pokrovitelj prikazuje na rang-listi (čl. 18 st. 4): doprinosi dati do
 * brisanja upisa OSTAJU na rang-listi, sa nazivom i logotipom; uklanja se samo na
 * zahtev korisnika koji je vodio upis.
 */
export function naRangListi(u: { uklonjenSaRangListeAt: Date | null } | null): boolean {
  return !u || !u.uklonjenSaRangListeAt;
}
