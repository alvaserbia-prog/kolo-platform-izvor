import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { pregledDonacija } from "@/lib/protokol/donacije-pregled";
import { sesija } from "@/lib/sesija";

/** GET /api/donacije — sopstvene donacije i lista donacija (`pregledDonacija`). */
export async function GET() {
  const session = await sesija();
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const d = await pregledDonacija(session.user.id);
  if (!d) return await greska("Korisnik nije pronađen.", 404);
  return NextResponse.json(d);
}
