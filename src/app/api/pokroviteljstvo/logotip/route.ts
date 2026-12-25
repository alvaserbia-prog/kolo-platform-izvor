import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PORUKA_SAMO_U_KOLU } from "@/lib/upis-pokrovitelja-pravila";
import { sacuvajLogotip, LogotipGreska } from "@/lib/protokol/logotip-pokrovitelja";

/**
 * POST /api/pokroviteljstvo/logotip — prilaganje logotipa uz prijavu pokroviteljstva
 * (novcem ili dobrima; donacije čl. 16 st. 5, 26 st. 2). Multipart, polje
 * `logotip`: JPG, PNG ili WebP, najviše 1 MB. Vraća javni URL koji prijava nosi
 * u polju `logoUrl`.
 *
 * Isti uslov kao za upis: ko je u Kolu (odluka vlasnika 24.12.2026).
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const ja = await prisma.user.findUnique({ where: { id: session.user.id }, select: { verified: true } });
  if (!ja?.verified) return await greska(PORUKA_SAMO_U_KOLU, 403);

  const fd = await req.formData().catch(() => null);
  const fajl = fd?.get("logotip");
  if (!(fajl instanceof File)) return await greska("Izaberi fajl sa logotipom.", 400);

  try {
    const url = await sacuvajLogotip(fajl);
    return NextResponse.json({ ok: true, url }, { status: 201 });
  } catch (e) {
    if (e instanceof LogotipGreska) return await greska(e.message, e.status);
    throw e;
  }
}
