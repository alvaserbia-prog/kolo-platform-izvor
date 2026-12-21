import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { logAdminAkcija } from "@/lib/audit";
import { TimGreska, postaviKoordinatora, prestanakOdAdmina, zakljuciUgovor } from "@/lib/protokol/tim-kola";

/**
 * POST /api/admin/tim-kola/volonteri/[id]
 * Body: `{ radnja: "UGOVOR" | "PRESTANAK" | "KOORDINATOR", da?: boolean }`
 *
 *  - UGOVOR — ugovor o volontiranju je zaključen (na papiru); volonter postaje aktivan;
 *  - PRESTANAK — upis prestanka (npr. po pisanom obaveštenju volontera);
 *  - KOORDINATOR — koordinator odseka, koga volonteri određuju dogovorom.
 *
 * 🔴 Ime, adresa i datum rođenja iz ugovora se ne upisuju (radnja br. 30).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const radnja = body?.radnja;
  try {
    let r;
    if (radnja === "UGOVOR") r = await zakljuciUgovor(id);
    else if (radnja === "PRESTANAK") r = await prestanakOdAdmina(id);
    else if (radnja === "KOORDINATOR") r = await postaviKoordinatora(id, body?.da);
    else return await greska("Neispravna radnja.", 400);
    await logAdminAkcija(session.user.id, "TIM_KOLA_VOLONTER", id, String(radnja)).catch(() => {});
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
