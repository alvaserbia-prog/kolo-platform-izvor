import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { ponistiPrepis } from "@/lib/protokol/prijava-razmene";

/**
 * POST /api/admin/prijave-razmene/[id]/ponisti  { odluka }
 *
 * Poništava prepis protivzapisom, u punom iznosu — zapis primaoca sme da ode u
 * minus (Pravilnik čl. 17 st. 2 t. 2; isti režim kao nadoknada, st. 3). Obrazloženje je obavezno: ide
 * obema stranama i u revizijski dnevnik.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const odluka = typeof body.odluka === "string" ? body.odluka.trim() : "";
  if (odluka.length < 10) return await greska("Obrazloženje je obavezno, jer se šalje obema stranama.", 400);

  const rez = await ponistiPrepis(id, session.user.id, odluka);
  if (!rez.ok) return await greska(rez.razlog, 400);
  return NextResponse.json({ ok: true, vraceno: rez.vraceno, uMinusu: rez.uMinusu });
}
