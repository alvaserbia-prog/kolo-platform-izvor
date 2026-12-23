import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { beogradskiDan } from "@/lib/protokol/obracunski-dan";
import { ucitajStatus } from "@/lib/protokol/status";
import { smeAktiviratiZrno } from "@/lib/gornje-kolo-pravila";

// POST /api/zrno/zakljucaj — SLOBODNO → AKTIVNO (period čekanja 1 dan)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Aktivira samo čuvar Kola (Pravilnik čl. 23 st. 2, 28 st. 3): gost Kola
  // upisano ZRNO ne aktivira dok ne bude potvrđen (čl. 22 st. 3), a korisniku je ZRNO
  // zamrznuto (čl. 29 st. 1). Provera se ponavlja i pri izvršenju u ponoć.
  const status = await ucitajStatus(session.user.id);
  if (!status || !smeAktiviratiZrno(status))
    return await greska("ZRNO aktivira samo čuvar Kola.", 403);

  const stanje = await prisma.zrnoStanje.findUnique({ where: { userId: session.user.id } });
  if (!stanje || stanje.slobodno <= 0)
    return await greska("Nemaš slobodnog ZRNA za aktiviranje.", 400);

  const body = await req.json();
  const kolicina = Number(body.kolicina);
  if (!kolicina || kolicina <= 0 || !Number.isInteger(kolicina))
    return await greska("Unesi pozitivan ceo broj ZRNA.", 400);
  if (kolicina > stanje.slobodno)
    return await greska(`Imaš ${stanje.slobodno} slobodnih ZRNA.`, 400);

  const danas = beogradskiDan();

  await prisma.zrnoStatusZahtev.create({
    data: { userId: session.user.id, kolicina, akcija: "ZAKLJUCAJ", date: danas },
  });

  void posaljiAdminAlert(
    "Zahtev za zaključavanje ZRNA",
    `Korisnik: ${session.user.pseudonim}\nKoličina: ${kolicina.toLocaleString("sr-RS")} ZRNA`,
    { mejl: "odmah" }
  );

  return NextResponse.json({ ok: true, poruka: "Zahtev je primljen. ZRNO se aktivira u ponoć." });
}

// DELETE /api/zrno/zakljucaj — povlačenje današnjeg zahteva (aktiviranje) pre ponoći (05.11.2026).
// Zahtev još nije izvršen, pa se ništa ne poništava u evidenciji: status prelazi u
// CANCELLED, kao kad ga Protokol otkaže. 🔴 Samo zahtev sa DANAŠNJIM datumom — noćna
// obrada izvršava zahteve do prethodnog dana, pa se povlačenje nikad ne sudara sa njom.
export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const r = await prisma.zrnoStatusZahtev.updateMany({
    where: { userId: session.user.id, date: beogradskiDan(), status: "PENDING", akcija: "ZAKLJUCAJ" },
    data: { status: "CANCELLED" },
  });
  if (r.count === 0) return await greska("Nema zahteva koji se danas može povući.", 404);
  return NextResponse.json({ ok: true, poruka: "Zahtev je povučen." });
}
