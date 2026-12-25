import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import {
  prihvatiPripremu,
  odbijPripremu,
  odgovorNaGreskuPripreme,
} from "@/lib/protokol/priprema-pokroviteljstva";

/**
 * POST /api/pokroviteljstvo/priprema/[id] — lice iz upisa, sa sopstvenog naloga, prihvata
 * (`akcija: "prihvati"`) ili odbija (`akcija: "odbij"`) upis i prijavu koje
 * je pripremila Fondacija (donacije čl. 16 st. 6, čl. 17 st. 2). Prihvatanjem
 * nastaju upis i prijava kao da ih je samo podnelo; odbijanjem se pripremljeno briše.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "POKROVITELJSTVO_DOBRA");
  if (zatvoreno) return zatvoreno;
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (body.akcija === "odbij") {
      await odbijPripremu(id, session.user.id);
      return NextResponse.json({ ok: true });
    }
    if (body.akcija !== "prihvati") return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
    const r = await prihvatiPripremu(id, session.user.id);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return await odgovorNaGreskuPripreme(e);
  }
}
