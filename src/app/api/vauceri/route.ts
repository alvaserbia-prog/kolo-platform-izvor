import { NextResponse } from "next/server";
import { spisakVaucera } from "@/lib/protokol/vauceri-spisak";
import { sesija } from "@/lib/sesija";

/** GET /api/vauceri — ponuda vaučera i „Moji vaučeri"; šta ko vidi odlučuje `spisakVaucera`. */
export async function GET() {
  const session = await sesija();
  return NextResponse.json(await spisakVaucera(session?.user.id ?? null));
}
