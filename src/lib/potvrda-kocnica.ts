import { rateLimit } from "@/lib/rate-limit";
import { iscrpljenDeljen, rateLimitDeljen } from "@/lib/rate-limit-deljen";

/**
 * Kočnica pogađanja koda za potvrdu, ista za svaku rutu koja kod prima (`/api/verifikacija` i
 * dodavanje radnika uz potvrdu): najviše 10 pokušaja u minuti, a promašaji (nepostojeći kod) se
 * broje i u bazi, 20 na dan po verifikatoru. Kod od šest cifara važi 24 sata i traži se među svim
 * živim kodovima, a brojač po minuti živi u memoriji jedne instance. Ispravan kod se ne broji, pa
 * čuvar koji na skupu potvrđuje mnogo ljudi ne udara u granicu.
 */
const PROMASAJI_LIMIT = 20;
const PROMASAJI_PROZOR = 24 * 60 * 60 * 1000;
const kljucPromasaja = (userId: string) => `verifikacija-promasaj:${userId}`;

/** Poruka kad je granica dostignuta, inače `null`. */
export async function kocnicaKoda(userId: string): Promise<string | null> {
  const rl = rateLimit(`verifikacija:${userId}`, 10, 60_000);
  if (!rl.ok) return `Previše pokušaja. Sačekaj ${rl.retryAfterSec}s.`;
  const promasaji = await iscrpljenDeljen(kljucPromasaja(userId), PROMASAJI_LIMIT);
  return promasaji.ok ? null : `Previše pokušaja. Sačekaj ${promasaji.retryAfterSec}s.`;
}

/** Kod ne postoji (404): broji se kao promašaj. */
export async function zabeleziPromasaj(userId: string): Promise<void> {
  await rateLimitDeljen(kljucPromasaja(userId), PROMASAJI_LIMIT, PROMASAJI_PROZOR);
}
