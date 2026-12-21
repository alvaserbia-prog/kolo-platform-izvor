/** POST — pozvani je zatvorio obaveštenje da pozivnica više ne važi (stavka 463). */
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { zatvoriNevazecu } from "@/lib/protokol/pozivnica";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  await zatvoriNevazecu(session.user.id);
  return NextResponse.json({ ok: true });
}
