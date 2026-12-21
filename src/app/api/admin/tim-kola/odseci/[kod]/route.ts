import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { logAdminAkcija } from "@/lib/audit";
import { TimGreska, promeniOdsek } from "@/lib/protokol/tim-kola";

/**
 * POST /api/admin/tim-kola/odseci/[kod] — `{ radnja: "OTVORI" | "ZATVORI", napomena }`.
 * Odsek otvara i zatvara UO (u Fazi 2 UO i Gornje Kolo, operativni čl. 27 st. 3); admin
 * (operativa) upisuje odluku, a napomena kojom se na nju poziva je obavezna.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ kod: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const { kod } = await params;
  const body = await req.json().catch(() => ({}));
  const radnja = body?.radnja;
  if (radnja !== "OTVORI" && radnja !== "ZATVORI") return await greska("Neispravna radnja.", 400);
  try {
    const r = await promeniOdsek(kod, radnja, body?.napomena);
    await logAdminAkcija(session.user.id, "TIM_KOLA_ODSEK", undefined, `${kod}: ${radnja}`).catch(() => {});
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
