import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { greska } from "@/lib/greska-api";
import { prisma } from "@/lib/prisma";
import { validanEmail } from "@/lib/validacija";
import { posaljiPotvrduAdrese } from "@/lib/protokol/potvrda-adrese";

/** Najmanji razmak između dve veze za potvrdu, da se sanduče ne zatrpa. */
const RAZMAK_MINUTA = 10;

/**
 * Potvrda adrese iz profila (Z3; odluka vlasnika 20.12.2026, „po predlogu").
 *  GET   — adresa i da li je potvrđena.
 *  POST  — „Pošalji vezu ponovo": nova veza na postojeću, još nepotvrđenu adresu.
 *  PATCH `{ email }` — izmena adrese: nova adresa je nepotvrđena i na nju odmah ide veza.
 * Obaveštenja imejlom idu samo na potvrđenu adresu (`posaljiEmailKorisniku`).
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const u = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, emailPotvrdjenAt: true } });
  return NextResponse.json({ email: u?.email ?? null, potvrdjena: !!u?.emailPotvrdjenAt });
}

async function prerano(userId: string) {
  const poslednja = await prisma.emailPotvrda.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  return !!poslednja && Date.now() - poslednja.createdAt.getTime() < RAZMAK_MINUTA * 60 * 1000;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const u = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, emailPotvrdjenAt: true } });
  if (!u?.email) return await greska("Nalog nema imejl adresu.", 400);
  if (u.emailPotvrdjenAt) return await greska("Adresa je već potvrđena.", 400);
  if (await prerano(session.user.id)) return await greska("Veza je upravo poslata. Pokušaj ponovo za nekoliko minuta.", 429);
  await posaljiPotvrduAdrese(session.user.id, req.nextUrl.origin);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const body = await req.json().catch(() => ({}));
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!validanEmail(email)) return await greska("Upiši ispravnu imejl adresu.", 400);
  const ja = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } });
  if (ja?.email === email) return await greska("To je već tvoja adresa.", 400);
  if (await prerano(session.user.id)) return await greska("Veza je upravo poslata. Pokušaj ponovo za nekoliko minuta.", 429);
  const zauzeta = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (zauzeta) return await greska("Ova adresa je već na drugom nalogu.", 409);
  await prisma.user.update({ where: { id: session.user.id }, data: { email, emailPotvrdjenAt: null } });
  await posaljiPotvrduAdrese(session.user.id, req.nextUrl.origin);
  return NextResponse.json({ ok: true });
}
