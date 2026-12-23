import { prisma } from "./prisma";
import { okruzenjeTag, posaljiTelegram, telegramPodesen } from "./telegram";

/**
 * Resend radi samo na produkciji (odluka vlasnika 23.12.2026): test i razvoj bi trošili isti
 * dnevni limit od 100 mejlova. Važi šta god da je na Vercelu upisano za druga okruženja.
 */
export function resendUkljucen(): boolean {
  return process.env.VERCEL_ENV === "production";
}

/** Potrošena kvota; `rate_limit_exceeded` (prebrzo slanje) je takođe 429, ali prolazi sam. */
const POTROSENA_KVOTA: Record<string, string> = {
  daily_quota_exceeded: "Resend dnevni limit dostignut",
  monthly_quota_exceeded: "Resend mesečni limit dostignut",
};

function nazivGreske(telo: string): string {
  try {
    const name = (JSON.parse(telo) as { name?: unknown } | null)?.name;
    return typeof name === "string" ? name : "nepoznato";
  } catch {
    return "nepoznato";
  }
}

/**
 * Zabeleži neuspeo odgovor Resend-a. Kad je kvota potrošena, javlja na Telegram (nikad
 * mejlom), najviše jednom dnevno: dan je UTC, jer se Resend kvota tada obnavlja.
 * „Jednom“ čuva red u bazi sa ključem po danu — memorija procesa na Vercelu ne traje.
 * Ne baca.
 */
export async function zabeleziResendGresku(kontekst: string, status: number, telo: string): Promise<void> {
  if (status !== 429) {
    console.error(`[${kontekst}] Resend HTTP ${status}: ${telo}`);
    return;
  }
  const naziv = nazivGreske(telo);
  console.error(`[${kontekst}] Resend HTTP 429 (${naziv}) — mejl NIJE poslat: ${telo}`);

  const naslov = POTROSENA_KVOTA[naziv];
  if (!naslov || !telegramPodesen()) return;

  const tekst = `Mejlovi ne izlaze dok se limit ne obnovi, ni potvrda adrese ni reset lozinke.\nGreška: ${naziv}`;
  const id = `resend-limit-${new Date().toISOString().slice(0, 10)}`;
  try {
    await prisma.adminDogadjaj.create({ data: { id, naslov, tekst, uSazetku: true } });
  } catch (err) {
    if ((err as { code?: string } | null)?.code === "P2002") return; // danas je već javljeno
    console.error("[resend-limit] Oznaka nije upisana:", err);
  }
  if (!(await posaljiTelegram(`${okruzenjeTag()} ${naslov}`, tekst))) {
    // Poruka nije stigla: oznaka se skida da bi naredni neuspeh pokušao ponovo.
    await prisma.adminDogadjaj.deleteMany({ where: { id } }).catch(() => {});
  }
}
