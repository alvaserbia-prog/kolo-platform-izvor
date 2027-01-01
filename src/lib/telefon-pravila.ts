/**
 * Broj telefona za poziv i aplikacije (dugme „Pozovi" na tuđem profilu, odluka vlasnika
 * 10.12.2026). Čista pravila, bez Prisme.
 *
 * Broj se upisuje kako ko hoće („064 123 4567", „+381 64…", „00387…"). Za `tel:`, Viber i
 * WhatsApp treba međunarodni oblik. Broj koji počinje nulom smatra se brojem u Srbiji (+381);
 * broj iz druge države upisuje se sa „+" ili „00".
 */

import { POZIVNI_BROJ, drzavaMesta } from "./drzava-pravila";

/** Međunarodni oblik („+381641234567") ili `null` kad broj nije prepoznat. */
export function medjunarodniBroj(upisan: string): string | null {
  const s = upisan.trim().replace(/[\s\-./()]/g, "");
  let broj: string;
  if (/^\+\d+$/.test(s)) broj = s;
  else if (/^00\d+$/.test(s)) broj = `+${s.slice(2)}`;
  else if (/^0\d+$/.test(s)) broj = `+381${s.slice(1)}`;
  else if (/^381\d+$/.test(s)) broj = `+${s}`;
  else return null;
  return broj.length >= 9 && broj.length <= 16 ? broj : null;
}

/**
 * Viber i WhatsApp uz spisak za poziv (odluka vlasnika 22.12.2026): za brojeve iz
 * Hrvatske (+385), Slovenije (+386), BiH (+387) i Crne Gore (+382), gde je običan poziv iz Srbije
 * međunarodni. Broj u domaćem obliku („065…”) uz mesto u tim državama čita se sa
 * pozivnim brojem te države.
 */
export function vezeInostranogPoziva(upisan: string, mesto?: string | null): { viber: string; whatsapp: string } | null {
  const s = upisan.trim().replace(/[\s\-./()]/g, "");
  const drzava = drzavaMesta(mesto);
  const domaci = (drzava === "BA" || drzava === "ME" || drzava === "HR" || drzava === "SI") && /^0[1-9]\d+$/.test(s);
  const broj = domaci ? `+${POZIVNI_BROJ[drzava]}${s.slice(1)}` : /^38[2567]\d+$/.test(s) ? `+${s}` : medjunarodniBroj(s);
  if (!broj || !/^\+38[2567]/.test(broj)) return null;
  // „+387 (0)65…” — nula iz domaćeg oblika ne ide uz pozivni broj
  const veze = vezePoziva(broj.replace(/^(\+38[2567])0/, "$1"));
  return veze && { viber: veze.viber, whatsapp: veze.whatsapp };
}

/** Veze za „Pozovi": telefon, Viber i WhatsApp. `null` kad broj nije prepoznat. */
export function vezePoziva(upisan: string): { telefon: string; viber: string; whatsapp: string } | null {
  const broj = medjunarodniBroj(upisan);
  if (!broj) return null;
  return {
    telefon: `tel:${broj}`,
    viber: `viber://chat?number=${encodeURIComponent(broj)}`,
    whatsapp: `https://wa.me/${broj.slice(1)}`,
  };
}
