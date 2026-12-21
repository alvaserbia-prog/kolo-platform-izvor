import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { odbijPotvrdu, PotvrdaUplateGreska } from "@/lib/protokol/potvrda-uplate";

/**
 * POST /api/admin/donacija/[id]/odbij-potvrdu — Fondacija odbija potvrdu o uplati koja se ne
 * odnosi na tu uplatu, odmah (odluka vlasnika 07.12.2026). Obrazloženje je obavezno; donator se
 * obaveštava, a najava se vraća na čekanje uplate. Ništa se ne upisuje i ne poništava.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  let body: { obrazlozenje?: unknown };
  try {
    body = await req.json();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }
  try {
    await odbijPotvrdu(session.user.id, id, typeof body.obrazlozenje === "string" ? body.obrazlozenje : "");
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PotvrdaUplateGreska) return await greska(e.message, e.status);
    throw e;
  }
}
