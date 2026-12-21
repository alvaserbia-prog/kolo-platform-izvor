import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { TimGreska, mapaTima } from "@/lib/protokol/tim-kola";

/**
 * GET /api/tim-kola — mapa sektora i odseka (otvoren, broj aktivnih volontera, sme li
 * posmatrač da se javi) i sopstveni volonterski zapis (operativni čl. 26–31).
 * Broj volontera je zbir, bez podatka po licu.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  try {
    return NextResponse.json(await mapaTima(session.user.id));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
