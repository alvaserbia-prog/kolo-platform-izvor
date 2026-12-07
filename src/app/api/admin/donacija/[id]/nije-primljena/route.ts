import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { nijePrimljeno, PotvrdaUplateGreska } from "@/lib/protokol/potvrda-uplate";

/**
 * POST /api/admin/donacija/[id]/nije-primljena — Fondacija utvrđuje da donacija nije
 * primljena: ni posle tri radna dana od potvrde o uplati sredstva nisu odobrena na računu
 * (donacije čl. 6 st. 6, set 5.3.0). Obrazloženje je obavezno; donator se obaveštava.
 * Ništa se ne poništava — po najavi ništa nije bilo evidentirano.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Pristup odbijen.", 403);
  const { id } = await params;
  let body: { obrazlozenje?: unknown };
  try {
    body = await req.json();
  } catch {
    return await greska("Neispravan zahtev.", 400);
  }
  try {
    await nijePrimljeno(session.user.id, id, typeof body.obrazlozenje === "string" ? body.obrazlozenje : "");
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PotvrdaUplateGreska) return await greska(e.message, e.status);
    throw e;
  }
}
