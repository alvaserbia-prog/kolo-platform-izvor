/**
 * Povratak iz admin panela na oglas (odluka vlasnika 29.11.2026).
 *
 * Oglas otvoren iz admin panela (Aktivnost, Pijaca, Prvi oglasi) nosi `?iz=admin`,
 * pa strelica na oglasu vraća u panel — na isti tab, prikaz i filter, koje panel
 * čuva u adresi — a ne na Pijacu. Za sve ostale strelica ostaje „← Pijaca".
 */
export const IZ_ADMINA = "admin";

/** Dodaje `iz=admin` putanji, ispred sidra (`#…`) ako ga ima. */
export function izAdmina(putanja: string): string {
  const i = putanja.indexOf("#");
  const bez = i === -1 ? putanja : putanja.slice(0, i);
  const sidro = i === -1 ? "" : putanja.slice(i);
  return `${bez}${bez.includes("?") ? "&" : "?"}iz=${IZ_ADMINA}${sidro}`;
}
