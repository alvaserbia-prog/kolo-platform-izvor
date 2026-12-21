/**
 * Gašenje naloga — koraci prestanka statusa iz Pravilnika čl. 33 koje dele dva puta:
 *  - istupanje (`DELETE /api/profil`, Uslovi čl. 30);
 *  - gašenje naloga koji je otvorilo maloletno lice (`maloletno-lice.ts`, Pravilnik
 *    čl. 52, Uslovi čl. 7 st. 2).
 *
 * Koraci su izdvojeni iz rute istupanja kad je uveden drugi put koji ih sprovodi: dva
 * mesta sa sopstvenom kopijom koraka razišla bi se pri prvoj izmeni. Pozivalac ih
 * zove OVIM redom; između trećeg i četvrtog istupanje sme da prenese preostali POEN
 * drugom korisniku (prepis), a gašenje naloga maloletnog lica zapis uvek poništava.
 *
 *  1. `otpisiZrnoPriGasenju` — čl. 33 st. 1;
 *  2. `ponistiPrimljenePotvrdePriGasenju` — čl. 33 st. 4;
 *  3. `ponistiZapisPoenaPriGasenju` — čl. 33 st. 2;
 *  4. `ukloniOglasePriGasenju` i `obrisiOpisePrepisaPriGasenju` — Politika čl. 37 st. 2;
 *  5. `pseudonimizujIUgasiNalog` — čl. 33 st. 4, uz `ugasiOznakeNaloga` u istoj
 *     transakciji i `poslediceIzlaskaNaloga` posle nje (`izlaz-naloga.ts`).
 *
 * 🔴 Ovo je PSEUDONIMIZACIJA, ne anonimizacija (set 4.5.1, R-14). `User` red
 * ostaje sa svojim `id`, a nov pseudonim je iz njega izveden — Fondacija u
 * svakom trenutku može ponovo da poveže zapis sa osobom. Zapisi zato i dalje
 * jesu podaci o ličnosti; ograničenje brisanja stoji na čl. 30 st. 3 ZZPL-a
 * (zakonska obaveza čuvanja i integritet evidencije), ne na tvrdnji da su
 * prestali to da budu. Ne vraćati raniju formulaciju.
 *
 * Zadržava se: numerička istorija transakcija, audit log, KrugBonusLog.
 */
import { prisma } from "@/lib/prisma";
import { GazdinstvoStatus, PotvrdaPoenStatus, Prisma, TransactionType, UserStatus } from "@/generated/prisma/client";
import { obrisiSaR2 } from "@/lib/skladiste";
import { POEN_NADZORNIK, POEN_VERIFIKATOR } from "@/lib/protokol/dokaz-stvarnosti";
import { poljaPseudonima } from "@/lib/pseudonim";
import { ugasiOznakeNaloga, poslediceIzlaskaNaloga } from "@/lib/protokol/izlaz-naloga";
import { sacuvajNegativanZapisPriPrestanku } from "@/lib/protokol/negativan-zapis-prestanak";
import type { OsnovPrestanka } from "@/lib/negativan-zapis-prestanak-pravila";

const PROTOKOL_WALLET_ID = "banka-singleton";

type Tx = Prisma.TransactionClient;

/**
 * Korak 1 — otpis ZRNA bez evidentiranja POEN-a (čl. 33 st. 1): aktivno prelazi u
 * slobodno, a svo slobodno se otpisuje i vraća u raspoloživa ZRNA u Protokolu.
 */
export async function otpisiZrnoPriGasenju(userId: string): Promise<void> {
  const zrnoStanje = await prisma.zrnoStanje.findUnique({
    where: { userId },
    select: { aktivno: true, slobodno: true },
  });
  const ukupnoZrna = (zrnoStanje?.aktivno ?? 0) + (zrnoStanje?.slobodno ?? 0);
  if (ukupnoZrna > 0) {
    await prisma.zrnoStanje.update({
      where: { userId },
      data: { aktivno: 0, slobodno: 0 },
    });
    // ZRNA se implicitno vraćaju u raspoloživa Protokola (zrnaUProtokolu = UKUPNO_ZRNA - kodKorisnika);
    // koeficijent se menja jer imenilac raste — što je u skladu sa čl. 25 (obračunski koeficijent).
  }
}

/**
 * Korak 2 — veze u lancu poznanstava (čl. 33 st. 4).
 *
 * 🔴 POTVRDE KOJE JE UGAŠENI NALOG DAO SE NE DIRAJU (dokaz stvarnosti čl. 30, set 4.7.5;
 * odluka vlasnika 18.10.2026: „potvrđen jednom — ako onaj ko te potvrdio izbriše
 * račun, to tebe ne dotiče"). Veza ostaje važeća i u grafu; pseudonim davaoca se
 * pseudonimizuje u koraku 5 kao i svuda. Onaj koga je potvrdio zadržava indeks,
 * status i POEN, a nadzornik svojih 500. Do 4.7.5 su te veze ovde brisane, POEN
 * skidan, a ko nije imao drugu potvrdu vraćan je u NEVERIFIKOVAN — jedan izlazak
 * obarao je sve koje je čovek uveo. Ne vraćati to.
 *
 * Brišu se samo veze u kojima je ugašeni nalog bio POTVRĐENI, i POEN emitovan povodom
 * njih vraća se Protokolu: verifikatoru POEN_VERIFIKATOR, nadzorniku POEN_NADZORNIK.
 * Veze gde je bio nadzornik (a ne strana) ostaju, uz nadzornikId = null.
 * Zero-sum invarijanta očuvana.
 */
export async function ponistiPrimljenePotvrdePriGasenju(userId: string): Promise<void> {
  const vezeKaoVerifikovani = await prisma.verifikacionaVeza.findMany({
    where: { verifikovaniId: userId },
  });

  // 🔴 Od seta 4.6.4 POEN po potvrdi čeka trag stvarnog učešća (dokaz stvarnosti
  // čl. 19), pa veza u stanju ZABELEZEN nije ništa ni emitovala. Povraćaj se zato
  // radi SAMO za veze u stanju EVIDENTIRAN — inače bi protivzapis oduzimao POEN
  // koji ne postoji i pokvario zero-sum.
  const jeUpisan = (v: { poenStatus: PotvrdaPoenStatus }) =>
    v.poenStatus === PotvrdaPoenStatus.EVIDENTIRAN;
  // Nadzornikovih 500 imaju svoje stanje — od seta 4.6.5 i ona čekaju isti uslov, ali
  // nastaju u svom trenutku (upis ishoda nadzora).
  const nadzorUpisan = (v: { nadzorPoenStatus: PotvrdaPoenStatus }) =>
    v.nadzorPoenStatus === PotvrdaPoenStatus.EVIDENTIRAN;

  // Skida POEN od jednog korisnika i vraća Protokolu, najviše do stanja zapisa
  // (Pravilnik čl. 17 st. 2: nijedan korisnik ne može imati negativan zapis POEN-a).
  async function vratiPoenProtokolu(tx: Tx, targetUserId: string, iznos: number, opis: string) {
    if (iznos <= 0) return;
    const w = await tx.wallet.findUnique({ where: { userId: targetUserId } });
    if (!w) return;
    const stvarno = Math.min(w.balance, iznos);
    if (stvarno <= 0) return;
    await tx.wallet.update({
      where: { id: w.id },
      data: { balance: { decrement: stvarno } },
    });
    await tx.wallet.update({
      where: { id: PROTOKOL_WALLET_ID },
      data: { balance: { increment: stvarno } },
    });
    await tx.transaction.create({
      data: {
        fromWalletId: w.id,
        toWalletId: PROTOKOL_WALLET_ID,
        amount: stvarno,
        type: TransactionType.PONISTENJE_ZAPISA,
        description: opis,
      },
    });
  }

  if (vezeKaoVerifikovani.length > 0) {
    await prisma.$transaction(
      async (tx) => {
        // Veze gde je ugašeni nalog VERIFIKOVANI
        for (const v of vezeKaoVerifikovani) {
          if (jeUpisan(v)) {
            // POEN_VERIFIKATOR se vraća Protokolu
            await vratiPoenProtokolu(
              tx,
              v.verifikatorId,
              POEN_VERIFIKATOR,
              `Poništavanje verifikacije zbog brisanja verifikovanog (čl. 33)`
            );
          }
          // POEN_NADZORNIK se proverava ZASEBNO — svoje stanje, svoj trenutak.
          if (nadzorUpisan(v) && v.podlezeNadzoru && v.nadzornikId) {
            await vratiPoenProtokolu(
              tx,
              v.nadzornikId,
              POEN_NADZORNIK,
              `Poništavanje nadzora zbog brisanja verifikovanog (čl. 33)`
            );
          }
        }

        // Obriši veze gde je ugašeni nalog POTVRĐENI. Veze gde je on verifikator
        // ostaju (dokaz stvarnosti čl. 30).
        await tx.verifikacionaVeza.deleteMany({
          where: { verifikovaniId: userId },
        });
      },
      { timeout: 30_000 }
    );
  }

  // Veze gde je ugašeni nalog bio NADZORNIK (a ne strana) — postavi nadzornikId = null.
  // Van gornjeg bloka: važi i kad nalog nije bio potvrđen ni od koga.
  await prisma.verifikacionaVeza.updateMany({
    where: { nadzornikId: userId },
    data: { nadzornikId: null },
  });
}

/**
 * Korak 3 — poništavanje zapisa POEN-a (čl. 33 st. 2): protivzapis Protokola se
 * umanjuje za isti iznos, zero-sum invarijanta ostaje očuvana. Vraća poništen iznos.
 *
 * Negativan zapis se NAMERNO ne dira: po čl. 33 st. 2 ne poništava se prestankom
 * statusa i ne prelazi na Protokol. Kad bi se poništio, izlazak iz sistema bi
 * brisao nadoknadu, a teret bi pao na sve ostale korisnike.
 */
export async function ponistiZapisPoenaPriGasenju(userId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const w = await tx.wallet.findUnique({ where: { userId }, select: { id: true, balance: true } });
    const balans = w?.balance ?? 0;
    if (!w || balans <= 0) return 0;
    await tx.wallet.update({ where: { id: w.id }, data: { balance: 0 } });
    await tx.wallet.update({ where: { id: PROTOKOL_WALLET_ID }, data: { balance: { increment: balans } } });
    await tx.transaction.create({
      data: {
        fromWalletId: w.id,
        toWalletId: PROTOKOL_WALLET_ID,
        amount: balans,
        type: TransactionType.PONISTENJE_ZAPISA,
        description: `Poništavanje POENA pri prestanku statusa (čl. 33 Pravilnika o KOLO sistemu)`,
      },
    });
    return balans;
  });
}

/**
 * Korak 4 — oglasi: uklanjanje sa Pijace i brisanje sadržaja i fotografija.
 *
 * 🔴 Politika čl. 37 st. 2 (ranije čl. 11) od prve verzije obećava da se brišu „podaci u
 * objavljenim oglasima, uključujući fotografije i broj telefona" — a do seta
 * 4.5.1 gašenje naloga oglase NIJE ni dodirivalo. Ostajali su `ACTIVE` i javni i
 * gostu, sa opisom u kome ljudi po pravilu ostave telefon, sa mestom i sa
 * fotografijama na R2. Pseudonim `obrisani-korisnik-…` tu ne pomaže: takav
 * sadržaj identifikuje sam.
 */
export async function ukloniOglasePriGasenju(userId: string): Promise<void> {
  const oglasi = await prisma.marketplaceListing.findMany({
    where: { sellerId: userId },
    select: { id: true, images: true },
  });
  if (oglasi.length > 0) {
    await prisma.marketplaceListing.updateMany({
      where: { sellerId: userId },
      data: {
        status: "UKLONJEN",
        title: "",
        description: "",
        location: null,
        images: [],
        uklonjenAt: new Date(),
        uklonjenRazlog: "Nalog je ugašen (čl. 33 Pravilnika, čl. 37 Politike privatnosti).",
      },
    });
    // Fotografije sa R2 — best-effort, ne sme da obori gašenje naloga.
    for (const o of oglasi) {
      for (const slika of o.images) await obrisiSaR2(slika);
    }
  }
}

/**
 * Korak 4 — slobodan tekst uz prepise POEN-a.
 *
 * Odluka vlasnika (2026-09-10): opis prepisa ostaje vidljiv svima, ali se
 * BRIŠE kad se nalog ugasi. Meri se uzak krug: samo prepisi između DVA
 * korisnička zapisa u kojima je ugašeni nalog jedna strana. Opisi u kojima je
 * Protokol jedna strana su sistemski (osnov emisije, protivzapisi po čl. 33) —
 * oni nose proverljivost evidencije i ostaju.
 */
export async function obrisiOpisePrepisaPriGasenju(userId: string): Promise<void> {
  const novcanik = await prisma.wallet.findUnique({ where: { userId }, select: { id: true } });
  const mojWalletId = novcanik?.id ?? null;
  if (mojWalletId) {
    // 🔴 `NOT: { fromWalletId: null }` je obavezan: Prisma u `not` filter
    // UKLJUČUJE NULL, a emisije Protokola upravo tako izgledaju (`fromWalletId`
    // je null). Bez ovoga bi se brisali i opisi emisija — osnov po kome je POEN
    // upisan, koji je odlukom uz R-13 namerno javan.
    await prisma.transaction.updateMany({
      where: {
        type: TransactionType.TRANSFER,
        description: { not: null },
        NOT: { fromWalletId: null },
        AND: [
          { fromWalletId: { not: PROTOKOL_WALLET_ID } },
          { toWalletId: { not: PROTOKOL_WALLET_ID } },
          { OR: [{ fromWalletId: mojWalletId }, { toWalletId: mojWalletId }] },
        ],
      },
      data: { description: null },
    });
  }
}

export type OpcijePseudonimizacije = {
  /**
   * Osnov po kome se, kad je zapis negativan, ime, mesto i broj čuvaju pet godina
   * (Pravilnik čl. 33 st. 7). `null`: ne čuvaju se — gašenje naloga koji je otvorilo
   * maloletno lice (čl. 52 st. 3).
   */
  negativanZapis: OsnovPrestanka | null;
};

/**
 * Korak 5 — pseudonimizacija i gašenje u jednoj transakciji, pa posledice izlaska
 * VAN nje (pravilo 8). Ugašen nalog nosi `status = EXCLUDED` i `deaktiviranAt`;
 * adresa se briše, pa se ista adresa može ponovo registrovati.
 */
export async function pseudonimizujIUgasiNalog(userId: string, opcije: OpcijePseudonimizacije): Promise<void> {
  const nalog = await prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } });

  const izlaz = await prisma.$transaction(async (tx) => {
    // 🔴 Negativan zapis pri istupanju (Pravilnik čl. 33 st. 7, Uslovi čl. 33 st. 3):
    // PRE nego što se ispod obrišu mesto i broj, a u `ugasiOznakeNaloga` ime, čuvaju se
    // odvojeno, sa iznosom, pet godina. Brisanje naloga u minusu se ne zabranjuje.
    if (opcije.negativanZapis) await sacuvajNegativanZapisPriPrestanku(tx, userId, opcije.negativanZapis);

    // Obriši aktivne autentifikacione i verifikacione tokene
    await tx.verifikacijaToken.deleteMany({ where: { korisnikId: userId } });
    await tx.passwordResetToken.deleteMany({ where: { userId } });

    // Obriši dnevnik aktivnosti (poseta stranica) — lični podatak, ne čuva se
    // posle prestanka statusa (za razliku od numeričke istorije transakcija).
    await tx.aktivnostLog.deleteMany({ where: { userId } });

    // Obriši napuštene pseudonime — i oni su trag o nalogu (čl. 33, pseudonimizacija).
    // Posledica: ranija imena ovog naloga postaju slobodna za druge, što je ovde
    // ispravno — nalog više ne postoji, pa nema šta da se zaštiti od preuzimanja.
    await tx.pseudonimIstorija.deleteMany({ where: { userId } });

    // Preporuke (dokaz stvarnosti čl. 20 st. 5), spisak za poziv i broj telefona (dokaz stvarnosti
    // čl. 9 st. 2, 12 st. 3), evidencija identiteta (čl. 31) i ime uz javnu donaciju (donacije
    // čl. 12) gasi `ugasiOznakeNaloga` niže, posle upisa `deaktiviranAt`.
    // Zapis o tome koji je član Kola otvorio ime i broj OVOG naloga čuva se dok
    // postoji nalog pozvanog (dokaz stvarnosti čl. 10 st. 4; radnja br. 24) — briše se sada.
    // Zapisi u kojima je ovaj nalog OTVORIO tuđe podatke pripadaju pozvanima i ostaju.
    await tx.zapisOtvaranjaPoziva.deleteMany({ where: { pozvaniId: userId } });

    // Plan, opis i dokaz operativnog doprinosa, slobodan tekst prigovora i prijava,
    // prijave grešaka i opis zapisa koji nosi podatak o ličnosti (Pravilnik čl. 55
    // st. 2) briše `ugasiOznakeNaloga` niže (`obrisiSadrzajPriPrestanku`), za svaki
    // izlaz; fotografije sa R2 briše `poslediceIzlaskaNaloga`.

    // Izvod iz RPG koji je otpremio, odnosno izvod gazdinstva u prijavi kojom
    // upravlja, a o kojoj još nije odlučeno (Pravilnik o gazdinstvima čl. 3 st. 3–4).
    await tx.izvodRpg.deleteMany({
      where: {
        OR: [
          { otpremioId: userId },
          {
            gazdinstvo: {
              upravljaId: userId,
              status: { in: [GazdinstvoStatus.NACRT, GazdinstvoStatus.NA_PREGLEDU, GazdinstvoStatus.VRACENO] },
            },
          },
        ],
      },
    });

    // Pseudonimizuj lične podatke User entiteta
    await tx.user.update({
      where: { id: userId },
      data: {
        email: null,
        passwordHash: null,
        ...poljaPseudonima(`obrisani-korisnik-${userId.slice(0, 8)}`),
        telefon: null,
        location: null,
        avatar: null,
        oauthProvider: null,
        oauthId: null,
        // Token za odjavu sa mejlova više nema svrhu (email je obrisan) — brišemo
        // ga da ne ostane trajan identifikator vezan za nalog.
        emailOdjavaToken: null,
        status: UserStatus.EXCLUDED,
        deaktiviranAt: new Date(),
      },
    });

    // Dobrovoljno uneti podaci (čl. 33 st. 4)
    await tx.userPodaci.updateMany({
      where: { userId },
      data: { punoIme: null, opis: null },
    });

    // Prestanak statusa (čl. 32, 33): keš statusa, spisak za poziv, preporuke,
    // evidencija identiteta (čl. 31), ime uz javnu donaciju (donacije čl. 12;
    // `uplatilac` se ne dira), zadruga, ZRNO zahtevi i delegiranje, programi, push
    // pretplate… — JEDNA funkcija za svaki izlaz (`izlaz-naloga.ts`).
    // 🔴 Veze koje je nalog DAO ostaju (dokaz stvarnosti čl. 30).
    return ugasiOznakeNaloga(tx, userId);
  });

  // Posledice izlaska — VAN transakcije, ne bacaju (pravilo 8): istupanje iz
  // gazdinstva, oslobađanje vaučera, opoziv zaposlenih, brisanje upisa pokrovitelja
  // i fotografija dokaza operativnog doprinosa sa R2.
  await poslediceIzlaskaNaloga(userId, izlaz);

  // Obriši avatar sa R2 (ako je tamo) — sprečava orphan fajlove. Legacy
  // base64/Blob avatari se preskaču unutar obrisiSaR2. Ne sme da obori gašenje.
  await obrisiSaR2(nalog?.avatar);
}
