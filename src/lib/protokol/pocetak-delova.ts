import type { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { PORUKA_DEO_NIJE_POCEO, deoJePoceo, type DeoKojiNijePoceo } from "@/lib/pocetak-delova-pravila";

export * from "@/lib/pocetak-delova-pravila";

/**
 * Za rute kojima se stupa u deo koji nije počeo: gotov odgovor 403, inače `null`.
 * 🔴 Ekran nije poslednja reč (CLAUDE.md pravilo 14): meni i rečenica na strani samo
 * objašnjavaju, radnju odbija ova provera. Rute admin panela je ne zovu.
 *
 *   const nijePoceo = await proveriDaJeDeoPoceo("DONACIJE");
 *   if (nijePoceo) return nijePoceo;
 */
export async function proveriDaJeDeoPoceo(deo: DeoKojiNijePoceo): Promise<NextResponse | null> {
  return deoJePoceo(deo) ? null : await greska(PORUKA_DEO_NIJE_POCEO, 403);
}
