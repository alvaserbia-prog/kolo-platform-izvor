import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { TimGreska, povuciPrijavu, prijaviNaTermin } from "@/lib/protokol/tim-kola";

/**
 * POST   /api/tim-kola/termini/[id]/prijava — volonter se prijavljuje sam (operativni čl. 30 st. 1).
 * DELETE /api/tim-kola/termini/[id]/prijava — povlačenje bez posledice, najkasnije 24 sata pre početka.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "TIM_KOLA");
  if (zatvoreno) return zatvoreno;
  const { id } = await params;
  try {
    return NextResponse.json(await prijaviNaTermin(session.user.id, id));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const { id } = await params;
  try {
    return NextResponse.json(await povuciPrijavu(session.user.id, id));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
