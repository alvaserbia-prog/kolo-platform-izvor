/**
 * Preporuka člana — čista pravila (dokaz stvarnosti čl. 20, set 4.8.0; odluka vlasnika
 * 20.10.2026). Bez Prisme; servis `protokol/preporuka.ts` ih re-eksportuje.
 *
 * 🔴 Preporuka NE daje ništa: ni POEN, ni pristup, ni prednost oglasu, i ne ulazi u
 * lanac potvrda. Ako bi ijedno od toga počelo da zavisi od broja preporuka, postala
 * bi druga potvrda bez odgovornosti (i nov kanal emisije, za koji Pravilnik čl. 19 nema osnov).
 * 🔴 „Ne verujem" ne postoji — ni javno ni kao prijava (odluka vlasnika).
 * Od seta 5.3.5 (odluka vlasnika 09.12.2026) preporuka se na profilu prikazuje sa
 * pseudonimom onoga ko ju je dao i njegovim tekstom (opciono, najviše
 * `PREPORUKA_TEKST_MAX` znakova); autor tekst menja ili preporuku povlači, a onaj ko
 * ju je primio je ne menja (dokaz stvarnosti čl. 20 st. 2–3, Politika čl. 18).
 * Spisak sa autorima vidi onaj ko vidi pun profil (`smeProsireno`) i vlasnik profila;
 * kandidat Kola u suženom pregledu i dalje vidi samo broj (Uslovi čl. 16 st. 3).
 */

/** Najveća dužina teksta preporuke, u znakovima (odluka vlasnika 09.12.2026). */
export const PREPORUKA_TEKST_MAX = 200;

export type TekstPreporuke = { ok: true; tekst: string | null } | { ok: false; razlog: string };

/**
 * Tekst preporuke iz zahteva: običan tekst u jednom redu, bez kontrolnih znakova,
 * razmaci sabijeni; prazan tekst je `null` (preporuka bez teksta). Duži od
 * `PREPORUKA_TEKST_MAX` se odbija, ne seče — autor treba da vidi šta ide na profil.
 */
export function normalizujTekstPreporuke(ulaz: unknown): TekstPreporuke {
  if (ulaz === undefined || ulaz === null) return { ok: true, tekst: null };
  if (typeof ulaz !== "string") return { ok: false, razlog: "Tekst preporuke nije ispravan." };
  // eslint-disable-next-line no-control-regex
  const tekst = ulaz.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  if (!tekst) return { ok: true, tekst: null };
  if ([...tekst].length > PREPORUKA_TEKST_MAX) {
    return { ok: false, razlog: `Tekst preporuke ima najviše ${PREPORUKA_TEKST_MAX} znakova.` };
  }
  return { ok: true, tekst };
}

export type UcesnikPreporuke = {
  id: string;
  maloletan: boolean;
  /** Nalog je aktivan (status ACTIVE, bez `deaktiviranAt`). */
  aktivan: boolean;
  /**
   * Član Kola, čuvar Kola ili osnivač (set 4.8.2). Preporuku daje samo takav
   * učesnik; gost Kola i korisnik je ne daju (dokaz stvarnosti čl. 20 st. 1;
   * čl. 6 st. 2 t. 3). Za onoga ko prima nije uslov.
   */
  potvrdjen: boolean;
};

export type OdlukaPreporuke = { ok: true } | { ok: false; razlog: string };

/**
 * Sme li `od` da preporuči `za` (dokaz stvarnosti čl. 20 st. 1). Da li je posmatraču profil
 * dostupan odlučuje kapija profila (`smeProsireno`, `pristupProfiluDeteta`), ne ovo.
 *
 * Daje: punoletni član Kola, odnosno osnivač. Prima: punoletan učesnik.
 */
export function smePreporuciti(od: UcesnikPreporuke, za: UcesnikPreporuke): OdlukaPreporuke {
  if (od.id === za.id) return { ok: false, razlog: "Ne možeš da preporučiš sebe." };
  if (od.maloletan) return { ok: false, razlog: "Dete ne daje preporuke." };
  if (!od.potvrdjen) return { ok: false, razlog: "Preporuku daje član Kola." };
  if (za.maloletan) return { ok: false, razlog: "Preporučuje se samo punoletan član." };
  if (!od.aktivan || !za.aktivan) return { ok: false, razlog: "Nalog nije aktivan." };
  return { ok: true };
}
