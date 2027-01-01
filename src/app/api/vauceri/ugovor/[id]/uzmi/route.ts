import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { uzmiVaucer, odgovorNaGresku } from "@/lib/protokol/pokroviteljstvo-dobrima";

/**
 * POST /api/vauceri/ugovor/[id]/uzmi — korisnik uzima vaučer ugovora `id`
 * (nabavke čl. 33). Ko prvi zatraži, dobija vaučer; reda i roka nema (čl. 32 st. 2).
 * Izjava se ne traži: ko vodi upis i njegov radnik ne uzimaju vaučere te firme, a to
 * proverava server (donacije čl. 36, odluka vlasnika 31.12.2026).
 *
 * 🔴 Pristanak na prikaz zapisa o poništenju uz pseudonim se NE traži (čl. 33 st. 2,
 * set 5.3.1, odluka vlasnika 07.12.2026): zapis se prikazuje kao svaki drugi.
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "VAUCERI");
  if (zatvoreno) return zatvoreno;
  const { id } = await params;
  try {
    const r = await uzmiVaucer(session.user.id, id);
    return NextResponse.json({ ok: true, poen: r.poen }, { status: 201 });
  } catch (e) {
    return await odgovorNaGresku(e);
  }
}
