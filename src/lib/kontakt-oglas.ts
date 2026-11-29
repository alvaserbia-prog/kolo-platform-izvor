/**
 * Kontakt sa oglasa (29.11.2026, odluka vlasnika): „Kontaktiraj oglašivača" otvara
 * polje za poruku na samoj stranici oglasa, sa predloženim tekstom koji se menja,
 * a razgovor nastaje tek kad se poruka pošalje (`POST /api/poruke` sa `tekst`).
 *
 * Kartica na Pijaci vodi na stranicu oglasa sa ovim parametrom, pa je polje odmah
 * otvoreno.
 */
export const PISI_PARAM = "pisi";
