import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prihvatiPotvrduPrijave, PotvrdaUplateGreska } from "@/lib/protokol/potvrda-uplate";
import { MAX_POTVRDA_BAJTOVA } from "@/lib/potvrda-uplate-pravila";

export const maxDuration = 60;
export const runtime = "nodejs";

/**
 * POST /api/pokroviteljstvo/prijava/[id]/potvrda — podnosilac šalje potvrdu o uplati
 * novčanog pokroviteljstva (donacije čl. 20 st. 2, set 5.0.9). Ništa se ne evidentira
 * unapred: prijem utvrđuje Fondacija, a doprinos se evidentira u narednom obračunskom periodu.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  let forma: FormData;
  try {
    forma = await req.formData();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }
  const fajl = forma.get("fajl");
  if (!(fajl instanceof File)) return await greska("Priloži potvrdu o uplati.", 400);
  if (fajl.size > MAX_POTVRDA_BAJTOVA) return await greska("Potvrda je prevelika (najviše 5 MB).", 400);
  try {
    const ishod = await prihvatiPotvrduPrijave(session.user.id, id, { sadrzaj: Buffer.from(await fajl.arrayBuffer()), mime: fajl.type });
    return NextResponse.json(ishod);
  } catch (e) {
    if (e instanceof PotvrdaUplateGreska) return await greska(e.message, e.status);
    console.error("[potvrda pokroviteljstva] greška", e);
    return await greska("Potvrda trenutno ne može da se obradi. Pokušaj ponovo.", 500);
  }
}
