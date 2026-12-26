/**
 * Adresa slike oglasa. Nosi oznaku samog fajla (`/api/pijaca/slika/<oglas>/0-1a2b3c4d`),
 * pa se menja čim se fotografija zameni.
 *
 * 🔴 Bez oznake adresa zamenjene slike ostaje ista, a odgovor se pamti godinu dana: ko je
 * oglas otvorio pre zamene ostaje upućen na obrisan fajl i vidi oglas bez slike (26.12.2026).
 */
export function oznakaSlike(putanja: string | null | undefined): string | null {
  const ime = putanja?.split("/").pop()?.replace(/\.[^.]*$/, "").replace(/[^a-zA-Z0-9]/g, "") ?? "";
  return ime ? ime.slice(0, 12) : null;
}

export function adresaSlikeOglasa(oglasId: string, redni: number, oznaka: string | null | undefined): string {
  return `/api/pijaca/slika/${oglasId}/${redni}${oznaka ? `-${oznaka}` : ""}`;
}

/** Čita poslednji deo adrese: `0-1a2b3c4d` ili zatečeno `0`. */
export function procitajDeoAdrese(deo: string): { redni: number; oznaka: string | null } | null {
  const m = /^(\d{1,3})(?:-([a-zA-Z0-9]+))?$/.exec(deo);
  return m ? { redni: Number(m[1]), oznaka: m[2] ?? null } : null;
}
