import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { greska } from "@/lib/greska-api";
import { jeMera } from "@/lib/mera-pravila";
import { meraUkljucena } from "@/lib/mera";

/** POST /api/mera { mera } — mera u kojoj prijavljeni gleda POENE. Menja samo prikaz. */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const body = await req.json().catch(() => null);
  if (!meraUkljucena() || !jeMera(body?.mera)) return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  await prisma.user.update({ where: { id: session.user.id }, data: { mera: body.mera } });
  return NextResponse.json({ ok: true });
}
