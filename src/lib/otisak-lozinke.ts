import { createHash } from "crypto";

/**
 * Otisak heša lozinke koji sesija nosi u JWT-u (`token.lozinkaOtisak`).
 *
 * Svaka promena lozinke (promena na profilu, reset preko mejla, roditelj menja
 * lozinku deteta, brisanje lozinke pri Google povezivanju) menja heš, pa i
 * otisak. `jwt` callback pri osvežavanju iz baze poredi otisak iz tokena sa
 * trenutnim i gasi sesiju koja ga ne nosi — tako promena lozinke odjavljuje
 * svaki drugi uređaj, a ukraden kolačić prestaje da važi.
 *
 * Heš se ne stavlja u token (JWT je samo potpisan, a ne šifrovan u svim
 * konfiguracijama); otisak je skraćen SHA-256 heša i ne otkriva ništa o lozinki.
 */
export function otisakLozinke(passwordHash: string | null | undefined): string {
  if (!passwordHash) return "-";
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
}
