import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeAdmin, jeSuperadmin } from "@/lib/dozvole";
import { DomacaHranaGreska, odobriProizvodjaca, ponistiProizvodjaca, vratiProizvodjaca } from "@/lib/protokol/domaca-hrana";

/**
 * POST { odluka: "ODOBRI" | "VRATI" | "PONISTI", razlog? } — odluka Fondacije o proizvođaču
 * domaće hrane. Poništenje otpisuje POEN i kad zapis ode u minus, pa ga donosi samo superadmin.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { admin: true } });
  if (!jeAdmin(me)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  try {
    if (b?.odluka === "ODOBRI") await odobriProizvodjaca(session.user.id, id);
    else if (b?.odluka === "VRATI") await vratiProizvodjaca(session.user.id, id, b?.razlog);
    else if (b?.odluka === "PONISTI") {
      if (!jeSuperadmin(me)) return await greska("Nemaš pristup ovome.", 403);
      await ponistiProizvodjaca(session.user.id, id, b?.razlog);
    } else return await greska("Nepoznata odluka.", 400);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof DomacaHranaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
