/**
 * Pristanak — tekstovi i pravila. ČISTE funkcije (bez Prisme).
 *
 * ─── Zašto ovo postoji (R-06) ───────────────────────────────────────────────
 *
 * ZZPL čl. 15 st. 1: ako se obrada zasniva na pristanku, rukovalac mora biti u
 * stanju da DOKAŽE da je lice pristanak dalo. Teret je na nama, ne na licu.
 *
 * Do seta 4.6.3 sistem nije imao nijedan takav dokaz. Kvačice pri registraciji
 * proveravao je samo pretraživač (`canSubmit`), a `POST /api/registracija` nije
 * primao nijedno polje o prihvatanju niti upisivao ijedan red — nalog se otvarao i
 * bez ijedne kvačice, čim se zaobiđe obrazac. Time nije nedostajao samo dokaz
 * pristanka nego i dokaz da je ugovor zaključen, a „izvršenje ugovornog odnosa"
 * (ZZPL čl. 12 st. 1 t. 2) je pravni osnov za većinu obrada iz Politike (Glave II–VIII).
 *
 * ─── Šta se snima ───────────────────────────────────────────────────────────
 *
 * Šta je prihvaćeno i verzija akta, uz trenutak (set 5.3.2, odluka vlasnika O6;
 * Politika privatnosti čl. 8 st. 1). Prikazani tekst se više ne snima: verzija
 * pokazuje na objavljen akt, koji se ne menja. Zapis „šta je prihvaćeno" sklapa se
 * na srpskom, iz naziva akata, bez obzira na jezik prikaza. Jezik ostaje u koloni
 * `jezik` kao podatak o nalogu. Tekst pristanka čuva se samo u programima podrške.
 *
 * 🟢 Ne snima se ceo akt: pravilo bumpovanja obezbeđuje da objavljen fajl nikad ne
 * promeni sadržaj, pa `uslovi_koriscenja_4_6_6.md` trajno govori ono što je govorio
 * na dan pristanka. Verzija je pokazivač na nepromenljiv dokument.
 *
 * Nazivi akata čitaju se iz ISTIH prevodnih ključeva iz kojih se prikazuju.
 *
 * 🔴 Ne snimaju se IP adresa ni podaci o uređaju. Vidi `ZapisPristanka` u šemi.
 */
import { AKT_POLITIKA, AKT_RIZICI, AKT_USLOVI, VERZIJA_PRISTANKA_KOLACICI } from "./verzije-akata";

export type VrstaPristankaKod = "USLOVI_KORISCENJA" | "POLITIKA_PRIVATNOSTI" | "KOLACICI_ANALITIKA";

/** Gde je pristanak dat — ide u `ZapisPristanka.izvor`. */
/**
 * Odakle je pristanak stigao. `gejt` je ekran „Sistem je unapređen" — jedini
 * put kojim dokaz pristanka može da nastane za nalog otvoren pre R-06.
 */
export type IzvorPristanka = "registracija" | "oauth" | "kolacici" | "gejt";

export type StavkaPristanka = {
  vrsta: VrstaPristankaKod;
  verzija: string;
  tekst: string;
  jezik: string;
};

/**
 * Tekst pristanka na jedan akt, na jeziku korisnika.
 *
 * Verzija se navodi izričito — i u snimku i na ekranu. Bez nje čovek ne zna na šta
 * pristaje, a mi ne znamo šta smo mu pokazali.
 */
export function tekstPristankaNaAkt(vrsta: Exclude<VrstaPristankaKod, "KOLACICI_ANALITIKA">, jezik: string): StavkaPristanka {
  const akt = vrsta === "USLOVI_KORISCENJA" ? AKT_USLOVI : AKT_POLITIKA;
  // Zapis kaže ŠTA je prihvaćeno, na srpskom (set 5.3.2, O6) — ne prikazani tekst.
  // Nazivi akata su ovde zapis, ne tekst ekrana.
  let tekst = `${vrsta === "USLOVI_KORISCENJA" ? "Uslovi korišćenja" : "Politika privatnosti"} ${akt.verzija}`;
  // 🔴 Izjava o prihvatanju rizika prihvata se ISTOM kvačicom kao Uslovi (rizici
  // čl. 2 st. 1; odluka vlasnika 12): bez nove kvačice i bez nove vrste zapisa,
  // pa njena verzija ide u zapis reda Uslova. Brana `pristanak-izvor.test.ts`.
  if (vrsta === "USLOVI_KORISCENJA") {
    tekst = `${tekst}; Izjava o prihvatanju rizika ${AKT_RIZICI.verzija}`;
  }
  return { vrsta, verzija: akt.verzija, tekst, jezik };
}

/** Tekst pristanka na analitičke kolačiće — ono što stoji u banneru. */
export function tekstPristankaNaKolacice(jezik: string): StavkaPristanka {
  return {
    vrsta: "KOLACICI_ANALITIKA",
    verzija: VERZIJA_PRISTANKA_KOLACICI,
    // Šta je prihvaćeno i verzija obaveštenja (set 5.3.2, O6) — ne tekst bannera.
    tekst: `Analitički kolačići, obaveštenje ${VERZIJA_PRISTANKA_KOLACICI}`,
    jezik,
  };
}

/**
 * Oba pristanka koja se traže pri otvaranju naloga.
 *
 * 🔴 DVA reda, ne jedan. ZZPL čl. 15 st. 2 traži da pristanak koji se odnosi na
 * više pitanja bude razdvojen — Uslovi i Politika su dva pitanja, imaju odvojene
 * kvačice na ekranu i odvojeno se dokazuju. Spojeni u jedan zapis, ne bi se moglo
 * pokazati da je razdvojenost postojala.
 */
export function pristanciPriRegistraciji(jezik: string, opcije: { punoletstvo?: boolean } = {}): StavkaPristanka[] {
  const uslovi = tekstPristankaNaAkt("USLOVI_KORISCENJA", jezik);
  // Izjava o punoletstvu (registar 2026-10, D2-M1) ide u snimak pristanka na Uslove:
  // bez novog podatka (datuma rođenja, isprave) i bez nove vrste zapisa. Samo pri
  // otvaranju punoletnog naloga — ne pri ponovnom prihvatanju akata kroz gejt.
  if (opcije.punoletstvo) uslovi.tekst = `${uslovi.tekst}; izjava o punoletstvu`;
  return [uslovi, tekstPristankaNaAkt("POLITIKA_PRIVATNOSTI", jezik)];
}

/** Izjava o punoletstvu je data (D2-M1) — server proverava isto što i obrazac. */
export function punoletstvoIzjavljeno(v: unknown): boolean {
  return v === true;
}

export const PORUKA_PUNOLETSTVO_OBAVEZNO =
  "Da otvoriš nalog odraslog korisnika, izjavi da imaš navršenih 18 godina. Mlađi otvaraju nalog deteta.";

/**
 * Da li su prihvaćena OBA akta.
 *
 * 🔴 Server mora da proveri isto što i obrazac. Do R-06 je `canSubmit` u
 * pretraživaču bio jedina brana, a pretraživač nikad nije poslednja reč — isti
 * razlog iz kog `smeDaVidiOglas` mora da se zove iz svakog prikaza, a ne da stoji
 * kao ispravno pravilo koje niko ne poziva.
 */
export function oba(prihvatamUslove: unknown, prihvatamPolitiku: unknown): boolean {
  return prihvatamUslove === true && prihvatamPolitiku === true;
}

export const PORUKA_PRISTANAK_OBAVEZAN =
  "Da nastaviš, prihvati Uslove korišćenja i Politiku privatnosti.";
