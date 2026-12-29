/**
 * Kada korisniku na spisku za poziv odgovara razgovor (dokaz stvarnosti čl. 8 st. 1
 * t. 1; odluka vlasnika 29.12.2026: dugmići umesto slobodnog teksta, svi unapred
 * uključeni). Bez Prisme — isto pravilo čitaju obrazac, server i spisak.
 *
 * U koloni `dostupnost` stoji čitljiv zapis („8–11, 17–20; radnim danima"), pa i izvoz
 * podataka korisniku kaže isto. Zatečen slobodan tekst se ne prepravlja:
 * `procitajDostupnost` za njega vraća `null`, a spisak ga prikazuje kako je napisan.
 */
export const TERMINI = ["8–11", "11–14", "14–17", "17–20"] as const;
export const DANI = ["radnim danima", "vikendom"] as const;
export type Termin = (typeof TERMINI)[number];
export type Dani = (typeof DANI)[number];
export type Dostupnost = { termini: Termin[]; dani: Dani[] };

export const UVEK_DOSTUPAN: Dostupnost = { termini: [...TERMINI], dani: [...DANI] };

/** Zapis za bazu; prazan kad nije ostavljen bar jedan termin i bar jedni dani. */
export function zapisiDostupnost(d: Dostupnost): string {
  if (d.termini.length === 0 || d.dani.length === 0) return "";
  return `${TERMINI.filter((t) => d.termini.includes(t)).join(", ")}; ${DANI.filter((x) => d.dani.includes(x)).join(", ")}`;
}

export function procitajDostupnost(zapis: string | null | undefined): Dostupnost | null {
  const delovi = (zapis ?? "").split("; ");
  if (delovi.length !== 2) return null;
  const d = {
    termini: TERMINI.filter((t) => delovi[0].split(", ").includes(t)),
    dani: DANI.filter((x) => delovi[1].split(", ").includes(x)),
  };
  // Samo tačan zapis; sve drugo je slobodan tekst.
  return zapisiDostupnost(d) === zapis ? d : null;
}

/** Susedni termini spojeni: „8–11, 11–14, 17–20" → [„8–14", „17–20"]. */
export function spojeniTermini(termini: readonly Termin[]): string[] {
  const izlaz: [string, string][] = [];
  for (const t of TERMINI.filter((x) => termini.includes(x))) {
    const [od, doSata] = t.split("–");
    const zadnji = izlaz[izlaz.length - 1];
    if (zadnji && zadnji[1] === od) zadnji[1] = doSata;
    else izlaz.push([od, doSata]);
  }
  return izlaz.map(([od, doSata]) => `${od}–${doSata}`);
}

/**
 * Da li mu poziv odgovara baš sada, po srpskom vremenu. Ko vreme nije naveo ili ga je
 * upisao slobodnim tekstom ne izostavlja se: onaj ko zove tekst vidi i sam procenjuje.
 */
export function odgovaraSada(zapis: string | null, sada: Date): boolean {
  const d = procitajDostupnost(zapis);
  if (!d) return true;
  const delovi = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Belgrade",
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(sada);
  const deo = (tip: string) => delovi.find((p) => p.type === tip)?.value ?? "";
  const sat = Number(deo("hour"));
  const dan: Dani = ["Sat", "Sun"].includes(deo("weekday")) ? "vikendom" : "radnim danima";
  return d.dani.includes(dan) && d.termini.some((t) => {
    const [od, doSata] = t.split("–").map(Number);
    return sat >= od && sat < doSata;
  });
}
