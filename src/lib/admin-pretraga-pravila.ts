// Pretraga naloga u admin panelu (`KorisniciTab`). Čisto pravilo, bez Prisme.

import { normalizujTekst } from "./potvrda-uplate-pravila";

interface PodaciZaPretragu {
  pseudonim: string;
  location: string | null;
  telefon: string | null;
  email: string | null;
}

/** Nadimak, mesto, mejl (bez kvačica i velikih slova) ili telefon (bez razmaka i crtica). */
export function korisnikOdgovara(u: PodaciZaPretragu, trazeno: string): boolean {
  const q = normalizujTekst(trazeno).trim();
  if (!q) return true;
  if ([u.pseudonim, u.location, u.email].some((p) => normalizujTekst(p ?? "").includes(q))) return true;
  // Kao broj telefona čita se samo unos bez slova; „ana 1“ ne sme da nađe svaki broj sa jedinicom.
  if (!/^[\d\s+()/.-]+$/.test(q)) return false;
  const cifre = q.replace(/\D/g, "");
  return cifre !== "" && (u.telefon ?? "").replace(/\D/g, "").includes(cifre);
}
