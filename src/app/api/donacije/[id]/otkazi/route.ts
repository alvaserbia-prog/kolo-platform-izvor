import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { otkaziNajavu, PotvrdaUplateGreska } from "@/lib/protokol/potvrda-uplate";

/**
 * POST /api/donacije/[id]/otkazi — donator otkazuje sopstvenu najavu za koju još nije
 * poslao potvrdu o uplati (set 5.3.0, odluka vlasnika 06.12.2026). Ništa nije evidentirano,
 * pa se ništa ne poništava; najava ostaje u istoriji kao otkazana.
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    await otkaziNajavu(session.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PotvrdaUplateGreska) return await greska(e.message, e.status);
    throw e;
  }
}
