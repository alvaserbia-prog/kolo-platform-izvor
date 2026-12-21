import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { OperativniGreska, odluciOPrijavi } from "@/lib/protokol/operativni-postupak";

/** POST — odluka o prijavi u zadatku sa odobravanjem (čl. 12 st. 3–5): `{ odobri, razlog }`. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    await odluciOPrijavi(session.user.id, id, { odobri: body.odobri === true, razlog: body.razlog });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof OperativniGreska) return await greska(e.message, e.status);
    throw e;
  }
}
