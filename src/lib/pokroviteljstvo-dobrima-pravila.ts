/**
 * Pokroviteljstvo dobrima — ČISTA pravila (bez Prisme).
 *
 * Osnov: Pravilnik o pokroviteljstvu i donacijama, Glava IV (čl. 27–36);
 * Pravilnik o projektima i kolektivnim nabavkama, Glava VII (čl. 29–34);
 * Pravilnik o KOLO sistemu čl. 17 st. 2 t. 5 i čl. 18. Odluke vlasnika O-1…O-15
 * (19.10.2026) i dopuna od 20.10.2026: odnos podnosioca prema davaocu, kontakt
 * davaoca, cena samo iz fotografije cenovnika (Fondacija cenu ne upoređuje), rok
 * važenja fiksno godinu dana, potpis jednokratnim kodom na mejl, vaučeri se
 * uzimaju slobodno (bez krugova, roka za prijavu i reda), davalac vidi pseudonim
 * imaoca, lista zabrane umesto zabrane od 12 meseci.
 *
 * Zaseban fajl jer ova pravila čita i obrazac u pretraživaču. Servisni sloj
 * (`protokol/pokroviteljstvo-dobrima.ts`) ih re-eksportuje, pa server ima jedan ulaz.
 *
 * ─── Brane koje se mogu izgubiti bez vidljivog kvara ─────────────────────────
 *
 * 🔴 Koeficijent evidencije pokroviteljstva dobrima je 1,00 (donacije
 * čl. 22 i 33 st. 2, set 5.0.0, izmena 28.10.2026). Do tada je bio nivo koji je pokrovitelj dostigao
 * novčanim doprinosom (O-6), pa je vrednost iz sopstvenog cenovnika davaoca rasla
 * do dvostruke. Snimljeni `UgovorDobra.koeficijent` zatečenih ugovora se ne dira, a
 * otpis po raskidu ide po njemu (čl. 35 st. 2). Vrednost dobara i dalje
 * NIKAD ne ulazi u novčani kumulativ ni u novčani deo rang-liste (čl. 33 st. 3).
 *
 * 🔴 O-8: broj POEN-a po vaučeru je deo upisa BEZ uvećanja po koeficijentu,
 * podeljen brojem vaučera. Obrazloženje je NEUTRALNOST OPTICAJA, ne cena. Uz broj
 * POEN-a se nigde ne prikazuje dinarska vrednost (R-01) — brana
 * `vaucer-izvor.test.ts`.
 *
 * 🔴 O-14: podnosilac prijave (i povezana lica, po izjavi) ne uzima vaučere
 * svog davaoca.
 *
 * 🔴 Fondacija cenu ne procenjuje, ne upoređuje i ne određuje (čl. 29 st. 2) —
 * pravila o „najnižoj ceni iz javnih izvora" više nema.
 */

import {
  poenaPoVauceruHrane, procitajOdgovoreHrane, koeficijentIzOdgovora,
  type OdgovoriHrane, type Kategorija, type VrstaHrane,
} from "@/lib/hrana-pravila";
import type { UcesnikProvera } from "@/lib/nabavka-pravila";
import { FONDACIJA } from "@/lib/donacija-ugovor";
import { MAX_MESTA_PREDAJE, mestaPredaje, prikazMestaPredaje, procitajTackePredaje, type TackaMesta } from "@/lib/mesta-pravila";
import { NAZIV_DRZAVE, drzavaMesta, tackaUDrzavi } from "@/lib/drzava-pravila";
import { oznakaBrojaFirme, VALUTA_DAVAOCA, uDinare, type DrzavaDavaoca, type Valuta } from "@/lib/drzava-davaoca-pravila";

// ─── Konstante iz akta ────────────────────────────────────────────────────────

/** Čl. 29 st. 3 — najmanja vrednost ugovora (RSD). Važi za svaki ugovor. */
export const MIN_VREDNOST_UGOVORA_RSD = 10_000;

/**
 * Čl. 29 st. 3 — najveća vrednost PRVOG ugovora davaoca (RSD). Naredni ugovor, zaključen po
 * st. 4, nema gornju granicu (set 5.4.5, odluka vlasnika 24.12.2026).
 */
export const MAX_VREDNOST_PRVOG_UGOVORA_RSD = 50_000;

/**
 * Tehnička granica unosa, ne granica iz akta: POEN je ceo broj (`INTEGER`, do 2,1 milijarde),
 * a najveći koeficijent hrane je 1,50.
 */
export const TEHNICKI_MAX_VREDNOST_RSD = 1_000_000_000;

/** Čl. 29 st. 4 — naredni ugovor tek kad je iskorišćeno bar toliko vaučera prethodnog. */
export const UDEO_ISKORISCENIH_ZA_NAREDNI = 0.5;

/**
 * Čl. 29 st. 5 — vaučer važi jednu godinu od izdavanja. Rok se ne bira u
 * prijavi (odluka vlasnika 20.10.2026).
 */
export const ROK_VAZENJA_MESECI = 12;

/** Nabavke čl. 30 st. 2 — najviše dva uzeta, a neiskorišćena vaučera po korisniku. */
export const MAX_AKTIVNIH_VAUCERA_PO_CLANU = 2;

/**
 * Nabavke čl. 30 st. 3 (set 5.1.0) — iz istog ugovora najviše jedan uzet, a
 * neiskorišćen vaučer po korisniku; kad ga iskoristi ili vaučer prestane, sme
 * sledeći. Roba jednog davaoca tako ide na više ljudi. Važi isto za svakoga,
 * bez obzira na poreklo POEN-a (to se ne obeležava).
 */
export const MAX_AKTIVNIH_IZ_UGOVORA = 1;

/** Brava na unos: najviše vaučera po ugovoru (protiv omaške u kucanju), ne granica iz akta. */
export const MAX_VAUCERA_PO_UGOVORU = 5_000;

/**
 * Dokaz cene je SAMO fotografija cenovnika (čl. 28 st. 2 t. 4, čl. 29 st. 2) — jedna ili više.
 * Računi i javni izvori cene se više ne traže.
 */
export const DOKAZ_TIPOVI: readonly string[] = ["image/jpeg", "image/png", "image/webp"];
export const DOKAZ_MAX_BAJTOVA = 2 * 1024 * 1024;
/** Najviše fotografija cenovnika po prijavi. */
export const DOKAZ_MAX_FAJLOVA = 5;

/** Uslovi čl. 40 st. 4 t. 4 — prigovor na vaučer najkasnije toliko dana od isteka roka važenja. */
export const ROK_PRIGOVORA_POSLE_ISTEKA_DANA = 15;

/** Čl. 32 st. 1 — jednokratni kod za potpis: šest cifara, važi 15 minuta, najviše 5 pokušaja. */
export const POTPIS_KOD_CIFARA = 6;
export const POTPIS_KOD_TRAJANJE_MIN = 15;
export const POTPIS_KOD_MAX_POKUSAJA = 5;
/** Novi kod se ne šalje češće od jednom u minutu (zaštita sandučeta davaoca). */
export const POTPIS_KOD_RAZMAK_SEKUNDI = 60;

/**
 * APR — javne pretrage registara, adrese kako ih daje naslovna strana apr.gov.rs
 * (provereno 26.11.2026). Privredna društva, preduzetnici, fondacije i zadužbine,
 * ustanove kulture: nova pretraga `pretraga.apr.gov.rs/search`. Udruženja su i dalje
 * na staroj pretrazi `pretraga2.apr.gov.rs/unifiedentitysearch`. 🔴 Adresa
 * `pretraga.apr.gov.rs/unifiedentitysearch` (nov domen, stara putanja) ne postoji —
 * dugme „Otvori u APR-u" sa njom nije radilo. Pretraga ne prima matični broj kroz
 * adresu, pa admin ekran prikazuje MB za kopiranje (čl. 18 st. 1: Fondacija
 * proverava da podaci odgovaraju registru).
 */
export const APR_PRETRAGA_URL = "https://pretraga.apr.gov.rs/search";
export const APR_PRETRAGA_UDRUZENJA_URL = "https://pretraga2.apr.gov.rs/unifiedentitysearch";

/** Koja APR pretraga za pravni oblik pokrovitelja; zatečeni upis bez oblika ide na opštu. */
export function aprPretragaUrl(oblik: string | null | undefined): string {
  return oblik === "UDRUZENJE" ? APR_PRETRAGA_UDRUZENJA_URL : APR_PRETRAGA_URL;
}

// ─── Status pokrovitelja u registru (čl. 18 st. 1, čl. 29 st. 6; set 5.2.6) ────────────

/**
 * Status koji Fondacija beleži pri poređenju sa registrom (čl. 18 st. 1, set 5.2.6, odluka
 * vlasnika 02.12.2026). Samo za pravno lice i preduzetnika; gazdinstvo se ne poredi sa APR-om.
 *
 * 🔴 BRISAN_LIKVIDACIJA_STECAJ (jedna oznaka za brisan, u likvidaciji ili u stečaju; odluka
 * vlasnika 02.12.2026 — posledica je ista, pa je i izbor jedan): upis se odbija, a iz već odobrenog upisa ne ide nijedna
 * prijava (`statusZatvaraPokroviteljstvo`) — nema ko da zaključi ugovor ili raspolaganje bez
 * naknade može biti osporeno.
 * 🔴 PRIVREMENI_PREKID (preduzetnik koji je privremeno prekinuo obavljanje delatnosti): ugovor o
 * dobrima samo u kvoti iz čl. 29 st. 6 (`kvotaUPrekidu`). Razlog je to što se POEN beleži pri
 * zaključenju, pre predaje, a registar kaže da davalac ne radi — kvota smanjuje taj iznos.
 * Zatečen upis bez statusa (`null`) radi kao do sada (pravilo 11: bez retroaktivnog popunjavanja).
 */
export const STATUSI_U_REGISTRU = ["AKTIVAN", "PRIVREMENI_PREKID", "BRISAN_LIKVIDACIJA_STECAJ"] as const;
export type StatusURegistru = (typeof STATUSI_U_REGISTRU)[number];

/** Statusi sa kojima nema upisa ni prijave (čl. 18 st. 1). */
export const STATUSI_BEZ_POKROVITELJSTVA: readonly StatusURegistru[] = ["BRISAN_LIKVIDACIJA_STECAJ"];

export function jeStatusURegistru(v: unknown): v is StatusURegistru {
  return typeof v === "string" && (STATUSI_U_REGISTRU as readonly string[]).includes(v);
}

/** Da li zabeleženi status zatvara upis i svaku prijavu iz upisa (čl. 18 st. 1). */
export function statusZatvaraPokroviteljstvo(s: string | null | undefined): boolean {
  return !!s && (STATUSI_BEZ_POKROVITELJSTVA as readonly string[]).includes(s);
}

export const PORUKA_STATUS_ZATVARA =
  "Pokrovitelj je u registru brisan, u likvidaciji ili u stečaju, pa ne može biti upisan niti podneti prijavu pokroviteljstva.";

/** Čl. 29 st. 6 — najmanji zbir vrednosti vaučera davaoca u prekidu (isti kao najmanja vrednost ugovora). */
export const PREKID_MIN_VREDNOST_RSD = 10_000;
/** Čl. 29 st. 6 — najviša cena po jedinici kod davaoca u prekidu (jedan vaučer do te vrednosti). */
export const PREKID_MAX_CENA_RSD = 20_000;

/**
 * Čl. 29 st. 6 (set 5.2.6) — broj vaučera davaoca u prekidu delatnosti: NAJMANJI broj čija
 * je ukupna vrednost bar 10.000 dinara (cena 4.000 → 3 vaučera; cena od 10.000 do 20.000 → 1).
 * Cena preko 20.000 → `null` (takav ugovor nije moguć). Cenu i dalje određuje davalac iz
 * cenovnika — Fondacija je ne procenjuje (čl. 29 st. 2); kvota određuje samo broj vaučera.
 */
export function brojVauceraUPrekidu(cenaPoJedinici: number): number | null {
  if (!Number.isFinite(cenaPoJedinici) || cenaPoJedinici <= 0 || cenaPoJedinici > PREKID_MAX_CENA_RSD) return null;
  return Math.ceil(PREKID_MIN_VREDNOST_RSD / cenaPoJedinici);
}

/**
 * Provera obima ugovora prema statusu davaoca u registru (čl. 29 st. 3 i 6). Za davaoca u
 * prekidu broj vaučera mora biti tačno `brojVauceraUPrekidu(cena)`; za ostale važi najmanje
 * 10.000 dinara, a za prvi ugovor davaoca i najviše 50.000.
 */
export function obimPoStatusu(
  statusURegistru: string | null | undefined,
  brojVaucera: number,
  cenaPoJedinici: number,
  /** Davalac nema zaključen ugovor na koji bi se ovaj nastavio (čl. 29 st. 3 i 4). */
  prviUgovor: boolean,
): IshodProvere {
  if (statusURegistru === "PRIVREMENI_PREKID") {
    const n = brojVauceraUPrekidu(cenaPoJedinici);
    if (n === null)
      return {
        ok: false,
        razlog: `Davalac koji je privremeno prekinuo obavljanje delatnosti daje vaučere čija cena po jedinici nije veća od ${PREKID_MAX_CENA_RSD.toLocaleString("sr-RS")} dinara.`,
      };
    if (brojVaucera !== n)
      return {
        ok: false,
        razlog: `Davalac koji je privremeno prekinuo obavljanje delatnosti daje najmanji broj vaučera čija je vrednost bar ${PREKID_MIN_VREDNOST_RSD.toLocaleString("sr-RS")} dinara; za ovu cenu to je ${n}.`,
      };
    return { ok: true };
  }
  if (!uGranicamaVrednosti(vrednostUgovora(brojVaucera, cenaPoJedinici), prviUgovor))
    return {
      ok: false,
      razlog: prviUgovor
        ? "Vrednost prvog ugovora (broj vaučera × cena) mora biti između 10.000 i 50.000 dinara."
        : PORUKA_NAJMANJA_VREDNOST,
    };
  return { ok: true };
}

// ─── Odnos podnosioca prema davaocu (čl. 16 st. 2 t. 4, čl. 17) ───────────────────────

export const ODNOSI_FIRME = ["ZASTUPNIK", "PREDUZETNIK", "VLASNIK", "JEDAN_OD_VLASNIKA", "STVARNI_VLASNIK", "OVLASCENO_LICE"] as const;
export const ODNOSI_GAZDINSTVA = ["NOSILAC_GAZDINSTVA"] as const;
export type OdnosPremaDavaocu = (typeof ODNOSI_FIRME)[number] | (typeof ODNOSI_GAZDINSTVA)[number];

/**
 * Kako se odnos upisuje u ugovor i u `zastupnikFunkcija` (snimljen tekst ugovora
 * je na srpskom, kao i ostatak ugovora).
 */
export const ODNOS_U_UGOVORU: Record<OdnosPremaDavaocu, string> = {
  ZASTUPNIK: "zakonski zastupnik",
  PREDUZETNIK: "preduzetnik",
  VLASNIK: "vlasnik",
  JEDAN_OD_VLASNIKA: "jedan od vlasnika",
  STVARNI_VLASNIK: "stvarni vlasnik",
  OVLASCENO_LICE: "lice ovlašćeno od nadležnog organa",
  NOSILAC_GAZDINSTVA: "nosilac registrovanog poljoprivrednog gazdinstva",
};

/**
 * Funkcija upisana uz ime nosioca gazdinstva (ugovor, evidencija). Nosilac gazdinstva
 * nije zastupnik pravnog lica — potpisuje u svoje ime.
 */
export const FUNKCIJA_NOSIOCA_GAZDINSTVA = ODNOS_U_UGOVORU.NOSILAC_GAZDINSTVA;

/**
 * Pravni oblik pokrovitelja (donacije čl. 16 st. 2 t. 1) — određuje samo koji odnos
 * podnosilac bira i koje izjave daje. 🔴 Ne utiče na obračun doprinosa: uvećan
 * koeficijent po pravnom obliku je ukinut (17.10.2026) i ne vraća se.
 */
export const PRAVNI_OBLICI = ["PRIVREDNO_DRUSTVO", "PREDUZETNIK", "UDRUZENJE", "ZADRUGA", "USTANOVA", "DRUGO_PRAVNO_LICE"] as const;
export type PravniOblik = (typeof PRAVNI_OBLICI)[number];

export function jePravniOblik(v: unknown): v is PravniOblik {
  return typeof v === "string" && (PRAVNI_OBLICI as readonly string[]).includes(v);
}

/** Odnosi po pravnom obliku: vlasnici samo kod društva, organ ovlašćuje kod ostalih. */
export const ODNOSI_PO_OBLIKU: Record<PravniOblik, readonly OdnosPremaDavaocu[]> = {
  PRIVREDNO_DRUSTVO: ["ZASTUPNIK", "VLASNIK", "JEDAN_OD_VLASNIKA", "STVARNI_VLASNIK"],
  PREDUZETNIK: ["PREDUZETNIK"],
  UDRUZENJE: ["ZASTUPNIK", "OVLASCENO_LICE"],
  ZADRUGA: ["ZASTUPNIK", "OVLASCENO_LICE"],
  USTANOVA: ["ZASTUPNIK", "OVLASCENO_LICE"],
  DRUGO_PRAVNO_LICE: ["ZASTUPNIK", "OVLASCENO_LICE"],
};

/**
 * Članski oblici (čl. 17 st. 1): kod udruženja i zadruge podnosioca, i kad je
 * zakonski zastupnik, ovlašćuje nadležni organ — time pokrovitelj sam bira u čiji
 * zapis ide doprinos, a Fondacija ništa ne raspoređuje.
 */
export function jeClanskiOblik(oblik: PravniOblik | null | undefined): boolean {
  return oblik === "UDRUZENJE" || oblik === "ZADRUGA";
}

/** Kod oblika bez vlasnika podnosilac obaveštava organe i članove, ne vlasnike. */
export function obavestavaOrgane(oblik: PravniOblik | null | undefined): boolean {
  return oblik === "UDRUZENJE" || oblik === "ZADRUGA" || oblik === "USTANOVA" || oblik === "DRUGO_PRAVNO_LICE";
}

/**
 * Koji su odnosi dozvoljeni: gazdinstvo — samo nosilac; pravno lice — po pravnom
 * obliku, kad je poznat (zatečeni upisi ga nemaju, pa važi ceo spisak firme).
 */
export function odnosDozvoljen(vrstaDavaoca: VrstaDavaoca, odnos: unknown, oblik?: PravniOblik | null): odnos is OdnosPremaDavaocu {
  const dozvoljeni: readonly string[] =
    vrstaDavaoca === "GAZDINSTVO" ? ODNOSI_GAZDINSTVA : oblik ? ODNOSI_PO_OBLIKU[oblik] : ODNOSI_FIRME;
  return typeof odnos === "string" && dozvoljeni.includes(odnos);
}

/**
 * Čl. 17 st. 1 — podnosilac koji nije zakonski zastupnik ni preduzetnik izjavljuje
 * da je ovlašćen da u ime davaoca zaključi ugovor. Nosilac gazdinstva potpisuje u
 * svoje ime, pa izjavu ne daje. Kod udruženja i zadruge izjavu o ovlašćenju organa
 * daje i zakonski zastupnik (donacije čl. 17 st. 1).
 */
export function trebaIzjavaOvlascenja(odnos: OdnosPremaDavaocu, oblik?: PravniOblik | null): boolean {
  if (jeClanskiOblik(oblik)) return true;
  return odnos !== "ZASTUPNIK" && odnos !== "PREDUZETNIK" && odnos !== "NOSILAC_GAZDINSTVA";
}

// ─── Vrednost i kvote (čl. 29) ───────────────────────────────────────────────

/** Čl. 29 st. 1 — vrednost = broj vaučera × cena po jedinici, na dve decimale. */
export function vrednostUgovora(brojVaucera: number, cenaPoJedinici: number): number {
  return Math.round(brojVaucera * cenaPoJedinici * 100) / 100;
}

// 🔴 Cena je UVEK iz cenovnika davaoca, i za poljoprivredni proizvod (odluka vlasnika 23.12.2026:
// STIPS bilten se za pokroviteljstvo ukida). Bilten ostaje samo za program raspodele hrane i lanac
// (`protokol/lanac.ts`). Kolone `stips*` nose zatečene ugovore i ne pišu se.

const PORUKA_NAJMANJA_VREDNOST = "Vrednost ugovora (broj vaučera × cena) mora biti najmanje 10.000 dinara.";

/** Čl. 29 st. 3 — svaki ugovor najmanje 10.000 RSD, a prvi ugovor davaoca najviše 50.000 RSD. */
export function uGranicamaVrednosti(vrednostRsd: number, prviUgovor: boolean): boolean {
  return (
    Number.isFinite(vrednostRsd) &&
    vrednostRsd >= MIN_VREDNOST_UGOVORA_RSD &&
    vrednostRsd <= (prviUgovor ? MAX_VREDNOST_PRVOG_UGOVORA_RSD : TEHNICKI_MAX_VREDNOST_RSD)
  );
}

export type PrethodniUgovor = {
  brojVaucera: number;
  iskorisceno: number;
  vaziDo: Date | null;
};

export type IshodProvere = { ok: true } | { ok: false; razlog: string };

/**
 * Čl. 29 st. 4 i čl. 35 st. 5 — sme li davalac (po matičnom broju, odnosno broju
 * gazdinstva) da podnese novu prijavu.
 *
 * Davalac na listi zabrane ne podnosi prijavu dok ga Fondacija sa liste ne skine
 * (čl. 35 st. 5). Prijava u toku (na pregledu ili čeka potpis) zatvara novu.
 * Prethodni potpisani ugovor dozvoljava novu prijavu kada je iskorišćeno najmanje
 * polovina njegovih vaučera, ili kada je Fondacija odlukom dozvolila naredni ugovor.
 *
 * 🔴 Istek roka važenja više NE otvara naredni ugovor (set 4.8.4, N2-M6): inače bi
 * davalac svake godine zaključio ugovor po sopstvenom cenovniku, bez ijednog
 * iskorišćenog vaučera, a POEN podnosioca bi ostajao. Rok važenja i dalje ograničava
 * obavezu davaoca.
 */
export function smeNoviUgovor(u: {
  uToku: boolean;
  prethodni: (PrethodniUgovor & { naredniDozvoljen?: boolean }) | null;
  /** Da li je davalac na listi zabrane (aktivan red `ZabranaDavaoca`). */
  naListiZabrane: boolean;
  sada: Date;
}): IshodProvere {
  if (u.naListiZabrane)
    return {
      ok: false,
      razlog: "Davalac je na listi zabrane posle raskida ugovora i ne može zaključiti nov ugovor dok ga Fondacija sa liste ne skine.",
    };
  if (u.uToku)
    return { ok: false, razlog: "Za ovog davaoca već postoji prijava u toku." };
  const p = u.prethodni;
  if (!p) return { ok: true };
  if (p.naredniDozvoljen) return { ok: true };
  if (p.brojVaucera > 0 && p.iskorisceno / p.brojVaucera >= UDEO_ISKORISCENIH_ZA_NAREDNI) return { ok: true };
  return {
    ok: false,
    razlog: "Naredni ugovor je moguć kada je iskorišćeno najmanje polovina vaučera prethodnog ugovora, ili kada ga Fondacija odlukom dozvoli.",
  };
}

/**
 * Čl. 35 st. 2 — koji vaučeri raskinutog ugovora ulaze u raskid: svaki koji do
 * raskida nije iskorišćen, bez obzira na to da li je uzet. Vaučer o kome je
 * prigovor (označen kao iskorišćen iako dobro nije predato, nabavke čl. 34 st. 5)
 * ulazi i kada je označen kao iskorišćen. Već ranije otpisan (NEIZVRSEN) ne ulazi.
 */
export function ulaziURaskid(v: { id: string; status: string }, vaucerPrigovoraId: string): boolean {
  if (v.status === "NEIZVRSEN") return false;
  if (v.status === "ISKORISCEN") return v.id === vaucerPrigovoraId;
  return true;
}

/**
 * Stanje evidencije doprinosa po ugovoru (set 5.1.2, donacije čl. 33 st. 1): zaključenjem se
 * doprinos BELEŽI (`cekaPeriod`), a evidentira u narednom obračunskom periodu (`emisijaTxId`).
 * `U_TOKU` — noćni obračun je preuzeo red, a emisija još nije upisana. Ugovor bez POEN-a
 * (zatečeni, odnosno nula) je `EVIDENTIRAN` — nema šta da se poništi ni otpiše.
 * Raskid zabeleženog poništava bez otpisa; raskid evidentiranog otpisuje (čl. 35 st. 2).
 */
export function stanjeEvidencijeDobra(u: {
  cekaPeriod: boolean;
  emisijaTxId: string | null;
  poenEvidentirano: number | null;
}): "ZABELEZEN" | "U_TOKU" | "EVIDENTIRAN" {
  if (u.emisijaTxId) return "EVIDENTIRAN";
  if (u.cekaPeriod) return "ZABELEZEN";
  return (u.poenEvidentirano ?? 0) > 0 ? "U_TOKU" : "EVIDENTIRAN";
}

/** Čl. 35 st. 2 — ukupan otpis pri raskidu: otpis po vaučeru × broj vaučera koji ulaze u raskid. */
export function otpisPriRaskidu(poenEvidentirano: number, brojVaucera: number, uRaskidu: number): number {
  return otpisPoVauceru(poenEvidentirano, brojVaucera) * Math.max(0, uRaskidu);
}

// ─── Koeficijent i broj POEN-a (čl. 33, nabavke čl. 31) ─────────────────────

/**
 * Čl. 33 st. 2 — koeficijent evidencije pokroviteljstva dobrima (čl. 22 st. 2):
 * 1,00, osim hrane (čl. 22 st. 4). Ne zavisi od novčanog kumulativa ni od pravnog oblika
 * davaoca, jer vrednost dobara utvrđuje davalac iz sopstvenog cenovnika (čl. 29). Od
 * 18.12.2026 (odluka vlasnika „donacije 1:1“) i novac ide 1:1 (`donacija-pravila.ts`), a
 * nivoa pokrovitelja nema; hrana ostaje po koeficijentu hrane.
 */
export const KOEFICIJENT_DOBARA = 1.0;

/** Čl. 33 st. 2 — broj evidentiranih POEN-a = vrednost × koeficijent (ceo broj). */
export function poenZaUgovor(vrednostRsd: number, koeficijent: number): number {
  return Math.round(vrednostRsd * koeficijent);
}

/**
 * Nabavke čl. 31 st. 1 (O-8) — broj POEN-a po vaučeru: upis BEZ uvećanja po
 * koeficijentu (koeficijent 1,00), podeljen brojem vaučera.
 */
export const KOEFICIJENT_RASPODELE = 1.0;
/**
 * Set 5.0.2 (nabavke čl. 31 st. 1) — kad je predmet hrana, broj POEN-a po vaučeru obuhvata
 * koeficijent hrane po poreklu (`hrana-pravila.ts`); za ostala dobra ostaje bez
 * uvećanja.
 */
/** Tekst porekla u ugovoru (čl. 22 st. 5: Fondacija ga utvrđuje i upisuje u ugovor). Bez koeficijenta. */
export const HRANA_U_UGOVORU: { vrsta: Record<VrstaHrane, string>; kategorija: Record<Kategorija, string> } = {
  vrsta: {
    MESO: "meso", MLEKO: "mleko i mlečni proizvodi", JAJA: "jaja", VOCE: "voće", POVRCE: "povrće",
    ZITARICE: "žitarice", MED: "med", PRERADJEVINE: "prerađevine", FABRICKA: "industrijski prerađena hrana",
  },
  kategorija: {
    DOMACE: "domaća proizvodnja", PORODICNA_FARMA: "porodična farma",
    INDUSTRIJSKO: "industrijska proizvodnja", FABRICKA: "industrijski prerađena hrana",
  },
};

export function koeficijentZaUgovor(koeficijentHraneIliNull: number | null): number {
  return koeficijentHraneIliNull ?? KOEFICIJENT_DOBARA;
}
export function poenaPoVauceru(vrednostRsd: number, brojVaucera: number, koeficijentHraneIliNull: number | null = null): number {
  if (koeficijentHraneIliNull != null) return poenaPoVauceruHrane(vrednostRsd, koeficijentHraneIliNull, brojVaucera);
  if (!Number.isInteger(brojVaucera) || brojVaucera <= 0) return 0;
  return Math.round((vrednostRsd * KOEFICIJENT_RASPODELE) / brojVaucera);
}

/**
 * Donacije čl. 35 st. 2 — otpis po vaučeru: broj POEN-a evidentiran po ugovoru
 * (snimak), podeljen brojem vaučera.
 */
export function otpisPoVauceru(poenEvidentirano: number, brojVaucera: number): number {
  if (!Number.isInteger(brojVaucera) || brojVaucera <= 0) return 0;
  return Math.round(poenEvidentirano / brojVaucera);
}

// ─── Rok važenja ──────────────────────────────────────────────────────────────

/** Rok važenja vaučera: `meseci` od izdavanja (potpisa ugovora). */
export function vaziDoOd(izdato: Date, meseci: number = ROK_VAZENJA_MESECI): Date {
  const d = new Date(izdato);
  d.setMonth(d.getMonth() + meseci);
  return d;
}

// ─── Uzimanje vaučera (nabavke čl. 30, 32, 33) ────────────────────────────

/**
 * Nabavke čl. 30 i 33 — sme li korisnik da uzme vaučer:
 *  - korisnik sa aktivnim nalogom, i kad nije u Kolu (set 5.2.1, odluka
 *    vlasnika 29.11.2026: vaučer uzima ko ima dovoljno POEN-a; uslov potvrđene
 *    stvarnosti iz čl. 4 nabavki za vaučere više ne važi);
 *  - nije podnosilac prijave tog davaoca (donacije čl. 36; povezanost se ne može
 *    proveriti iz evidencije, pa se uz to traži izričita izjava);
 *  - dao je izjavu o nepovezanosti (čl. 33 st. 1) — bez nje se vaučer ne može uzeti.
 *    🔴 Pristanak na prikaz zapisa o poništenju uz pseudonim se NE traži (set 5.3.1,
 *    odluka vlasnika 07.12.2026): zapis se prikazuje kao svaki drugi (čl. 33 st. 2);
 *  - nema već dva uzeta, a neiskorišćena vaučera (čl. 30 st. 2);
 *  - nema već uzet, a neiskorišćen vaučer iz ISTOG ugovora (čl. 30 st. 3);
 *  - ima dovoljno raspoloživih POEN-a (čl. 33 st. 4) — zapis ne ide u minus.
 *
 * Servis istu proveru ponavlja UNUTAR transakcije, nad zaključanim zapisom.
 */
export function smeUzetiVaucer(u: UcesnikProvera & {
  userId: string;
  podnosilacId: string;
  izjavaNepovezan: boolean;
  aktivnihVaucera: number;
  aktivnihIzUgovora: number;
  raspolozivo: number;
  poenaPoVauceru: number;
}): IshodProvere {
  if (u.userId === u.podnosilacId)
    return { ok: false, razlog: "Podnosilac prijave ne uzima vaučere svog davaoca." };
  if (u.deaktiviranAt || u.status !== "ACTIVE")
    return { ok: false, razlog: "Vaučer uzimaju korisnici sa aktivnim nalogom." };
  if (!u.izjavaNepovezan)
    return { ok: false, razlog: "Potrebna je izjava da nisi povezano lice sa davaocem." };
  if (u.aktivnihVaucera >= MAX_AKTIVNIH_VAUCERA_PO_CLANU)
    return { ok: false, razlog: "Istovremeno možeš imati najviše dva neiskorišćena vaučera." };
  if (u.aktivnihIzUgovora >= MAX_AKTIVNIH_IZ_UGOVORA)
    return {
      ok: false,
      razlog: "Iz ovog ugovora već imaš neiskorišćen vaučer. Sledeći možeš da uzmeš kad ga iskoristiš.",
    };
  if (!(u.poenaPoVauceru > 0) || u.raspolozivo < u.poenaPoVauceru)
    return { ok: false, razlog: "Nemaš dovoljno POENA za ovaj vaučer." };
  return { ok: true };
}

// ─── Stanje vaučera za davaoca ────────────────────────────────────────────────

/**
 * Stanje vaučera koje davalac vidi kad unese ili skenira kod. Uz stanje davalac
 * vidi opis, rok važenja i PSEUDONIM imaoca (nabavke čl. 34 st. 1) — i ništa
 * drugo o imaocu.
 *
 * POEN je poništen već pri uzimanju (nabavke čl. 33 st. 4), pa stanja „ne može se
 * realizovati" nema: uzet vaučer u roku važi. `NE_VAZI` = vaučer niko nije uzeo
 * ili je prestao zbog raskida ugovora.
 */
export type StanjeZaDavaoca = "VAZI" | "ISKORISCEN" | "ISTEKAO" | "NE_VAZI" | "NEPOZNAT";

export function stanjeZaDavaoca(v: {
  status: string;
  vaziDo: Date | null;
  sada: Date;
} | null): StanjeZaDavaoca {
  if (!v) return "NEPOZNAT";
  if (v.status === "ISKORISCEN") return "ISKORISCEN";
  if (v.status === "ISTEKAO") return "ISTEKAO";
  if (v.status !== "DODELJEN") return "NE_VAZI";
  if (v.vaziDo && v.vaziDo.getTime() <= v.sada.getTime()) return "ISTEKAO";
  return "VAZI";
}

/** Kod vaučera: velika slova i cifre, bez razmaka i crtica — za poređenje unosa. */
export function normalizujKod(kod: unknown): string {
  return typeof kod === "string" ? kod.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
}

// ─── Zaposleni davaoca (donacije čl. 32 st. 3, nabavke čl. 34 st. 1) ───────

/**
 * Ko sme da potvrdi vaučer: podnosilac prijave ugovora ILI njegov aktivan
 * zaposleni — i niko drugi. Ovlašćenje je vezano za podnosioca (sve njegove
 * ugovore), ne za pojedinačan ugovor.
 *
 * 🔴 Zaposleni ne stiče nijedno drugo ovlašćenje u vezi sa ugovorom: ne vidi
 * ugovor, POEN ni dokaz cene i ne određuje druge zaposlene. Ova provera je JEDINO
 * mesto gde se zaposlenom nešto otvara.
 */
export type OvlascenjeZaVaucer = "PODNOSILAC" | "ZAPOSLENI" | null;

export function ovlascenjeZaVaucer(p: {
  korisnikId: string;
  podnosilacId: string;
  /** Da li korisnik ima aktivno (neopozvano) ovlašćenje kod tog podnosioca i nalog koji ispunjava uslove. */
  aktivanZaposleni: boolean;
}): OvlascenjeZaVaucer {
  if (!p.korisnikId || !p.podnosilacId) return null;
  if (p.korisnikId === p.podnosilacId) return "PODNOSILAC";
  return p.aktivanZaposleni ? "ZAPOSLENI" : null;
}

/** Nalog koji se određuje za zaposlenog davaoca. */
export interface NalogZaposlenog {
  id: string;
  status: string;
  deaktiviranAt: Date | null;
  /** Verifikovan korisnik (donacije čl. 32 st. 3). */
  verified: boolean;
}

/**
 * Zaposleni može biti samo VERIFIKOVAN korisnik sa AKTIVNIM nalogom,
 * različit od podnosioca (donacije čl. 32 st. 3). Isti uslov važi i pri
 * određivanju i pri svakoj proveri i potvrdi — nalog koji je u međuvremenu
 * suspendovan, ugašen ili izgubio potvrdu ne potvrđuje.
 */
export function smeBitiZaposleni(n: NalogZaposlenog, davalacUserId: string): IshodProvere {
  if (n.id === davalacUserId) return { ok: false, razlog: "Ne možeš odrediti sebe." };
  if (n.deaktiviranAt || n.status !== "ACTIVE")
    return { ok: false, razlog: "Vaučere u ime davaoca potvrđuje samo korisnik sa aktivnim nalogom." };
  if (!n.verified)
    return { ok: false, razlog: "Vaučere u ime davaoca potvrđuje samo onaj ko je u Kolu." };
  return { ok: true };
}

// ─── Jednokratni kod za potpis (čl. 32 st. 1) ───────────────────────────────

export type StanjeKoda = { hash: string | null; istice: Date | null; pokusaja: number };

/**
 * Da li se uneti kod uopšte sme proveravati: kod je poslat, nije istekao i nije
 * potrošen broj pokušaja. Heš se poredi u servisu (crypto nije za pretraživač).
 */
export function kodSmeDaSeProveri(k: StanjeKoda, sada: Date): IshodProvere {
  if (!k.hash || !k.istice) return { ok: false, razlog: "Prvo zatraži kod za potpis." };
  if (k.pokusaja >= POTPIS_KOD_MAX_POKUSAJA)
    return { ok: false, razlog: "Previše pogrešnih pokušaja. Zatraži novi kod." };
  if (k.istice.getTime() <= sada.getTime()) return { ok: false, razlog: "Kod je istekao. Zatraži novi kod." };
  return { ok: true };
}

/** Unos koda: tačno šest cifara (razmaci se zanemaruju). */
export function ocistiKodPotpisa(unos: unknown): string | null {
  const s = typeof unos === "string" ? unos.replace(/\s/g, "") : "";
  return new RegExp(`^\\d{${POTPIS_KOD_CIFARA}}$`).test(s) ? s : null;
}

/**
 * Tri potvrde pre potpisa (čl. 32 st. 1): ugovor je pročitan, podnosilac je
 * ovlašćen da ga zaključi i saglasan je da se ugovor zaključuje potvrdom na platformi.
 */
export function potvrdePotpisaOk(p: { procitao: unknown; ovlascen: unknown; saglasan: unknown }): boolean {
  return p.procitao === true && p.ovlascen === true && p.saglasan === true;
}

// ─── Prijava (čl. 28) ────────────────────────────────────────────────────────

export type VrstaDavaoca = "FIRMA" | "GAZDINSTVO";

/**
 * Prijava iz odobrenog upisa (čl. 28 st. 2 i 3): samo dobro — opis,
 * broj vaučera, cena, mesto i adresa predaje i izjava o propisima. Podaci o davaocu,
 * odnos, kontakt, izjava o ovlašćenju i potvrda o evidentiranju su u UPISU (čl. 16)
 * i u ugovor ulaze kao njegov snimak.
 */
export type PredmetPrijaveDobra = {
  vrsta: "DOBRO" | "USLUGA";
  opis: string;
  brojVaucera: number;
  /** Uvek u dinarima. */
  cenaPoJedinici: number;
  /** Cena iz cenovnika i valuta davaoca; kod davaoca iz Srbije isto što i `cenaPoJedinici`. */
  cenaUValuti: number;
  valuta: Valuta;
  vrednostRsd: number;
  rokVazenjaMeseci: number;
  adresaPredaje: string;
  /**
   * Set 5.0.6 — dodatna mesta predaje, odnosno pružanja (čl. 28 st. 2 t. 5), posle prvog.
   * Naselje je već razrešila ruta (`razresiNaselje`); ovde se proverava adresa i ponavljanje.
   */
  dodatnaMestaPredaje: { mesto: string; adresa: string }[];
  /**
   * Tačne tačke mesta predaje na mapi, paralelno sa prvim i dodatnim mestima (`null` = centar
   * naselja). Nisu obavezne.
   */
  tackePredaje: (TackaMesta | null)[];
  /**
   * Set 5.0.7 — kad je predmet hrana (čl. 28 st. 2 t. 6): odgovori davaoca i kategorija i
   * koeficijent koje sistem iz njih izvodi (čl. 22 st. 4–8). 🔴 Davalac ih ne bira i ne vidi;
   * Fondacija ih utvrđuje prihvatanjem prijave (čl. 22 st. 5). `null` = nije hrana.
   */
  hrana: { odgovori: OdgovoriHrane; kategorija: Kategorija; koeficijent: number } | null;
};

const MIN_OPIS = 10;
const MAX_OPIS = 500;
const MIN_ADRESA = 3;
const MAX_ADRESA = 200;
const MAX_EMAIL = 200;

/** BPG — broj poljoprivrednog gazdinstva: dvanaest cifara. */
export function ocistiBpgDavaoca(unos: unknown): string | null {
  const s = typeof unos === "string" ? unos.replace(/\s/g, "") : "";
  return /^\d{12}$/.test(s) ? s : null;
}

/** Adresa elektronske pošte za kontakt sa davaocem. */
export function ocistiKontaktEmail(unos: unknown): string | null {
  const s = typeof unos === "string" ? unos.trim().toLowerCase() : "";
  if (!s || s.length > MAX_EMAIL) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : null;
}

/** Broj telefona za kontakt: cifre, razmaci, „+", „/", „-" i zagrade; 6–15 cifara. */
export function ocistiKontaktTelefon(unos: unknown): string | null {
  const s = typeof unos === "string" ? unos.trim().replace(/\s+/g, " ") : "";
  if (!/^\+?[\d\s/()-]+$/.test(s)) return null;
  const cifara = s.replace(/\D/g, "").length;
  return cifara >= 6 && cifara <= 15 ? s : null;
}

const daJe = (v: unknown) => v === true || v === "true";

/**
 * Provera prijave (čl. 28 st. 2 i 3, čl. 29). Mesto (naselje) i fotografije
 * cenovnika proverava ruta — prvo kroz `razresiNaselje`, drugo kroz `proveriDokaze`.
 * Upis (čl. 16) i njegovu spremnost proverava servis (`upisSpremanZaPrijavu`).
 */
export function procitajPredmetDobra(
  b: Record<string, unknown>,
  /** Država registra davaoca — određuje valutu cene iz cenovnika. */
  drzava: DrzavaDavaoca = "RS",
): { ok: true; podaci: PredmetPrijaveDobra } | { ok: false; razlog: string } {
  const tekst = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
  const vrsta = b.vrsta === "DOBRO" || b.vrsta === "USLUGA" ? b.vrsta : null;
  if (!vrsta) return { ok: false, razlog: "Izaberi da li se daje dobro." };

  const opis = tekst(b.opis);
  if (opis.length < MIN_OPIS || opis.length > MAX_OPIS)
    return { ok: false, razlog: "Opiši tačno dobro (od 10 do 500 znakova)." };

  const brojVaucera = Number(b.brojVaucera);
  if (!Number.isInteger(brojVaucera) || brojVaucera < 1 || brojVaucera > MAX_VAUCERA_PO_UGOVORU)
    return { ok: false, razlog: `Broj vaučera mora biti ceo broj između 1 i ${MAX_VAUCERA_PO_UGOVORU.toLocaleString("sr-RS")}.` };

  const valuta = VALUTA_DAVAOCA[drzava];
  const cenaUValuti = Number(b.cenaPoJedinici);
  const cenaPoJedinici = uDinare(cenaUValuti, valuta);
  if (!Number.isFinite(cenaUValuti) || cenaUValuti <= 0 || Math.abs(Math.round(cenaUValuti * 100) - cenaUValuti * 100) > 1e-6)
    return { ok: false, razlog: "Cena po jedinici mora biti pozitivan iznos, najviše na dve decimale." };

  const vrednostRsd = vrednostUgovora(brojVaucera, cenaPoJedinici);
  // Gornja granica prvog ugovora traži podatak o ranijim ugovorima, pa je proverava `obimPoStatusu`.
  if (vrednostRsd > TEHNICKI_MAX_VREDNOST_RSD)
    return { ok: false, razlog: "Vrednost ugovora je prevelika. Proveri broj vaučera i cenu." };
  if (!uGranicamaVrednosti(vrednostRsd, false)) return { ok: false, razlog: PORUKA_NAJMANJA_VREDNOST };

  // Čl. 28 st. 2 t. 5 — mesto i adresa predaje, odnosno pružanja (mesto proverava ruta).
  const adresa = tekst(b.adresaPredaje);
  if (adresa.length < MIN_ADRESA || adresa.length > MAX_ADRESA)
    return { ok: false, razlog: "Upiši adresu predaje, odnosno pružanja." };

  // Set 5.0.6 — više mesta predaje, odnosno pružanja: svako sa adresom, bez ponavljanja.
  const dodatnaMestaPredaje: { mesto: string; adresa: string }[] = [];
  const unosMesta = Array.isArray(b.dodatnaMestaPredaje) ? b.dodatnaMestaPredaje : [];
  if (unosMesta.length > MAX_MESTA_PREDAJE - 1)
    return { ok: false, razlog: `Navedi najviše ${MAX_MESTA_PREDAJE} mesta predaje, odnosno pružanja.` };
  const vidjeno = new Set([`${tekst(b.mesto)}|${adresa}`.toLowerCase()]);
  for (const m of unosMesta as { mesto?: unknown; adresa?: unknown }[]) {
    const mesto = tekst(m?.mesto);
    const adr = tekst(m?.adresa);
    if (!mesto) return { ok: false, razlog: "Izaberi mesto iz spiska za svako dodatno mesto." };
    if (adr.length < MIN_ADRESA || adr.length > MAX_ADRESA)
      return { ok: false, razlog: "Upiši adresu za svako dodatno mesto predaje, odnosno pružanja." };
    const kljuc = `${mesto}|${adr}`.toLowerCase();
    if (vidjeno.has(kljuc)) return { ok: false, razlog: "Isto mesto i adresa su navedeni dvaput." };
    vidjeno.add(kljuc);
    dodatnaMestaPredaje.push({ mesto, adresa: adr });
  }

  const mestaZaTacke = [tekst(b.mesto), ...dodatnaMestaPredaje.map((m) => m.mesto)];
  const tackePredaje = procitajTackePredaje(b.tackePredaje, mestaZaTacke.length, (lat, lng, i) =>
    tackaUDrzavi(lat, lng, drzavaMesta(mestaZaTacke[i])));
  if (!tackePredaje) return { ok: false, razlog: "Tačka mesta predaje mora biti u državi izabranog mesta." };

  // Čl. 28 st. 3 — izjava o propisima.
  if (!daJe(b.izjavaPropisi))
    return { ok: false, razlog: "Potrebna je izjava da davalac ispunjava propise za promet tog dobra, odnosno pružanje te usluge." };

  // Set 5.0.2 — hrana: vrsta, poreklo, broj grla odnosno obim i izjava o poreklu
  // (čl. 22 st. 4–5, čl. 28 st. 2 t. 6 i st. 3). Hrana je samo DOBRO.
  let hrana: PredmetPrijaveDobra["hrana"] = null;
  if (daJe(b.jeHrana)) {
    if (vrsta !== "DOBRO") return { ok: false, razlog: "Hrana se prijavljuje kao dobro." };
    const o = procitajOdgovoreHrane(b);
    if (!o.ok) return o;
    if (!daJe(b.izjavaPodataka)) return { ok: false, razlog: "Potrebna je izjava da su podaci o proizvodnji tačni." };
    const { kategorija, koeficijent } = koeficijentIzOdgovora(o.odgovori);
    hrana = { odgovori: o.odgovori, kategorija, koeficijent };
  }

  return {
    ok: true,
    podaci: { vrsta, opis, brojVaucera, cenaPoJedinici, cenaUValuti, valuta, vrednostRsd, rokVazenjaMeseci: ROK_VAZENJA_MESECI, adresaPredaje: adresa, dodatnaMestaPredaje, tackePredaje, hrana },
  };
}

export type VrstaDokaza = "CENOVNIK";

/**
 * Provera priloženog dokaza (čl. 28 st. 2 t. 4): SAMO fotografija cenovnika iz koje se
 * vidi cena — najmanje jedna, za firmu i za gazdinstvo isto. Računi, javni izvori
 * cene i potvrda o upisu gazdinstva se ne traže.
 */
export function proveriDokaze(fajlovi: { vrsta: VrstaDokaza; tip: string; velicina: number }[]): IshodProvere {
  if (fajlovi.length > DOKAZ_MAX_FAJLOVA) return { ok: false, razlog: `Najviše ${DOKAZ_MAX_FAJLOVA} fotografija cenovnika.` };
  for (const f of fajlovi) {
    if (!DOKAZ_TIPOVI.includes(f.tip)) return { ok: false, razlog: "Fotografija cenovnika: JPG, PNG ili WebP." };
    if (f.velicina <= 0 || f.velicina > DOKAZ_MAX_BAJTOVA) return { ok: false, razlog: "Jedna fotografija može biti najviše 2 MB." };
  }
  if (!fajlovi.some((f) => f.vrsta === "CENOVNIK"))
    return { ok: false, razlog: "Priloži fotografiju cenovnika iz koje se vidi cena." };
  return { ok: true };
}

/**
 * Po čemu se davalac prepoznaje za kvotu (čl. 29 st. 4) i listu zabrane (čl. 35
 * st. 5): pravno lice i preduzetnik po matičnom broju, gazdinstvo po BPG.
 */
export function kljucDavaoca(p: { vrstaDavaoca: VrstaDavaoca; maticniBroj: string | null; bpg: string | null }):
  { maticniBroj: string } | { bpg: string } {
  return p.vrstaDavaoca === "GAZDINSTVO" ? { bpg: p.bpg ?? "" } : { maticniBroj: p.maticniBroj ?? "" };
}

// ─── Ugovor (čl. 31) ─────────────────────────────────────────────────────────

/**
 * Tekst ugovora o donaciji dobara (čl. 31 st. 2, čl. 32 st. 1).
 *
 * 🔴 Ugovor NE sadrži odredbe o POEN-u niti o evidentiranju POEN-a (čl. 31 st. 3,
 * O-3). Generiše se jednom, pri prihvatanju prijave, i SNIMA — ne generiše se
 * ponovo pri čitanju.
 */
export function generisiUgovorDobraTekst(p: {
  vrstaDavaoca?: VrstaDavaoca;
  naziv: string;
  pib: string | null;
  maticniBroj: string | null;
  adresaSedista: string | null;
  bpg?: string | null;
  zastupnikImePrezime: string;
  zastupnikFunkcija: string;
  odnosPremaDavaocu: OdnosPremaDavaocu;
  kontaktEmail: string;
  kontaktTelefon: string;
  vrsta: "DOBRO" | "USLUGA";
  opis: string;
  brojVaucera: number;
  /** Uvek u dinarima. */
  cenaPoJedinici: number;
  /** Davalac van Srbije: država registra i cena iz cenovnika u njegovoj valuti. */
  drzava?: DrzavaDavaoca;
  cenaUValuti?: number | null;
  vrednostRsd: number;
  mesto: string;
  adresaPredaje: string | null;
  /** Set 5.0.6 — dodatna mesta predaje, odnosno pružanja (paralelni nizovi). */
  dodatnaMestaPredaje?: string[];
  dodatneAdresePredaje?: string[];
  datum: Date;
  /** Set 5.0.5 — vrsta i poreklo hrane (čl. 22 st. 5); `null` = nije hrana. */
  hrana?: { vrsta: VrstaHrane; kategorija: Kategorija } | null;
}): string {
  const rsd = (n: number) => n.toLocaleString("sr-RS", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const gazdinstvo = p.vrstaDavaoca === "GAZDINSTVO";
  const drzava = p.drzava ?? "RS";
  const valuta = drzava === "RS" ? null : VALUTA_DAVAOCA[drzava];
  const uDrzavi = drzava === "RS" ? "" : `, ${NAZIV_DRZAVE[drzava]}`;
  const brojFirme = drzava === "RS"
    ? `matični broj ${p.maticniBroj ?? ""}, PIB ${p.pib ?? ""}`
    : `${oznakaBrojaFirme(drzava, p.maticniBroj)} ${p.maticniBroj ?? ""}`;
  const predmet = p.vrsta === "DOBRO" ? "dobro" : "uslugu";
  const predaja = p.vrsta === "DOBRO" ? "preda dobro" : "pruži uslugu";
  const mesta = mestaPredaje(p);
  // Jedno mesto: tekst kao pre seta 5.0.6. Više mesta: sva, uz izbor imaoca (nabavke čl. 32).
  const mestoClan =
    mesta.length > 1
      ? `Mesta i adrese predaje, odnosno pružanja: ${mesta.map(prikazMestaPredaje).join("; ")}. Imalac vaučer koristi na mestu koje sam izabere među navedenima.`
      : `Mesto i adresa predaje, odnosno pružanja: ${prikazMestaPredaje(mesta[0] ?? { mesto: p.mesto, adresa: p.adresaPredaje })}.`;
  const odnos = ODNOS_U_UGOVORU[p.odnosPremaDavaocu];
  const podnosilac = p.odnosPremaDavaocu === "ZASTUPNIK"
    ? `${p.zastupnikImePrezime}, ${odnos} (${p.zastupnikFunkcija})`
    : `${p.zastupnikImePrezime}, ${odnos}`;
  return [
    "UGOVOR O DONACIJI Dobara",
    "(ugovor u korist trećih lica)",
    "",
    `Zaključen dana ${p.datum.toLocaleDateString("sr-RS")} između:`,
    gazdinstvo
      ? `1) ${p.zastupnikImePrezime}, nosilac registrovanog poljoprivrednog gazdinstva „${p.naziv}", ` +
        `broj gazdinstva ${p.bpg ?? ""}${uDrzavi} (u daljem tekstu: Davalac), i`
      : `1) ${p.naziv}, sa sedištem na adresi ${p.adresaSedista ?? ""}${uDrzavi}, ${brojFirme}, ` +
        `koga zastupa ${podnosilac} (u daljem tekstu: Davalac), i`,
    `2) ${FONDACIJA} (u daljem tekstu: Fondacija).`,
    "",
    `Kontakt Davaoca: adresa elektronske pošte ${p.kontaktEmail}, telefon ${p.kontaktTelefon}.`,
    gazdinstvo
      ? `Ugovor u ime Davaoca zaključuje ${p.zastupnikImePrezime}, nosilac gazdinstva.`
      : `Ugovor u ime Davaoca zaključuje ${p.zastupnikImePrezime}; odnos prema Davaocu: ${odnos}.`,
    "",
    `Član 1. Davalac se obavezuje da bez naknade ${predaja} licima koja uzmu vaučer u raspodeli Fondacije, i to: ${p.opis}.` +
      (p.hrana
        ? ` Predmet je hrana (${HRANA_U_UGOVORU.vrsta[p.hrana.vrsta]}); poreklo, koje Fondacija utvrđuje prihvatanjem prijave na osnovu podataka Davaoca: ${HRANA_U_UGOVORU.kategorija[p.hrana.kategorija]}.`
        : ""),
    `Član 2. Davalac izdaje ${p.brojVaucera} vaučera; svaki vaučer glasi na ${p.vrsta === "DOBRO" ? "jedno tačno određeno dobro" : "jednu tačno određenu uslugu"} iz člana 1. ` +
      (valuta && p.cenaUValuti != null
        ? `Vrednost donacije iznosi ${rsd(p.vrednostRsd)} dinara (${p.brojVaucera} × ${rsd(p.cenaUValuti)} ${valuta.oznaka}, prema ceni koju Davalac primenjuje u prometu, po stalnom odnosu 1 ${valuta.oznaka} = ${valuta.uDinarima} dinara).`
        : `Vrednost donacije iznosi ${rsd(p.vrednostRsd)} dinara (${p.brojVaucera} × ${rsd(p.cenaPoJedinici)} dinara, prema ceni koju Davalac primenjuje u prometu).`),
    `Član 3. Vaučeri važe jednu godinu od izdavanja. ${mestoClan}`,
    // Član 2 i 4 po donacijama čl. 31 st. 2 t. 3 i 5 posle kruga 4 doktrine u aktima (19.12.2026);
    // član 6 ostaje ceo (odluka vlasnika za obrasce: deli odgovornost između strana).
    "Član 4. Donacija je dobrovoljna i bez naknade i Davalac njome ne stiče prednost u postupcima Fondacije.",
    `Član 5. Davalac se obavezuje da do isteka roka važenja vaučera drži dobra raspoloživa, odnosno obezbedi termine, i da ${predmet} da u istom kvalitetu kao drugim licima.`,
    "Član 6. Lice kome je vaučer izdat stiče sopstveno pravo da od Davaoca zahteva predaju dobra, odnosno pružanje usluge. Fondacija ne stiče svojinu ni državinu dobara, ne pruža usluge i ne odgovara za ispunjenje obaveze Davaoca. Za kvalitet, nedostatke i bezbednost Davalac odgovara imaocu vaučera neposredno.",
    "Član 7. Davalac se obavezuje da pri predaji dobra, odnosno pružanju usluge izda račun propisan za taj promet, kada je propisan.",
    "Član 8. Poreske obaveze koje proizlaze iz ove donacije snosi Davalac u skladu sa propisima. Fondacija ne pruža poreski savet.",
    "Član 9. Ugovor se zaključuje elektronskim putem na platformi KOLO. Podnosilac ga potpisuje pri podnošenju prijave, potvrdom na platformi i unosom jednokratnog koda dostavljenog na njegovu adresu elektronske pošte, a Fondacija ga potpisuje prihvatanjem prijave; ugovor je zaključen trenutkom prihvatanja. Tako zaključen ugovor punovažan je bez pečata i svojeručnog potpisa. Platforma beleži vreme zaključenja i kontrolni broj teksta i dostavlja Davaocu primerak ugovora za štampu.",
    "",
    gazdinstvo
      ? `Potvrdom na platformi ${p.zastupnikImePrezime} potvrđuje da je nosilac navedenog gazdinstva i da prihvata uslove ugovora.`
      : `Potvrdom na platformi ${p.zastupnikImePrezime} potvrđuje svoje ovlašćenje da u ime Davaoca zaključi ovaj ugovor i da prihvata uslove ugovora.`,
  ].join("\n");
}

// ─── Rang-lista pokrovitelja, deo „Dobra" (čl. 25 st. 1) ────────────

export type StavkaRangListeDobara = { naziv: string; logoUrl: string | null; vrednostRsd: number };

/**
 * Drugi deo rang-liste pokrovitelja (čl. 25 st. 1): zbir vrednosti potpisanih
 * ugovora o pokroviteljstvu dobrima po davaocu (pravno lice i
 * preduzetnik po matičnom broju, gazdinstvo po broju gazdinstva), od većeg ka
 * manjem. Naziv je onaj iz najnovijeg ugovora; gazdinstvo se prikazuje nazivom
 * gazdinstva.
 *
 * Uz naziv ide logotip iz najnovijeg potpisanog ugovora koji ga ima (čl. 26 st. 2).
 *
 * 🔴 Izlaz nosi SAMO naziv, logotip i iznos u dinarima — nikad broj POEN-a, matični
 * broj, PIB, BPG, adresu ni podnosioca (čl. 25 st. 2), ni vezu ka internet
 * stranici (logotip ostaje bez veze ka sajtu pokrovitelja, odluka vlasnika 09.12.2026).
 */
export function rangListaDobara(
  ugovori: { drzava?: string; vrstaDavaoca: VrstaDavaoca; maticniBroj: string | null; bpg: string | null; naziv: string; logoUrl?: string | null; vrednostRsd: number; potpisanoAt: Date | null }[],
): StavkaRangListeDobara[] {
  const zbir = new Map<string, { naziv: string; logoUrl: string | null; vrednostRsd: number; poslednji: number; poslednjiLogo: number }>();
  for (const u of ugovori) {
    if (!u.potpisanoAt) continue;
    const k = u.vrstaDavaoca === "GAZDINSTVO" ? `${u.drzava ?? "RS"}:G:${u.bpg ?? u.naziv}` : `${u.drzava ?? "RS"}:F:${u.maticniBroj ?? u.naziv}`;
    const t = u.potpisanoAt.getTime();
    const logo = u.logoUrl ?? null;
    const s = zbir.get(k);
    if (!s) zbir.set(k, { naziv: u.naziv, logoUrl: logo, vrednostRsd: u.vrednostRsd, poslednji: t, poslednjiLogo: logo ? t : -Infinity });
    else {
      s.vrednostRsd = Math.round((s.vrednostRsd + u.vrednostRsd) * 100) / 100;
      if (t > s.poslednji) { s.naziv = u.naziv; s.poslednji = t; }
      if (logo && t > s.poslednjiLogo) { s.logoUrl = logo; s.poslednjiLogo = t; }
    }
  }
  return [...zbir.values()]
    .sort((a, b) => b.vrednostRsd - a.vrednostRsd || a.naziv.localeCompare(b.naziv, "sr"))
    .map(({ naziv, logoUrl, vrednostRsd }) => ({ naziv, logoUrl, vrednostRsd }));
}

// ─── Potvrda o predaji bez naknade (odluka vlasnika 20.10.2026) ──────────────
//
// Davalac realizaciju ne kuca na kasi: vaučer iz Glave IV nije vaučer u smislu
// Zakona o PDV (imalac ništa ne plaća), predaja je promet bez naknade, pa se ne
// izdaje ni fiskalni račun ni e-faktura. Realizaciju u svojim knjigama zatvara
// potvrdom o predaji sa platforme. 🔴 Potvrda ne pominje POEN ni „fiskalni",
// „kasa", „plaćeno", „način plaćanja" — brana `potvrda-predaje-izvor.test.ts`.

/** Mesec potvrde iz parametra `YYYY-MM` (vraća isti ključ); neispravan unos → null. */
export function procitajMesec(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{4})-(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const mesec = Number(m[2]);
  return mesec >= 1 && mesec <= 12 ? `${m[1]}-${m[2]}` : null;
}

/**
 * Ključ meseca `YYYY-MM` za datum, po beogradskom vremenu — isti na serveru (UTC)
 * i u pretraživaču, pa vaučer iskorišćen u ponoć poslednjeg dana ne prelazi u
 * drugi mesec zavisno od toga ko računa.
 */
export function kljucMeseca(d: Date): string {
  const delovi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade", year: "numeric", month: "2-digit" }).formatToParts(d);
  const g = delovi.find((x) => x.type === "year")?.value ?? "";
  const m = delovi.find((x) => x.type === "month")?.value ?? "";
  return `${g}-${m}`;
}

/** Zbir vrednosti iskorišćenih vaučera po cenovniku iz ugovora (dinari, dve decimale). */
export function zbirPotvrde(brojVaucera: number, cenaPoJedinici: number): number {
  return Math.round(brojVaucera * cenaPoJedinici * 100) / 100;
}
