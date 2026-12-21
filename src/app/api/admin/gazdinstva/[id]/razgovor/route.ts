import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeAdmin } from "@/lib/dozvole";
import { oznaciRazgovor, GazdinstvoGreska } from "@/lib/protokol/gazdinstvo";
import { logAdminAkcija } from "@/lib/audit";

/**
 * POST — Fondacija je pre odobrenja razgovarala sa NOSIOCEM gazdinstva (Pravilnik o
 * gazdinstvima čl. 8, set 4.8.2). Sa ostalim članovima se po tom članu ne razgovara.
 * Beleži se samo da je razgovor obavljen; broj se briše odlukom o prijavi.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { admin: true } });
  if (!jeAdmin(me)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  try {
    await oznaciRazgovor(session.user.id, id);
    // Odluke o gazdinstvima idu u dnevnik izmena (krug 12; ranije 0 od 8 ruta).
    await logAdminAkcija(session.user.id, "GAZDINSTVO_RAZGOVOR", id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof GazdinstvoGreska) return await greska(e.message, e.status);
    throw e;
  }
}
