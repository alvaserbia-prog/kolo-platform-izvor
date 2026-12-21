import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { prihvatiPotvrdu, PotvrdaUplateGreska } from "@/lib/protokol/potvrda-uplate";
import { MAX_POTVRDA_BAJTOVA } from "@/lib/potvrda-uplate-pravila";
import { proveriDaJeDeoPoceo } from "@/lib/protokol/pocetak-delova";

// Čitanje slike traje nekoliko sekundi (prepoznavanje teksta na našem serveru).
export const maxDuration = 60;
export const runtime = "nodejs";

/**
 * POST /api/donacije/potvrda — donator šalje potvrdu o uplati za svoju najavljenu
 * donaciju (Pravilnik o pokroviteljstvu i donacijama čl. 6 st. 4, set 5.0.9).
 * Multipart: `donationId`, `fajl` (PDF ili slika). Potvrda se čita na našem serveru i
 * NIŠTA ne evidentira (set 5.3.0): doprinos se evidentira tek kada Fondacija utvrdi prijem.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Deo koji još nije počeo (Z1): radnju odbija server.
  const nijePoceo = await proveriDaJeDeoPoceo("DONACIJE");
  if (nijePoceo) return nijePoceo;
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "DONACIJE");
  if (zatvoreno) return zatvoreno;

  let forma: FormData;
  try {
    forma = await req.formData();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }
  const donationId = forma.get("donationId");
  const fajl = forma.get("fajl");
  if (typeof donationId !== "string" || !(fajl instanceof File)) return await greska("Priloži potvrdu o uplati.", 400);
  if (fajl.size > MAX_POTVRDA_BAJTOVA) return await greska("Potvrda je prevelika (najviše 5 MB).", 400);

  try {
    const sadrzaj = Buffer.from(await fajl.arrayBuffer());
    const ishod = await prihvatiPotvrdu(session.user.id, donationId, { sadrzaj, mime: fajl.type });
    return NextResponse.json(ishod);
  } catch (e) {
    if (e instanceof PotvrdaUplateGreska) return await greska(e.message, e.status);
    console.error("[potvrda] greška", e);
    return await greska("Potvrda trenutno ne može da se obradi. Pokušaj ponovo.", 500);
  }
}
