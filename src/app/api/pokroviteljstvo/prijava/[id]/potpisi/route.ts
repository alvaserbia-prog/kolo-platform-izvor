import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { potpisiPrijavuNovca, PotpisGreska } from "@/lib/protokol/pokroviteljstvo-potpis";

/**
 * POST /api/pokroviteljstvo/prijava/[id]/potpisi — podnosilac potpisuje ugovor o novčanom
 * pokroviteljstvu, sa sopstvenog naloga, jednim dugmetom (čl. 20 st. 1 → čl. 32 st. 1).
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    return NextResponse.json({ ok: true, ...(await potpisiPrijavuNovca(id, session.user.id)) });
  } catch (e) {
    if (e instanceof PotpisGreska) return await greska(e.message, e.status);
    throw e;
  }
}
