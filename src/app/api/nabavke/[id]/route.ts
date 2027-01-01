import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { pregledNabavke } from "@/lib/protokol/nabavka-pregled";
import { sesija } from "@/lib/sesija";

/** GET /api/nabavke/[id] — kartica nabavke; šta ko vidi odlučuje `pregledNabavke`. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await sesija();
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const n = await pregledNabavke((await params).id, session.user);
  if (!n) return await greska("Nabavka nije pronađena.", 404);
  return NextResponse.json(n);
}
