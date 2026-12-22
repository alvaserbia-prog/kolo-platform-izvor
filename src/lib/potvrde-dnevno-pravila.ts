/**
 * Dnevni tempo potvrđivanja — Pravilnik o dokazu stvarnosti čl. 21 (set 5.4.0).
 *
 * Bez Prisme: uvozi ga i pretraživač (ekran `/verifikacija` pokazuje upozorenje
 * PRE nego što čovek unese kod, ne tek posle).
 *
 * 🔴 Broj potvrda NIJE ograničen — ograničen je TEMPO. Verifikacioni kapacitet i
 * slotovi (indeks/10, dopuna ishodom nadzora „uredno") ukinuti su setom 4.7.5, po
 * odluci vlasnika 18.10.2026: „to u principu ne bi ograničavalo". Ne vraćati ih kao
 * drugu proveru pored ove.
 *
 * Odluka vlasnika 22.12.2026: najviše pet potvrda u 24 časa, i to u kliznih 24 časa,
 * ne po kalendarskom danu — svaka potvrda prestaje da se broji 24 časa pošto je data,
 * pa tek tada može sledeća. Brojač se ne vraća na nulu u ponoć.
 *
 * Važi za SVAKOGA, i za početne korisnike i nosioce ZRNA (odluka vlasnika).
 *
 * Zaustavljanje NIJE suspenzija: staje samo potvrđivanje, dok se ne oslobodi mesto.
 * Suspenziju celog naloga Fondacija izriče po postupku iz Uslova, ako proceni da treba.
 */

/** Pre ove potvrde u 24 časa (i svake sledeće dozvoljene) ide upozorenje. */
export const PRAG_UPOZORENJA = 3;
/** Najviše potvrda u 24 časa; sledeća se ne evidentira. */
export const MAKS_POTVRDA = 5;
/** Koliko dugo se potvrda broji. */
export const PROZOR_MS = 24 * 60 * 60 * 1000;

export type DnevniTempo = {
  /** Koliko je potvrda dato u poslednja 24 časa. */
  uProzoru: number;
  /** Koja bi po redu bila sledeća. */
  sledeca: number;
  /** Sme li sledeća da prođe. */
  sme: boolean;
  /** Ide li uz sledeću upozorenje (3, 4. i 5). */
  upozorenje: boolean;
};

export function dnevniTempo(uProzoru: number): DnevniTempo {
  const n = Math.max(0, Math.floor(uProzoru));
  const sledeca = n + 1;
  const sme = sledeca <= MAKS_POTVRDA;
  return { uProzoru: n, sledeca, sme, upozorenje: sme && sledeca >= PRAG_UPOZORENJA };
}

/** Potvrde date POSLE ovog trenutka se broje; ona stara tačno 24 časa više ne. */
export function pocetakProzora(trenutak: Date = new Date()): Date {
  return new Date(trenutak.getTime() - PROZOR_MS);
}

/**
 * Od kada je moguća sledeća potvrda, ili `null` kad je moguća odmah. `vremena` su
 * potvrde iz poslednja 24 časa, bilo kojim redom. Može ih biti i više od pet (date
 * po ranijem pravilu oko ponoći) — tada se čeka da ih ostane četiri.
 */
export function sledecaMogucaOd(vremena: Date[]): Date | null {
  if (vremena.length < MAKS_POTVRDA) return null;
  const poRedu = vremena.map((v) => v.getTime()).sort((a, b) => a - b);
  return new Date(poRedu[poRedu.length - MAKS_POTVRDA] + PROZOR_MS);
}

const ZONA = "Europe/Belgrade";

/**
 * Trenutak (UTC) u kome je počeo tekući kalendarski dan po srpskom vremenu.
 * Koristi ga dnevni broj novih razgovora (`api/poruke`, Pijaca); potvrde ga ne
 * koriste — one se broje u kliznih 24 časa.
 */
export function pocetakDana(trenutak: Date = new Date()): Date {
  const delovi = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(trenutak);
  const v = (tip: string) => Number(delovi.find((p) => p.type === tip)?.value);
  const lokalnoKaoUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"));
  // Pomak zone u tom trenutku (1h zimi, 2h leti), zaokružen na minut.
  const pomak = Math.round((lokalnoKaoUtc - trenutak.getTime()) / 60_000) * 60_000;
  return new Date(Date.UTC(v("year"), v("month") - 1, v("day")) - pomak);
}
