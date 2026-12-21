import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { prisma } from "@/lib/prisma";
import { obrisiPrijavuTim } from "@/lib/protokol/tim-kola";
import { logAdminAkcija } from "@/lib/audit";

/**
 * Prijave za Tim Kola (139). GET — spisak (ime, telefon, mesto, odgovori; vidi ih samo
 * administratorski tim, Politika čl. 30 st. 6). DELETE `?userId=` — prijava nije prihvaćena:
 * red se briše, a u dnevnik izmena ide samo da je prijava uklonjena, bez podataka iz nje.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const prijave = await prisma.timPrijava.findMany({
    orderBy: { createdAt: "desc" },
    include: { user: { select: { pseudonim: true } } },
  });
  return NextResponse.json(
    prijave.map((p) => ({
      userId: p.userId, pseudonim: p.user.pseudonim, imePrezime: p.imePrezime, telefon: p.telefon,
      mesto: p.mesto, cimeSeBavi: p.cimeSeBavi, doprinos: p.doprinos, zasto: p.zasto,
      createdAt: p.createdAt.toISOString(),
    })),
  );
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return await greska("Zahtev nije potpun. Osveži stranu i pokušaj ponovo.", 400);
  await obrisiPrijavuTim(userId);
  await logAdminAkcija(session.user.id, "TIM_PRIJAVA_UKLONJENA", userId);
  return NextResponse.json({ ok: true });
}
