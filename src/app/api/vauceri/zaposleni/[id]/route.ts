import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { opozoviZaposlenog, odgovorNaGresku } from "@/lib/protokol/pokroviteljstvo-dobrima";

/** DELETE /api/vauceri/zaposleni/[id] — korisnik koji vodi upis uklanja radnika (donacije čl. 32 st. 3). */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    await opozoviZaposlenog(session.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return await odgovorNaGresku(e);
  }
}
