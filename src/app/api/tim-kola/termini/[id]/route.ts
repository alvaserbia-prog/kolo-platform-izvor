import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { TimGreska, otkaziTermin } from "@/lib/protokol/tim-kola";

/** DELETE /api/tim-kola/termini/[id] — otkazivanje termina pre početka; koordinator ili admin. Prijavljenima nema posledice. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    return NextResponse.json(await otkaziTermin(session.user.id, jeAdmin(session.user), id));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
