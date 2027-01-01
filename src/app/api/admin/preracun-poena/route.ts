/**
 * Jednokratan preračun starih zapisa na nove iznose (odluka vlasnika 31.12.2026).
 *
 * GET  — pregled: šta bi se promenilo; ništa se ne upisuje
 * POST — sprovođenje; traži `{ razlika }` iz pregleda koji je čovek video
 *
 * SAMO SUPERADMIN. 🔴 Prelazna radnja: posle pokretanja na produkciji uklanja se.
 */
import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeSuperadmin } from "@/lib/dozvole";
import { preracunajStareZapise } from "@/lib/protokol/preracun-poena";

export const maxDuration = 60;

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !jeSuperadmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  return NextResponse.json(await preracunajStareZapise({ suviHod: true }));
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !jeSuperadmin(session.user)) return await greska("Nemaš pristup ovome.", 403);

  const body = await req.json().catch(() => null);
  // Pregled zastareva čim se upiše nov doprinos; tada se prvo gleda nov pregled.
  const pregled = await preracunajStareZapise({ suviHod: true });
  if (body?.razlika !== pregled.razlika) return NextResponse.json({ ...pregled, zastareo: true }, { status: 409 });

  return NextResponse.json(await preracunajStareZapise({ suviHod: false, adminId: session.user.id }));
}
