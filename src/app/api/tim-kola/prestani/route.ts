import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { TimGreska, prestani } from "@/lib/protokol/tim-kola";

/** POST /api/tim-kola/prestani — volonter prestaje kad hoće, bez obrazloženja (operativni čl. 29 st. 2). */
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  try {
    return NextResponse.json(await prestani(session.user.id));
  } catch (e) {
    if (e instanceof TimGreska) return await greska(e.message, e.status);
    throw e;
  }
}
