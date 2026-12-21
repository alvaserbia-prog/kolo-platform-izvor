import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeSuperadmin } from "@/lib/dozvole";
import { logAdminAkcija } from "@/lib/audit";
import { ispraviIdentitet, procitajImePrezime } from "@/lib/protokol/identitet";

/**
 * POST — izmena imena na profilu preko Fondacije, uz nov dokument, po prigovoru
 * vrste „Ispravka podatka" (Pravilnik čl. 31 st. 3, Uslovi čl. 40). Samo superadmin.
 * Ime dobija oznaku „ime potvrđeno“ sa trenutkom novog poređenja.
 * 🔴 U audit log ide samo činjenica ispravke — ime ne (konvencija `audit.ts`).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeSuperadmin(session.user)) return await greska("Nemaš pristup ovome.", 403);

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const ime = procitajImePrezime(body?.imePrezime);
  if (!ime.ok) return await greska(ime.razlog, 400);

  const postoji = await prisma.userPodaci.findUnique({ where: { userId: id }, select: { punoIme: true } });
  if (!postoji?.punoIme) return await greska("Uz ovaj nalog nema upisanog imena.", 404);

  await ispraviIdentitet(id, ime.imePrezime);
  await logAdminAkcija(session.user.id, "IDENTITET_ISPRAVLJEN", id, "Ispravka po prigovoru „Ispravka podatka“");
  return NextResponse.json({ ok: true });
}
