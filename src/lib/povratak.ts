/**
 * Da li je na ekran stiglo dugmetom „nazad" (ili „napred") pregledača, a ne klikom na vezu.
 *
 * Oznaku pali `popstate`, a gasi prvi sledeći klik: svaka obična navigacija kreće od klika
 * (i Enter na vezi je klik). Dugme „nazad" u samoj strani prvo je klik, pa tek onda
 * `popstate`, zato i ono važi kao povratak.
 */
let povratak = false;

if (typeof window !== "undefined") {
  const [ulaz] = performance.getEntriesByType?.("navigation") ?? [];
  povratak = (ulaz as PerformanceNavigationTiming | undefined)?.type === "back_forward";
  window.addEventListener("popstate", () => { povratak = true; }, true);
  window.addEventListener("click", () => { povratak = false; }, true);
}

export function jePovratak(): boolean {
  return povratak;
}
