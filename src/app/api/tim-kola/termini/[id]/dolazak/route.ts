import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { TimGreska, zabeleziDolazak } from "@/lib/protokol/tim-kola";

/**
 * POST /api/tim-kola/termini/[id]/dolazak — `{ userId, dosao }`; koordinator odseka ili
 * admin, posle početka termina. Nedolazak povlači posledicu po operativnom čl. 30 st. 2,
 * isključivo u KOLO sistemu, bez novca i bez uticaja na zapis u evidenciji (st. 3).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(await zabeleziDolazak(session.user.id, jeAdmin(session.user), id, body?.userId, body?.dosao));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
