/**
 * Ko ulazi u spisak članova — na `/sistem` (kartice Članovi i Lokacije) i na
 * `/zadruge`. Jedan uslov na jednom mestu, da isti grad ne bi na dva ekrana
 * imao dva broja (pravilo „ekran nije poslednja reč").
 *
 * Nezavršeni OAuth nalozi (privremeni pseudonim „korisnik_…") i
 * deaktivirani/neaktivni nalozi ne ulaze — stanje se meri nad onim što je živo
 * (`docs/merenje-stanja.md`).
 */
export const USLOV_CLANA_U_SPISKU = {
  oauthPending: false,
  deaktiviranAt: null,
  status: "ACTIVE",
} as const;

/**
 * Red koji ulazi samo u zbir po mestu: bez imena, slike i stanja, sa rednim brojem umesto
 * id-ja. Dobijaju ga gost i kandidat za sve, a ko je u Kolu za one koji su mesto na profilu
 * sakrili (Uslovi čl. 16) — inače bi ih rang-lista mesta otkrila.
 */
export function bezImena(u: { verified: boolean; location: string | null }, i: number) {
  return {
    id: String(i), pseudonim: "", verified: u.verified,
    avatar: null as string | null, balance: 0, krug: null as string | null,
    location: u.location ?? null, createdAt: "",
  };
}
