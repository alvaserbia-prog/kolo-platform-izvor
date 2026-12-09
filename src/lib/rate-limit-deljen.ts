import { prisma } from "@/lib/prisma";
import { rateLimit, type RateRezultat } from "@/lib/rate-limit";

/**
 * Ograničenje pokušaja deljeno među svim instancama servera (tabela
 * `OgranicenjePokusaja`). Za tačke gde se pogađa tajna: prijava, reset lozinke,
 * registracija, kod za potvrdu. Brojač u memoriji (`rate-limit.ts`) ostaje za
 * brojače koji ne čuvaju tajnu (pregledi oglasa, pretraga).
 *
 * Jedan upit: red se upisuje ili uvećava, a istekao prozor počinje iznova.
 * Ako baza ne odgovori, pada se na brojač u memoriji — prijava ne sme da stane
 * zbog brojača, a memorija i dalje koči nalet na istu instancu.
 */
export async function rateLimitDeljen(
  kljuc: string,
  limit: number,
  prozorMs: number,
): Promise<RateRezultat> {
  try {
    const istice = new Date(Date.now() + prozorMs);
    const redovi = await prisma.$queryRaw<{ broj: number; istice: Date }[]>`
      INSERT INTO "OgranicenjePokusaja" ("kljuc", "broj", "istice")
      VALUES (${kljuc}, 1, ${istice})
      ON CONFLICT ("kljuc") DO UPDATE SET
        "broj"   = CASE WHEN "OgranicenjePokusaja"."istice" <= now() THEN 1 ELSE "OgranicenjePokusaja"."broj" + 1 END,
        "istice" = CASE WHEN "OgranicenjePokusaja"."istice" <= now() THEN EXCLUDED."istice" ELSE "OgranicenjePokusaja"."istice" END
      RETURNING "broj", "istice"`;
    const red = redovi[0];
    if (Math.random() < 0.01) void pocistiIstekle();
    if (!red || red.broj <= limit) return { ok: true, retryAfterSec: 0 };
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((new Date(red.istice).getTime() - Date.now()) / 1000)),
    };
  } catch (e) {
    console.error("[rate-limit-deljen] baza nije odgovorila, brojač u memoriji:", e);
    return rateLimit(kljuc, limit, prozorMs);
  }
}

/**
 * Da li je ključ već iscrpeo kvotu — bez uvećanja. Za brojače koji broje samo
 * promašaje (kod za potvrdu): pre pokušaja se pita, a uvećava se tek po promašaju.
 */
export async function iscrpljenDeljen(kljuc: string, limit: number): Promise<RateRezultat> {
  try {
    const red = await prisma.ogranicenjePokusaja.findUnique({ where: { kljuc } });
    if (!red || red.istice.getTime() <= Date.now() || red.broj < limit) {
      return { ok: true, retryAfterSec: 0 };
    }
    return { ok: false, retryAfterSec: Math.ceil((red.istice.getTime() - Date.now()) / 1000) };
  } catch {
    return { ok: true, retryAfterSec: 0 };
  }
}

async function pocistiIstekle(): Promise<void> {
  try {
    await prisma.ogranicenjePokusaja.deleteMany({ where: { istice: { lt: new Date() } } });
  } catch {
    // čišćenje je usputno
  }
}
