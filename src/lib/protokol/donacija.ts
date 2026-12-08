import { prisma } from "@/lib/prisma";
import { obavesti } from "@/lib/notifikacije";
import { TransactionType, DonationStatus } from "@/generated/prisma/client";
import { upisiIdentitet, procitajImePrezime, istoIme } from "./identitet";
import { emitujPoen } from "./emisija";
import { probajEvidentiratiPotvrde } from "./potvrda-poen";
import { ponudiSpisak, donacijaVodiNaSpisak } from "./zahtev-razgovor";
import {
  izracunajPoenZaDonaciju,
  nivoZaKumulativ,
  normalizujUplatioca,
  PORUKA_DETE_NE_DONIRA,
} from "@/lib/donacija-pravila";
import { generisiUgovorODonaciji } from "@/lib/donacija-ugovor";

// Nivoi, koeficijent i obracun POENA zive u `donacija-pravila.ts` (bez Prisme,
// jer ih uvozi i admin ekran u pretrazivacu). Ovde se re-eksportuju, pa server
// i dalje ima jedan ulaz.
export {
  RANG_TABELA,
  KORAK_KOEFICIJENTA,
  nivoZaKumulativ,
  izracunajPoenZaDonaciju,
  pragZaNivo,
  koeficijentZaNivo,
  tabelaZaPrikaz,
  normalizujUplatioca,
} from "@/lib/donacija-pravila";

/**
 * Admin evidentira donaciju i emituje POEN iz Protokola (koeficijentni model).
 * Jedna transakcija sa iznosom = nova donacija × koeficijent nivoa.
 *
 * Javna vs anonimna donacija (Pravilnik o pokroviteljstvu i donacijama čl. 7):
 * - `javno = true` (podrazumevano): evidentira se POEN; ime i prezime donatora
 *   SNIMA se na zapis (`donatorIme`) i prikazuje u listi donacija. Kasnija
 *   izmena profila ga ne menja, ali NIJE trajan: donator ga povlači, a gašenje
 *   naloga ga briše (čl. 12, set 4.6.8). Ulazi u kumulativni nivo.
 * - `javno = false` (anonimna): POEN se NE evidentira (0), zapis NE ulazi u
 *   kumulativni nivo, ime se ne beleži.
 *
 * Napomena: provera „javna donacija zahteva uneto ime i prezime" radi se na
 * ulaznim tačkama (kartično `zapocni`, admin ruta) PRE naplate/potvrde. Ovde se
 * NE baca greška ako ime nedostaje — da naplaćena donacija ne ostane bez POEN-a;
 * `donatorIme` se snima samo kad ime postoji.
 */
export async function evidentirajDonaciju(
  userId: string,
  novaRSD: number,
  options?: {
    existingRecordId?: string;
    adminId?: string;
    javno?: boolean;
    /**
     * Ime uplatioca iz bankovnog izvoda (čl. 6 Pravilnika o pokroviteljstvu i
     * donacijama). Doprinos se evidentira ISKLJUČIVO korisniku čijim je
     * sredstvima uplata izvršena — ovo polje je trag da je to provereno.
     */
    uplatilac?: string | null;
    /** Uplata sa računa otvorenog u inostranstvu (čl. 38 t. 3). */
    straniPriliv?: boolean;
    /**
     * Uplatilac ne stoji uz drugi nalog (mera C-1). Uplata evidentirana „uprkos
     * poklapanju" (zajednički račun) ne potvrđuje stvarnost (dokaz stvarnosti
     * čl. 8 st. 2): dokazuje uplatu, ne jedinstvenost. Izostavljeno znači „nije provereno".
     */
    uplatilacJedinstven?: boolean;
  }
): Promise<{
  poenEmitted: number;
  noviNivo: number;
  noviKumulativ: number;
  kurs: number;
  /** Zapis donacije — pozivna mesta ga koriste za link na ugovor (čl. 14). */
  zapisId: string;
}> {
  const javno = options?.javno ?? true;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      wallet: true,
      podaci: { select: { punoIme: true } },
      // pseudonim ide u ugovor o donaciji (cl. 5b)
      donations: {
        // Samo javne donacije ulaze u kumulativni nivo (anonimne ne nose POEN).
        // Tekući zapis (existingRecordId) se ISKLJUČUJE iz kumulativa — kartični tok
        // ga atomski postavi na CONFIRMED PRE ove funkcije (anti-dupli-callback), pa bi
        // se inače duplo brojao za izračun nivoa.
        where: {
          status: DonationStatus.CONFIRMED,
          javno: true,
          ...(options?.existingRecordId ? { id: { not: options.existingRecordId } } : {}),
        },
        select: { amountRSD: true },
      },
    },
  });

  if (!user) throw new Error("Korisnik nije pronađen.");
  if (!user.wallet) throw new Error("Član nema zapis u Protokolu.");
  if (user.maloletan) throw new Error(PORUKA_DETE_NE_DONIRA);
  // Donirati sme i korisnik koga niko nije uveo u Kolo, i POEN mu se evidentira
  // (R-01, mera M-9). Javna uplata od najmanje `PRAG_POTVRDE_UPLATOM_RSD` mu samo
  // nudi spisak za poziv (dokaz stvarnosti čl. 8, set 4.8.2) — vidi kraj funkcije.

  const dosadaRSD = user.donations.reduce((sum, d) => sum + Number(d.amountRSD), 0);

  const izracun = izracunajPoenZaDonaciju(dosadaRSD, novaRSD);

  // Anonimna donacija ne nosi POEN i ne pomera kumulativni nivo.
  const poen = javno ? izracun.poen : 0;
  const noviKumulativ = javno ? izracun.noviKumulativ : dosadaRSD;
  const noviNivo = javno ? izracun.noviNivo : nivoZaKumulativ(dosadaRSD).nivo;
  const kurs = javno ? izracun.kurs : nivoZaKumulativ(dosadaRSD).kurs;

  // Trajan snapshot imena za javnu donaciju (čl. 7 i 11) — ne menja se kasnije.
  const donatorIme = javno ? user.podaci?.punoIme?.trim() || null : null;

  // Uplatilac iz izvoda (čl. 6). Kad ga pozivno mesto ne prosledi (kartično
  // plaćanje), upisuje se ime samog korisnika — akt traži da platni instrument
  // glasi na donatora, pa je to ono što zapis tvrdi.
  const uplatilac = options?.uplatilac?.trim() || user.podaci?.punoIme?.trim() || null;
  const uplatilacKljuc = normalizujUplatioca(uplatilac);

  // Ugovor o donaciji (čl. 14) — sačinjava se pri potvrdi i SNIMA se na zapis.
  // Jedno mesto za sva tri puta (ručna evidencija, potvrda PENDING zapisa,
  // kartični callback), jer svi prolaze kroz ovu funkciju.
  const zapisId = options?.existingRecordId ?? crypto.randomUUID();
  const ugovorTekst = generisiUgovorODonaciji({
    ime: donatorIme,
    pseudonim: user.pseudonim,
    iznosRSD: novaRSD,
    javno,
    zapisId,
    datum: new Date(),
    uplatilac,
  });

  if (options?.existingRecordId) {
    await prisma.donationRecord.update({
      where: { id: options.existingRecordId },
      data: {
        amountRSD: novaRSD,
        cumulativeRSD: noviKumulativ,
        level: noviNivo,
        poenEmitted: poen,
        javno,
        donatorIme,
        uplatilac,
        uplatilacKljuc,
        straniPriliv: options.straniPriliv ?? false,
        cekaPeriod: poen > 0,
        ugovorTekst,
        status: DonationStatus.CONFIRMED,
        confirmedAt: new Date(),
        confirmedById: options.adminId ?? null,
      },
    });
    // Potvrda o uplati se briše odlukom o prijemu (Registar radnji obrade br. 5, set 5.0.9).
    await prisma.potvrdaUplate.deleteMany({ where: { donationId: options.existingRecordId } });
  } else {
    await prisma.donationRecord.create({
      data: {
        id: zapisId,
        userId,
        amountRSD: novaRSD,
        cumulativeRSD: noviKumulativ,
        level: noviNivo,
        poenEmitted: poen,
        javno,
        donatorIme,
        uplatilac,
        uplatilacKljuc,
        straniPriliv: options?.straniPriliv ?? false,
        cekaPeriod: poen > 0,
        ugovorTekst,
        status: DonationStatus.CONFIRMED,
        confirmedAt: new Date(),
        confirmedById: options?.adminId ?? null,
      },
    });
  }

  // 🔴 Set 5.3.2 (odluka vlasnika O8; Pravilnik čl. 36 st. 3, donacije čl. 6 st. 5):
  // doprinos se ovde samo BELEŽI (`cekaPeriod`), a POEN evidentira noćni obračun u
  // narednom obračunskom periodu — `evidentirajZabelezeneDonacije` ispod. Tada ide i
  // POEN po potvrdi (`probajEvidentiratiPotvrde`).

  // Ime na profilu (Pravilnik čl. 31 st. 2; set 5.3.2, O5): kad se ime sa profila
  // (`donatorIme`) poklapa sa uplatiocem na izvodu, dobija oznaku „ime potvrđeno“
  // (dokument: izvod). Ako se ne poklapaju — ili izvoda nema — ništa se ne menja: ime
  // uplatioca može biti tuđe (zajednički račun). Anonimna donacija i maloletni nalog
  // ne upisuju ništa. Ne baca — donacija je već zabeležena.
  const izvod = options?.uplatilac?.trim() || null;
  if (javno && !user.maloletan && izvod && istoIme(donatorIme, izvod)) {
    const ime = procitajImePrezime(donatorIme);
    if (ime.ok) {
      await upisiIdentitet(userId, ime.imePrezime, "DONACIJA").catch((e) =>
        console.error("[donacija] potvrda imena nije uspela", { userId, e }),
      );
    }
  }

  // Spisak za poziv (dokaz stvarnosti čl. 8 st. 1 t. 2, st. 3; set 4.8.2): javna
  // donacija od praga, jednom uplatom, uz poklapanje uplatioca sa imenom i bez
  // uplatioca uz drugi nalog, korisniku NUDI spisak — obaveštenje sa linkom na
  // „Želim da me neko nazove". Potvrda uplatom je ukinuta: uplata ne verifikuje.
  // 🔴 ANONIMNA DONACIJA NE VODI NA SPISAK: po njoj se ništa ne pripisuje licu.
  // 🔴 Donacija i POEN po njoj ne zavise od ovoga (čl. 12 st. 1). Ne baca.
  if (
    donacijaVodiNaSpisak({
      javno,
      iznosRsd: novaRSD,
      imeSePoklapa: istoIme(donatorIme, izvod),
      uplatilacJedinstven: options?.uplatilacJedinstven === true,
      maloletan: user.maloletan,
    })
  ) {
    await ponudiSpisak(userId, "DONACIJA");
  }

  return { poenEmitted: poen, noviNivo, noviKumulativ, kurs, zapisId };
}

/**
 * Noćni obračun (Pravilnik čl. 36 st. 3, donacije čl. 6 st. 5; set 5.3.2, O8): zabeležen
 * doprinos po javnoj donaciji čiji je prijem utvrđen pre početka ovog obračunskog perioda
 * evidentira se sada, isto kao novčano pokroviteljstvo. Emisija ide jedna po jedna, van
 * transakcije (pravilo 8); red se preuzima uslovnim upisom, pa dva prolaza ne emituju
 * dvaput, a donacija prevedena u anonimnu pre ponoći (`cekaPeriod` ugašen) se preskače.
 *
 * 🔴 IME UPLATIOCA NE IDE U OPIS TRANSAKCIJE (R-03, mera M-3b): ostaje na
 * `DonationRecord.uplatilac`, koji vidi samo Fondacija.
 */
export async function evidentirajZabelezeneDonacije(doTrenutka: Date = new Date()): Promise<number> {
  const redovi = await prisma.donationRecord.findMany({
    where: { cekaPeriod: true, poenTxId: null, status: DonationStatus.CONFIRMED, javno: true, confirmedAt: { lt: doTrenutka } },
    select: { id: true, userId: true, poenEmitted: true },
    orderBy: { confirmedAt: "asc" },
  });
  let evidentirano = 0;
  for (const r of redovi) {
    const preuzet = await prisma.donationRecord.updateMany({
      where: { id: r.id, cekaPeriod: true, poenTxId: null, javno: true },
      data: { cekaPeriod: false },
    });
    if (preuzet.count !== 1) continue;
    const w = await prisma.wallet.findUnique({ where: { userId: r.userId }, select: { id: true } });
    if (!w || r.poenEmitted <= 0) continue;
    try {
      const { transaction } = await emitujPoen(
        w.id,
        r.poenEmitted,
        TransactionType.EMISIJA_DONACIJA,
        `Evidentiran doprinos po donaciji: ${r.poenEmitted.toLocaleString("sr-RS")} POEN`,
        { kljuc: "transakcije.donacija", parametri: { iznos: r.poenEmitted } },
      );
      await prisma.donationRecord.update({ where: { id: r.id }, data: { poenTxId: transaction.id } });
      evidentirano++;
    } catch (e) {
      console.error("[donacija] evidentiranje zabeleženog nije uspelo", { id: r.id, e });
      await prisma.donationRecord.updateMany({ where: { id: r.id, javno: true }, data: { cekaPeriod: true } });
      continue;
    }
    await obavesti(r.userId, {
      tip: "donacija_evidentirana",
      kljuc: "notifikacije.donacija_evidentirana",
      parametri: { iznos: r.poenEmitted },
      naslov: "Doprinos po donaciji je evidentiran",
      tekst: `Zabeležen doprinos po donaciji evidentiran je u obračunskom periodu koji je počeo: ${r.poenEmitted.toLocaleString("sr-RS")} POEN.`,
      link: "/novcanik",
    }).catch(() => {});
    // Javna donacija je jedan od tragova učešća koji otključavaju POEN po potvrdi
    // (dokaz stvarnosti čl. 19); anonimna ne nosi POEN pa ne otključava ništa. Ne baca.
    await probajEvidentiratiPotvrde(r.userId);
  }
  return evidentirano;
}

/**
 * Provera duplikata po uplatiocu (mera C-1 uz R-01).
 *
 * Uplatilac je JEDINI spoljni identitet koji sistem uopšte ima: uplata prolazi
 * kroz banku, koja je identifikaciju već sprovela. Dva naloga sa uplatama istog
 * uplatioca su, po pravilu, isti čovek — što Uslovi čl. 8 zabranjuju, a lanac
 * potvrda ne može da otkrije (verifikator ne zna koliko naloga neko ima).
 *
 * 🔴 Ne blokira samo od sebe — vraća nalaz, a odluku donosi čovek. Legitiman
 * slučaj postoji (uplata sa zajedničkog porodičnog računa), pa bi tvrda zabrana
 * pogađala i njega. Poklapanje zaustavlja evidentiranje dok ga čovek izričito
 * ne potvrdi, i to potvrđivanje ide u revizijski dnevnik.
 */
export async function proveriDuplikatUplatioca(
  userId: string,
  uplatilac: string | null | undefined
): Promise<{ sudar: boolean; pseudonimi: string[] }> {
  const kljuc = normalizujUplatioca(uplatilac);
  if (!kljuc) return { sudar: false, pseudonimi: [] };

  const zapisi = await prisma.donationRecord.findMany({
    where: {
      uplatilacKljuc: kljuc,
      status: DonationStatus.CONFIRMED,
      userId: { not: userId },
    },
    select: { user: { select: { pseudonim: true } } },
    take: 20,
  });
  const pseudonimi = [...new Set(zapisi.map((z) => z.user.pseudonim))];
  return { sudar: pseudonimi.length > 0, pseudonimi };
}
