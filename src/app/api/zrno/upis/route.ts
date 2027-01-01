import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ucitajStatus } from "@/lib/protokol/status";
import { smeUpisatiZrno } from "@/lib/gornje-kolo-pravila";
import { prisma } from "@/lib/prisma";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { MINIMUM_POEN_ZA_UPIS_ZRNA, najviseZaUpisZrna, procenatUpisaZaPrikaz, upisZrnaOtvoren, vazeciPromilUpisa } from "@/lib/protokol/zrno";
import { beogradskiDan } from "@/lib/protokol/obracunski-dan";
import { proveriDaJeDeoPoceo } from "@/lib/protokol/pocetak-delova";

// POST /api/zrno/upis — rezervacija upisa ZRNA (izvršava se u ponoć)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Deo koji još nije počeo (Z1): radnju odbija server.
  const nijePoceo = await proveriDaJeDeoPoceo("ZRNO");
  if (nijePoceo) return nijePoceo;
  // Set 4.8.2 (Pravilnik čl. 22 st. 3): ZRNO upisuje član Kola i član bez
  // potvrde; korisnik i dete ne upisuju. Gost Kola upisom ne postaje čuvar
  // Kola i ZRNO ne aktivira dok ne bude potvrđen. Status se čita iz baze, ne iz
  // sesije (sesija se osvežava sa zakašnjenjem).
  const status = await ucitajStatus(session.user.id);
  if (!status || !smeUpisatiZrno(status))
    return await greska("ZRNO upisuje ko je u Kolu.", 403);

  // ZRNO se upisuje od Faze 2, pod istim uslovima za sve, i za osnivače (Pravilnik
  // čl. 22 st. 1; osnivački čl. 9) — izuzetka za osnivača nema.
  const kanal = await prisma.zrnoKanal.findUnique({ where: { id: "singleton" } });
  if (!upisZrnaOtvoren(kanal)) return await greska("Upis i otpis ZRNA još nisu počeli.", 400);

  const wallet = await prisma.wallet.findUnique({ where: { userId: session.user.id }, select: { balance: true } });
  if (!wallet || wallet.balance < MINIMUM_POEN_ZA_UPIS_ZRNA)
    return await greska(`Za upis ZRNA treba najmanje ${MINIMUM_POEN_ZA_UPIS_ZRNA.toLocaleString("sr-RS")} POENA u zapisu.`, 400);

  const body = await req.json();
  const poenIznos = Number(body.poenIznos);
  // POEN je ceo broj (pravilo 7) — decimalan iznos bi pao na koloni INTEGER.
  if (!Number.isInteger(poenIznos) || poenIznos <= 0)
    return await greska("Unesi pozitivan broj POENA.", 400);

  // Najviše deo evidentiranih POEN-a po važećem stepenu (čl. 22 st. 4)
  const promil = vazeciPromilUpisa(kanal);
  const maxPoen = najviseZaUpisZrna(wallet.balance, promil);
  if (poenIznos > maxPoen)
    return await greska(`Najviše ${maxPoen.toLocaleString("sr-RS")} POENA na dan (${procenatUpisaZaPrikaz(promil, "sr-RS")}% tvog zapisa).`, 400);

  const danas = beogradskiDan();

  const vec = await prisma.zrnoUpisZahtev.findUnique({
    where: { userId_date: { userId: session.user.id, date: danas } },
  });
  if (vec && vec.status === "PENDING")
    return await greska("Danas već imaš zahtev za upis.", 400);

  await prisma.zrnoUpisZahtev.upsert({
    where: { userId_date: { userId: session.user.id, date: danas } },
    create: { userId: session.user.id, poenIznos, date: danas },
    update: { poenIznos, status: "PENDING" },
  });

  void posaljiAdminAlert(
    "Zahtev za upis ZRNA",
    `Korisnik: ${session.user.pseudonim}\nIznos: ${poenIznos.toLocaleString("sr-RS")} POEN`,
    { mejl: "odmah" }
  );

  return NextResponse.json({ ok: true, poruka: "Zahtev je primljen. Izvršava se u ponoć." });
}

// DELETE /api/zrno/upis — povlačenje današnjeg zahteva (upis) pre ponoći (05.11.2026).
// Zahtev još nije izvršen, pa se ništa ne poništava u evidenciji: status prelazi u
// CANCELLED, kao kad ga Protokol otkaže. 🔴 Samo zahtev sa DANAŠNJIM datumom — noćna
// obrada izvršava zahteve do prethodnog dana, pa se povlačenje nikad ne sudara sa njom.
export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const r = await prisma.zrnoUpisZahtev.updateMany({
    where: { userId: session.user.id, date: beogradskiDan(), status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  if (r.count === 0) return await greska("Nema zahteva koji se danas može povući.", 404);
  return NextResponse.json({ ok: true, poruka: "Zahtev je povučen." });
}
