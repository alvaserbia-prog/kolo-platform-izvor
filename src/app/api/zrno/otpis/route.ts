import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { beogradskiDan } from "@/lib/protokol/obracunski-dan";
import { ucitajStatus } from "@/lib/protokol/status";
import { smeOtpisatiZrno } from "@/lib/gornje-kolo-pravila";

// POST /api/zrno/otpis — rezervacija otpisa ZRNA (izvršava se u ponoć)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Slobodno ZRNO otpisuje čuvar Kola i gost Kola (Pravilnik čl. 23 st. 2).
  // Korisniku je ZRNO zamrznuto — ne otpisuje ga dok ponovo ne bude verifikovan
  // (čl. 29 st. 1). Provera se ponavlja i pri izvršenju u ponoć.
  const status = await ucitajStatus(session.user.id);
  if (!status || !smeOtpisatiZrno(status))
    return await greska("Upisano ZRNO ti je zamrznuto dok ponovo ne uđeš u Kolo.", 403);

  const kanal = await prisma.zrnoKanal.findUnique({ where: { id: "singleton" } });
  if (!kanal?.isActive) return await greska("Upis i otpis ZRNA još nisu počeli.", 400);

  const stanje = await prisma.zrnoStanje.findUnique({ where: { userId: session.user.id } });
  if (!stanje || stanje.slobodno <= 0)
    return await greska("Nemaš slobodnih ZRNA za otpis.", 400);

  const body = await req.json();
  const kolicina = Number(body.kolicina);
  if (!kolicina || kolicina <= 0 || !Number.isInteger(kolicina))
    return await greska("Unesi pozitivan ceo broj ZRNA.", 400);
  if (kolicina > stanje.slobodno)
    return await greska(`Imaš ${stanje.slobodno} slobodnih ZRNA.`, 400);

  const danas = beogradskiDan();

  const vec = await prisma.zrnoOtpisZahtev.findUnique({
    where: { userId_date: { userId: session.user.id, date: danas } },
  });
  if (vec && vec.status === "PENDING")
    return await greska("Danas već imaš zahtev za otpis.", 400);

  await prisma.zrnoOtpisZahtev.upsert({
    where: { userId_date: { userId: session.user.id, date: danas } },
    create: { userId: session.user.id, kolicina, date: danas },
    update: { kolicina, status: "PENDING" },
  });

  void posaljiAdminAlert(
    "Zahtev za otpis ZRNA",
    `Korisnik: ${session.user.pseudonim}\nKoličina: ${kolicina.toLocaleString("sr-RS")} ZRNA`,
    { mejl: "odmah" }
  );

  return NextResponse.json({ ok: true, poruka: "Zahtev je primljen. Izvršava se u ponoć." });
}

// DELETE /api/zrno/otpis — povlačenje današnjeg zahteva (otpis) pre ponoći (05.11.2026).
// Zahtev još nije izvršen, pa se ništa ne poništava u evidenciji: status prelazi u
// CANCELLED, kao kad ga Protokol otkaže. 🔴 Samo zahtev sa DANAŠNJIM datumom — noćna
// obrada izvršava zahteve do prethodnog dana, pa se povlačenje nikad ne sudara sa njom.
export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const r = await prisma.zrnoOtpisZahtev.updateMany({
    where: { userId: session.user.id, date: beogradskiDan(), status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  if (r.count === 0) return await greska("Nema zahteva koji se danas može povući.", 404);
  return NextResponse.json({ ok: true, poruka: "Zahtev je povučen." });
}
