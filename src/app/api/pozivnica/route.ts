/**
 * Pozivnica, strana pozvanog (dokaz stvarnosti čl. 15 st. 4; stavke 444–468).
 *
 * GET    — stanje pozivnice prijavljenog naloga (`NEMA`, `NEVAZI`, `CEKA_ODGOVOR`,
 *          `CEKA_POZIVAOCA`) i nadimak pozivaoca.
 * DELETE — pozvani sam uklanja pozivnicu („Ukloni pozivnicu", stavka 463).
 */
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { stanjePozvanog, ukloniPozivnicuPozvanog } from "@/lib/protokol/pozivnica";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  return NextResponse.json(await stanjePozvanog(session.user.id));
}

export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen.", 401);
  await ukloniPozivnicuPozvanog(session.user.id);
  return NextResponse.json({ ok: true });
}
