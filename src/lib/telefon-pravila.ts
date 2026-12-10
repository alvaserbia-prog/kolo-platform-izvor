/**
 * Broj telefona za poziv i aplikacije (dugme „Pozovi" na tuđem profilu, odluka vlasnika
 * 10.12.2026). Čista pravila, bez Prisme.
 *
 * Broj se upisuje kako ko hoće („064 123 4567", „+381 64…", „00387…"). Za `tel:`, Viber i
 * WhatsApp treba međunarodni oblik. Broj koji počinje nulom smatra se brojem u Srbiji (+381);
 * broj iz druge države upisuje se sa „+" ili „00".
 */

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
