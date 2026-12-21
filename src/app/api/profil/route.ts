import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TransactionType, UserStatus } from "@/generated/prisma/client";
import { gdePseudonim } from "@/lib/pseudonim";
import { smeDaSalje } from "@/lib/doprinos-pravila";
import {
  obrisiOpisePrepisaPriGasenju,
  otpisiZrnoPriGasenju,
  ponistiPrimljenePotvrdePriGasenju,
  ponistiZapisPoenaPriGasenju,
  pseudonimizujIUgasiNalog,
  ukloniOglasePriGasenju,
} from "@/lib/protokol/gasenje-naloga";

/**
 * DELETE /api/profil
 * Korisnik zahteva brisanje naloga (čl. 17 ZZPL — pravo na zaborav).
 *
 * Implementacija Pravilnika čl. 33 — Posledice prestanka statusa:
 * — Aktivno ZRNO prelazi u slobodno, a potom se svo slobodno ZRNO otpisuje
 *   i vraća u raspoloživa ZRNA u Protokolu. Otpis NE pokreće evidentiranje POEN-a
 *   prema obračunskom koeficijentu.
 * — Zapisi POEN-a korisnika poništavaju se, protivzapis Protokola se umanjuje
 *   za isti iznos. Zero-sum invarijanta ostaje očuvana.
 * — Brišu se elektronska adresa i dobrovoljno dostavljeni podaci; anonimizuju
 *   se veze korisnika u grafu verifikacija (User entitet postaje anonimni);
 *   numerička istorija zadržava se pod identifikatorom koji više ne omogućava
 *   identifikaciju.
 *
 * Body: { prenesPoen?: string } — pseudonim primaoca preostalih POEN-a (opciono;
 *   ako nije zadat, POEN-i se poništavaju kao po čl. 33 st. 2)
 *
 * Korake sprovodi `src/lib/protokol/gasenje-naloga.ts` (isti koraci gase i nalog koji
 * je otvorilo maloletno lice); ovde ostaju provera prijave i prenos POEN-a primaocu.
 *
 * Tok:
 * 1. Aktivno ZRNO → slobodno → otpis u Protokol BEZ POEN emisije (čl. 33 st. 1)
 * 2. Anonimizacija grafa verifikacija (čl. 33 st. 4):
 *      — potvrde koje je obrisani DAO ostaju na snazi (dokaz stvarnosti čl. 30,
 *        set 4.7.5): onaj koga je potvrdio zadržava indeks, status i POEN,
 *      — brišu se veze u kojima je obrisani bio POTVRĐENI; POEN emitovan
 *        povodom njih vraća se Protokolu (verifikatoru, nadzorniku — capped na balance),
 *      — veze gde je obrisani bio samo nadzornik ostaju (nadzornikId = null).
 * 3. Poništi POEN balans korisnika (ili prenesi drugom korisniku ako je zadat primalac)
 * 4. Zadruga, gazdinstvo, vaučeri, upis pokrovitelja — zajedničko za sve izlaze
 *    (`ugasiOznakeNaloga` u koraku 5, `poslediceIzlaskaNaloga` posle njega)
 * 5. Obriši aktivne tokene (VerifikacijaToken, PasswordResetToken); anonimizuj User i UserPodaci;
 *    u ISTOJ transakciji `ugasiOznakeNaloga` gasi keš statusa i ostale žive oznake
 * 6. Ukloni oglase i njihov sadržaj (Politika čl. 37 st. 2) — vidi korak 4b
 * 7. Obriši slobodan tekst uz prepise POEN-a (Politika čl. 37 st. 2)
 * 7b. Obriši plan, opis i dokaz operativnog doprinosa, slobodan tekst prigovora i
 *    prijava, prijave grešaka i opis zapisa koji nosi podatak o ličnosti
 *    (`obrisiSadrzajPriPrestanku`; Politika čl. 30 st. 5, 32 st. 7, 37 st. 2;
 *    Pravilnik čl. 55 st. 2) — zove ga `ugasiOznakeNaloga` u transakciji koraka 5,
 *    isto kao pri isključenju i nepostojećem nalogu
 * 8. Zadržaj: numerička istorija transakcija, audit log, KrugBonusLog
 *
 * 🔴 Ovo je PSEUDONIMIZACIJA, ne anonimizacija (set 4.5.1, R-14). `User` red
 * ostaje sa svojim `id`, a nov pseudonim je iz njega izveden — Fondacija u
 * svakom trenutku može ponovo da poveže zapis sa osobom. Zapisi zato i dalje
 * jesu podaci o ličnosti; ograničenje brisanja stoji na čl. 30 st. 3 ZZPL-a
 * (zakonska obaveza čuvanja i integritet evidencije), ne na tvrdnji da su
 * prestali to da budu. Ne vraćati raniju formulaciju.
 */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);

  const userId = session.user.id;

  // Pročitaj telo — opciono ime primaoca preostalih POEN-a
  let primalacPseudonim: string | undefined;
  try {
    const body = await req.json();
    primalacPseudonim = body?.prenesPoen?.trim() || undefined;
  } catch {
    // body nije obavezan
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { status: true, deaktiviranAt: true, tipKorisnika: true },
  });

  if (!user) return await greska("Korisnik nije pronađen.", 404);
  if (user.status === UserStatus.EXCLUDED || user.deaktiviranAt) {
    return await greska("Nalog je već deaktiviran.", 409);
  }

  // --- 1. Otpis ZRNA bez POEN emisije (čl. 33 st. 1) ---
  await otpisiZrnoPriGasenju(userId);

  // --- 2. Veze u lancu poznanstava (čl. 33 st. 4) ---
  // Potvrde koje je nalog DAO ostaju; brišu se samo one koje je primio.
  await ponistiPrimljenePotvrdePriGasenju(userId);

  // --- 3. Prenesi POEN balans ---
  const svezWallet = await prisma.wallet.findUnique({ where: { userId } });
  const balans = svezWallet?.balance ?? 0;

  // 🔴 Prenos POEN-a drugom korisniku pri gašenju naloga je PREPIS, pa prati
  // ISTO pravilo kao prepis (mera P-2 uz R-01) — nikad svoje (`smeDaSalje`). Da je ovde stroži
  // od `/api/transfer`, gašenje naloga bi bilo jedini put na kome zabrana još
  // važi, a to nije pravilo nego ostatak.
  const smeDaPrenese = smeDaSalje(user.tipKorisnika);
  if (primalacPseudonim && !smeDaPrenese) {
    return await greska(
      "Prenos POENA pri gašenju naloga je prepis i ide po istom pravilu kao prepis (Uslovi čl. 14 st. 3). Tvoj zapis se poništava uz protivzapis Protokola.",
      403
    );
  }

  // Negativan zapis (nadoknada, čl. 36 Pravilnika o dokazu stvarnosti) se NAMERNO
  // ne dira: po čl. 33 st. 2 Pravilnika o KOLO sistemu ne poništava se prestankom
  // statusa i ne prelazi na Protokol. Uz to se ime, mesto i broj čuvaju pet godina
  // radi prenosa na nov nalog istog lica (čl. 33 st. 7) — korak 5.
  if (balans > 0) {
    if (primalacPseudonim && smeDaPrenese) {
      // Prenesi zadatom korisniku
      const primalac = await prisma.user.findFirst({
        where: gdePseudonim(primalacPseudonim),
        include: { wallet: true },
      });

      if (!primalac || !primalac.wallet) {
        return await greska("Primalac POENA nije pronađen.", 400);
      }

      await prisma.$transaction(async (tx) => {
        await tx.wallet.update({ where: { userId }, data: { balance: 0 } });
        await tx.wallet.update({ where: { id: primalac.wallet!.id }, data: { balance: { increment: balans } } });
        await tx.transaction.create({
          data: {
            fromWalletId: svezWallet!.id,
            toWalletId: primalac.wallet!.id,
            amount: balans,
            type: TransactionType.TRANSFER,
            description: `Prenos pri deaktivaciji naloga`,
          },
        });
      });
    } else {
      // Poništavanje zapisa POEN-a (čl. 33 st. 2).
      await ponistiZapisPoenaPriGasenju(userId);
    }
  }

  // --- 4. Oglasi i slobodan tekst uz prepise (Politika čl. 37 st. 2) ---
  await ukloniOglasePriGasenju(userId);
  await obrisiOpisePrepisaPriGasenju(userId);

  // --- 5. Pseudonimizacija i gašenje u jednoj transakciji, pa posledice izlaska ---
  // 🔴 Negativan zapis pri istupanju (Pravilnik čl. 33 st. 7, Uslovi čl. 33 st. 3): ime,
  // mesto i broj čuvaju se odvojeno, sa iznosom, pet godina.
  await pseudonimizujIUgasiNalog(userId, { negativanZapis: "ISTUPANJE" });

  return NextResponse.json({ ok: true });
}
