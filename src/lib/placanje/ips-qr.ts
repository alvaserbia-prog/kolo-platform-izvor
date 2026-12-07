/**
 * IPS QR (NBS Instant Payments Serbia) — generisanje QR koda za instant
 * dinarsko plaćanje donacija.
 *
 * MODEL:
 *  - Platforma generiše DINAMIČKI IPS QR po svakoj donaciji: račun primaoca
 *    (Fondacija), naziv, tačan iznos i JEDINSTVEN poziv na broj (model 97,
 *    kratak oblik: kontrola + vrsta + redni broj, vidi `pozivNaBrojZaDonaciju`).
 *  - Donator skenira QR mobilnom bankom → instant prenos u RSD direktno na
 *    račun Fondacije (bez konverzije na našoj strani, provizija ~0).
 *  - USAGLAŠAVANJE: donator šalje potvrdu o uplati; admin nađe priliv u izvodu po pozivu na
 *    broj i potvrdi PENDING zapis u admin panelu → tek tada se emituje POEN.
 *    🔴 Prijem utvrđuje ČOVEK (donacije čl. 6 st. 3): potvrda traži poređenje
 *    uplatioca iz izvoda sa nalogom, u roku od 24 časa od priliva (čl. 6 st. 5). Izuzetka
 *    nema: donacija unapred je ukinuta setom 5.3.0, pa ni potvrda o uplati ni odgovor
 *    banke (callback) ne evidentiraju ništa — `protokol/potvrda-uplate.ts`.
 *
 * KONFIGURACIJA (unosi se NAKNADNO kroz env, kao i NestPay):
 *  - `IPS_RACUN`          — broj računa Fondacije, 18 cifara BEZ crtica (obavezno)
 *  - `IPS_PRIMALAC`       — naziv primaoca, npr. "Fondacija KOLO" (obavezno)
 *  - `IPS_PRIMALAC_MESTO` — mesto/grad primaoca (opciono, dodaje se uz naziv)
 *  - `IPS_SF`             — šifra plaćanja, 3 cifre (opciono, podrazumevano 289)
 *  - `IPS_SVRHA`          — svrha plaćanja (opciono, podrazumevano "Donacija")
 *  - `IPS_MAX_RSD`        — gornji limit po transakciji (opciono; vidi napomenu)
 *  - `IPS_AKTIVNO`        — "false" gasi IPS i kad je račun podešen (opciono)
 *
 * Dok `IPS_RACUN`/`IPS_PRIMALAC` nisu podešeni (ili račun nije 18 cifara),
 * `dohvatiIpsConfig()` vraća null → pozivalac vraća jasnu poruku „nije
 * konfigurisano", ne pokušava da generiše QR. Tako kod živi i bez računa.
 *
 * NAPOMENA (pre puštanja uživo): tačan skup tagova, dozvoljene dužine i limit
 * iznosa po instant transakciji uskladiti sa AKTUELNIM NBS standardom „IPS QR
 * kod" i propustiti svaki generisani string kroz zvanični NBS validator.
 */

/** Donji limit donacije (RSD): najmanja donacija (donacije čl. 3 st. 1, set 5.0.9). */
export { MIN_DONACIJA_RSD as MIN_IPS_RSD } from "@/lib/potvrda-uplate-pravila";

/**
 * Podrazumevani gornji limit po jednoj IPS transakciji (RSD). NBS instant
 * shema ima limit po nalogu; istorijski 300.000, povremeno podizan. Držimo
 * konzervativnu podrazumevanu vrednost koja se može podići preko `IPS_MAX_RSD`.
 * Veće donacije idu nalogom za prenos sa računa (bez QR koda), sa istim pozivom na broj.
 */
export const PODRAZUMEVANI_MAX_IPS_RSD = 300_000;

export interface IpsConfig {
  racun: string;        // 18 cifara
  primalac: string;     // naziv (+ opciono mesto)
  sifraPlacanja: string; // 3 cifre
  svrha: string;
  maxRSD: number;
}

/** Da li je IPS QR uopšte uključen (i podešen). */
export function ipsAktivno(): boolean {
  if (process.env.IPS_AKTIVNO === "false") return false;
  return dohvatiIpsConfig() !== null;
}

/** Validan IPS naziv: bez separatora `|` i kontrolnih znakova, max 70. */
function ocistiNaziv(s: string): string {
  return s.replace(/[|\r\n]+/g, " ").trim().slice(0, 70);
}

/**
 * Učitava IPS konfiguraciju iz env. Vraća null ako račun/naziv nedostaju ili
 * račun nije tačno 18 cifara (fail-safe: radije ništa nego neispravan QR).
 */
export function dohvatiIpsConfig(): IpsConfig | null {
  const racun = (process.env.IPS_RACUN ?? "").replace(/\D/g, "");
  const primalacRaw = process.env.IPS_PRIMALAC ?? "";
  if (racun.length !== 18 || !primalacRaw.trim()) return null;

  const mesto = (process.env.IPS_PRIMALAC_MESTO ?? "").trim();
  const primalac = ocistiNaziv(mesto ? `${primalacRaw}, ${mesto}` : primalacRaw);

  const sf = (process.env.IPS_SF ?? "289").replace(/\D/g, "").slice(0, 3) || "289";
  const svrha = ocistiNaziv(process.env.IPS_SVRHA ?? "Donacija") || "Donacija";

  const maxRaw = Math.round(Number(process.env.IPS_MAX_RSD));
  const maxRSD = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : PODRAZUMEVANI_MAX_IPS_RSD;

  return { racun, primalac, sifraPlacanja: sf, svrha, maxRSD };
}

/**
 * Kontrolni broj za model 97 (ISO 7064 MOD 97-10), 2 cifre.
 * Postupak (NBS): kontrola = 98 − ((osnova × 100) mod 97), dopuni vodećom nulom.
 * `osnova` su samo cifre (string), bez kontrole.
 */
export function model97Kontrola(osnova: string): string {
  const cifre = osnova.replace(/\D/g, "");
  if (!cifre) throw new Error("Osnova poziva na broj mora imati cifre.");
  // (osnova × 100) mod 97 — inkrementalno nad cifr"+"00", bez BigInt-a (radi za
  // proizvoljnu dužinu i ne zavisi od ES2020 targeta).
  let ostatak = 0;
  for (const ch of cifre + "00") {
    ostatak = (ostatak * 10 + (ch.charCodeAt(0) - 48)) % 97;
  }
  const kontrola = 98 - ostatak;
  return kontrola.toString().padStart(2, "0");
}

/**
 * Generiše poziv na broj po modelu 97: vraća deo bez modela (kontrola + osnova).
 * Npr. osnova "1234567890" → "KK1234567890". U IPS `RO` tagu ispred ide model
 * "97" (vidi `sklopiIpsString`).
 */
export function generisiPozivNaBroj(osnova: string): string {
  const cifre = osnova.replace(/\D/g, "");
  return `${model97Kontrola(cifre)}${cifre}`;
}

/**
 * 🔴 Oblik posebnog poziva na broj (donacije čl. 4 st. 3 i čl. 20 st. 2; odluka vlasnika
 * 06.12.2026): model 97, kontrolne cifre i osnova = VRSTA + REDNI BROJ, bez dopunjavanja
 * nulama. Vrsta je jedna cifra, jer donacije i prijave broje svaka od 1:
 *   1 = donacija fizičkog lica (`DonationRecord.pozivBroj`),
 *   2 = prijava novčanog pokroviteljstva (`PokroviteljPrijava.pozivBroj`).
 * Npr. 5. donacija → "5315" (kontrola 53, vrsta 1, broj 5); prijava br. 5 → "2325".
 * Redni broj ne počinje nulom, pa je broj jedinstven i čita se bez razdvajača.
 *
 * Stari oblik (set 5.0.9 do 06.12.2026) dopunjavao je broj nulama na 9 cifara
 * ("781000000005"). Ti brojevi su upisani uz donaciju (`referenceNumber`) i važe dalje;
 * `rasclaniPoziv` čita oba oblika. Trajni broj člana (model 97 nad
 * `User.donatorskiBroj`) je UKINUT (odluka vlasnika 06.12.2026): ne prikazuje se,
 * ne dodeljuje i po njemu se uplata ne evidentira.
 */
export const VRSTA_DONACIJA = "1";
export const VRSTA_PRIJAVA = "2";

function posebanPoziv(vrsta: string, redniBroj: number, opis: string): string {
  if (!Number.isSafeInteger(redniBroj) || redniBroj <= 0) throw new Error(`Neispravan redni broj ${opis}.`);
  return generisiPozivNaBroj(`${vrsta}${redniBroj}`);
}

/** Poseban poziv na broj za donaciju (bez modela): kontrola + "1" + redni broj. */
export function pozivNaBrojZaDonaciju(pozivBroj: number): string {
  return posebanPoziv(VRSTA_DONACIJA, pozivBroj, "donacije");
}

/** Poseban poziv na broj prijave novčanog pokroviteljstva (bez modela): kontrola + "2" + redni broj. */
export function pozivNaBrojZaPrijavu(pozivBroj: number): string {
  return posebanPoziv(VRSTA_PRIJAVA, pozivBroj, "prijave");
}

/**
 * Stari oblik poziva na broj prijave (redni broj dopunjen nulama na 9 cifara). Samo za
 * prijave koje nemaju upisan broj (`PokroviteljPrijava.pozivNaBroj` je null): njima je
 * Platforma taj broj već prikazala, pa on ostaje njihov.
 */
export function pozivNaBrojZaPrijavuStari(pozivBroj: number): string {
  if (!Number.isInteger(pozivBroj) || pozivBroj <= 0 || pozivBroj >= 1e9) throw new Error("Neispravan redni broj prijave.");
  return generisiPozivNaBroj(`${VRSTA_PRIJAVA}${String(pozivBroj).padStart(9, "0")}`);
}

/** Poziv na broj prijave: upisan broj, a za zatečene prijave bez njega stari oblik. */
export function pozivNaBrojPrijave(p: { pozivNaBroj?: string | null; pozivBroj: number }): string {
  return p.pozivNaBroj ?? pozivNaBrojZaPrijavuStari(p.pozivBroj);
}

/** Prikaz poziva na broj: samo cifre, u jednom komadu, kako se kuca u polje banke. */
export function prikazPozivNaBroj(pozivNaBroj: string): string {
  return pozivNaBroj.replace(/\D/g, "");
}

export type RasclanjenPoziv = { vrsta: "DONACIJA" | "PRIJAVA"; redniBroj: number };

/**
 * Rasčlanjuje poziv na broj (admin unos iz izvoda) na vrstu i redni broj. Prihvata
 * razmake i crtice, opcioni prefiks modela "97" i oba oblika (kratki i stari sa nulama).
 * Vraća null ako kontrolne cifre ne odgovaraju (greška u prepisu) ili vrsta nije 1 ni 2.
 */
export function rasclaniPoziv(unos: string): RasclanjenPoziv | null {
  const cifre = (unos ?? "").replace(/\D/g, "");
  const probaj = (s: string): RasclanjenPoziv | null => {
    if (s.length < 4) return null;
    const osnova = s.slice(2);
    if (model97Kontrola(osnova) !== s.slice(0, 2)) return null;
    const vrsta = osnova[0] === VRSTA_DONACIJA ? "DONACIJA" : osnova[0] === VRSTA_PRIJAVA ? "PRIJAVA" : null;
    const redniBroj = Number(osnova.slice(1));
    if (!vrsta || !Number.isSafeInteger(redniBroj) || redniBroj <= 0) return null;
    return { vrsta, redniBroj };
  };
  // Prvo ceo unos kao kontrola+osnova; ako ne prolazi a počinje sa "97",
  // tretiraj taj prefiks kao oznaku modela i probaj ostatak.
  return probaj(cifre) ?? (cifre.startsWith("97") ? probaj(cifre.slice(2)) : null);
}

/**
 * Da li je `ref` poseban poziv na broj baš ove donacije (kratki ili stari oblik).
 * Stari zapisi pre seta 5.0.9 nose trajni broj člana u `referenceNumber` — to nije
 * poseban broj donacije i ne prikazuje se.
 */
export function jePozivDonacije(ref: string | null | undefined, pozivBroj: number): boolean {
  if (!ref) return false;
  const cifre = ref.replace(/\D/g, "");
  if (cifre === pozivNaBrojZaDonaciju(pozivBroj)) return true;
  return pozivBroj < 1e9 && cifre === generisiPozivNaBroj(`${VRSTA_DONACIJA}${String(pozivBroj).padStart(9, "0")}`);
}

/**
 * Format iznosa za IPS `I` tag: "RSD" + iznos sa decimalnim ZAREZOM i 2
 * decimale, BEZ separatora hiljada. Npr. 3000 → "RSD3000,00".
 */
export function formatIznosIps(rsd: number): string {
  const ceo = Math.round(rsd); // donacije su celi RSD u ovom toku
  return `RSD${ceo},00`;
}

export interface IpsStringParams {
  cfg: IpsConfig;
  iznosRSD: number;
  /** Poziv na broj BEZ modela (kontrola + osnova), iz `generisiPozivNaBroj`. */
  pozivNaBroj: string;
}

/**
 * Sklapa IPS QR string po NBS standardu „IPS QR kod" (tagovi `oznaka:vrednost`
 * razdvojeni znakom `|`). Redosled: K, V, C, R, N, I, SF, S, RO.
 *
 * Primer:
 *   K:PR|V:01|C:1|R:845000000040484987|N:Fondacija KOLO|I:RSD3000,00|SF:289|S:Donacija|RO:97KK...
 */
export function sklopiIpsString({ cfg, iznosRSD, pozivNaBroj }: IpsStringParams): string {
  const polja = [
    ["K", "PR"],
    ["V", "01"],
    ["C", "1"],
    ["R", cfg.racun],
    ["N", cfg.primalac],
    ["I", formatIznosIps(iznosRSD)],
    ["SF", cfg.sifraPlacanja],
    ["S", cfg.svrha],
    // Model 97 + poziv na broj (kontrola+osnova). Bez razmaka, po standardu.
    ["RO", `97${pozivNaBroj.replace(/\D/g, "")}`],
  ];
  return polja.map(([k, v]) => `${k}:${v}`).join("|");
}
