import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { pregledNabavki } from "@/lib/protokol/nabavka-pregled";
import { sesija } from "@/lib/sesija";

/** GET /api/nabavke — registar predloga, spisak nabavki i godišnji pregled (`pregledNabavki`). */
export async function GET() {
  const session = await sesija();
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  return NextResponse.json(await pregledNabavki(session.user.id));
}
