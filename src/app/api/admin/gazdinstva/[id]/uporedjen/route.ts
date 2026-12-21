import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeAdmin } from "@/lib/dozvole";
import { oznaciPoredjenje, GazdinstvoGreska } from "@/lib/protokol/gazdinstvo";
import { logAdminAkcija } from "@/lib/audit";

/**
 * POST — Fondacija je ime i prezime nosioca, adresu i BPG iz prijave uporedila sa
 * izvodom iz Registra (Pravilnik o gazdinstvima čl. 3 st. 3). Kad se ne slažu,
 * prijava se vraća na dopunu (`/vrati`). 🔴 Poređenje ne potvrđuje stvarnost (čl. 4 st. 3).
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { admin: true } });
  if (!jeAdmin(me)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  try {
    await oznaciPoredjenje(session.user.id, id);
    // Odluke o gazdinstvima idu u dnevnik izmena (krug 12; ranije 0 od 8 ruta).
    await logAdminAkcija(session.user.id, "GAZDINSTVO_UPOREDJEN", id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof GazdinstvoGreska) return await greska(e.message, e.status);
    throw e;
  }
}
