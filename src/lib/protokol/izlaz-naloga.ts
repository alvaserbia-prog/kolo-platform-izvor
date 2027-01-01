/**
 * Izlaz naloga iz sistema — prestanak statusa učesnika (Pravilnik čl. 32, 33;
 * Uslovi čl. 30, 32, 33; dokaz stvarnosti čl. 30, 32, 34).
 *
 * Tri izlaza menjaju status naloga i SVA TRI zovu ovaj modul:
 *  - isključenje (`iskljucenje.ts` → `iskljuciKorisnika`, Uslovi čl. 32; zove ga i
 *    poništenje gazdinstva zbog lažne izjave);
 *  - gašenje naloga (`gasenje-naloga.ts`): istupanje (`DELETE /api/profil`, Uslovi
 *    čl. 30) i gašenje naloga koji je otvorilo maloletno lice (`maloletno-lice.ts`,
 *    Pravilnik čl. 52);
 *  - utvrđenje da iza naloga ne stoji stvarna osoba (`lazna-verifikacija.ts` →
 *    `ponistiNepostojeciNalog`, dokaz stvarnosti čl. 32, 34).
 *
 * 🔴 Uzrok koji se ovim zatvara: izlazi su menjali `status` naloga, a keš statusa i
 * druge žive oznake ostajali su — ugašen nalog „obrisani-korisnik-…" je i dalje nosio
 * `verified`, indeks 10, `potvrdjenAt` i REGULARNI. Svaki nov izlaz ide kroz
 * `ugasiOznakeNaloga` (u ISTOJ transakciji sa promenom statusa) i
 * `poslediceIzlaskaNaloga` (VAN nje, pravilo 8). Brana:
 * `__tests__/izlaz-naloga-izvor.test.ts`.
 *
 * 🔴 Šta se NE dira (CLAUDE.md pravila 1, 6): transakcije i zapisi POEN-a, veze u
 * grafu koje je nalog DAO (dokaz stvarnosti čl. 30), potvrde gosta Kola koje je
 * DAO, nadzorni zapisi i predmeti, zapis otvaranja
 * poziva (čuva se dok postoji nalog pozvanog, dokaz stvarnosti čl. 10 st. 4). Negativan zapis
 * ovde ne nastaje — otpis pri istupanju iz gazdinstva ide kroz `prestanakGazdinstva`
 * (četvrti osnov, Pravilnik čl. 17 st. 2 t. 4).
 *
 * 🔴 Negativan zapis pri istupanju i isključenju (Pravilnik čl. 33 st. 7, set 5.1.2):
 * ime, mesto i broj čuva `sacuvajNegativanZapisPriPrestanku`
 * (`negativan-zapis-prestanak.ts`), koju izlaz zove u istoj transakciji PRE ovog
 * modula, jer korak 5 ispod briše ime. Nepostojeći nalog (dokaz stvarnosti čl. 32)
 * red ne čuva — iza njega nema lica na koje bi se zapis preneo; ne čuva ga ni nalog
 * koji je otvorilo maloletno lice (Pravilnik čl. 52 st. 3).
 */
import { Prisma } from "@/generated/prisma/client";
import { preracunajStatusNaloga, posledicePromeneStatusa, prestaoStatus, type PromenaStatusa } from "./status";
import { obrisiIdentitet } from "./identitet";
import { obrisiPreporuke } from "./preporuka";
import { KLJUC_ZAHTEV_POTVRDA } from "./program-potvrda";
import { zatvoriTimKolaPriIzlazu } from "./tim-kola";
import { obrisiSadrzajPriPrestanku } from "./prestanak-sadrzaja";

type Tx = Prisma.TransactionClient;

export type IzlazNaloga = {
  promena: PromenaStatusa;
  /** Čuvari Kola kojima je delegiranje prema ovom nalogu prestalo — dobijaju obaveštenje. */
  delegatori: string[];
  /** Fotografije dokaza operativnog doprinosa koje posledice brišu sa R2 (Politika čl. 30 st. 5). */
  slikeDokaza: string[];
};

/**
 * Gasi sve žive oznake naloga kome je status upravo prestao. Zove se u ISTOJ
 * transakciji u kojoj je nalogu upisan `status = EXCLUDED`, odnosno `deaktiviranAt`
 * (baca ako nije — redosled je deo ugovora).
 *
 * Svaka oznaka i član akta po kome se gasi:
 *  1. keš statusa — `preracunajStatusNaloga` (Pravilnik čl. 32; nalog bez statusa,
 *     i osnivač); veze se ne brišu (dokaz stvarnosti čl. 30);
 *  2. administratorski nivo ADMIN → NONE (admin panel je alat operative, a nalog više
 *     ne učestvuje; superadmin se ne isključuje i ne dira se) i `slotoviPotroseni` → 0
 *     (ukinut brojač, ne sme da preživi kao trag);
 *  3. spisak za poziv — upis i broj telefona se brišu, a poziv koji je ovaj nalog
 *     držao otvoren se oslobađa (dokaz stvarnosti čl. 12 st. 3, Politika čl. 16);
 *  4. preporuke koje je dao i primio (dokaz stvarnosti čl. 20 st. 5);
 *  5. evidencija identiteta (Pravilnik čl. 31 st. 7, 33 st. 4);
 *  6. ime uz javnu donaciju (donacije čl. 12) — `uplatilac` i ugovor se ne diraju;
 *  7. predlog za nabavku (nabavke: „predlog se briše i prestankom statusa");
 *  8. zadruga — svojstvo zadrugara prestaje, ime i pristanak se brišu, pristupnice se
 *     odbijaju (Pravilnik o zadrugama čl. 8);
 *  9. ZRNO — zahtevi na čekanju (upis, otpis, promena stanja) se otkazuju, jer lice
 *     bez statusa ne upisuje ni ne otpisuje (Pravilnik čl. 33 st. 1: otpis pri
 *     prestanku ne evidentira POEN); delegiranje OD naloga prestaje, a delegiranje
 *     KA nalogu se gasi pa delegator glasa sam (Gornje Kolo čl. 14 st. 3: delegat je čuvar);
 *     zatečeno aktivno ZRNO ide u otključavanje kroz `posledicePromeneStatusa`;
 * 10. socijalni programi — prijava na čekanju i aktivna prijava se obustavljaju, uneti
 *     podaci se brišu (programi čl. 7, 21 st. 4), nedovršene potvrde se zatvaraju; nedovršene
 *     potvrde koje se od OVOG naloga traže za tuđe prijave se brišu (programi čl. 5);
 * 11. push pretplate — nalog bez statusa ne prima obaveštenja na uređaj;
 * 12. slobodan tekst, dokazi i opisi (`obrisiSadrzajPriPrestanku`): plan, opis i dokaz
 *     operativnog doprinosa, tekst prigovora i prijava, prijave grešaka, opis zapisa
 *     sa podatkom o ličnosti — pri SVAKOM prestanku statusa (istupanje, isključenje,
 *     nepostojeći nalog; Politika čl. 37 st. 1–2, Pravilnik čl. 55 st. 2).
 *     Fotografije sa R2 briše `poslediceIzlaskaNaloga`.
 * 13. Tim Kola — volontiranje prestaje (lice bez statusa učesnika ne volontira,
 *     operativni čl. 28 st. 1): prijave na termine se brišu (čuvaju se dok traje ugovor),
 *     a datum zaključenja i prestanka ugovora ostaje (Politika čl. 30 st. 8, radnja br. 30);
 * 14. proizvođač domaće hrane — red sa mestom i adresom se briše, pa tačka nestaje sa mape.
 * 15. „Nismo se upoznali lično" na spisku razmena — briše se i ono što je nalog označio i
 *     ono što su drugi označili o njemu.
 */
export async function ugasiOznakeNaloga(tx: Tx, userId: string): Promise<IzlazNaloga> {
  const u = await tx.user.findUnique({
    where: { id: userId },
    select: { status: true, deaktiviranAt: true, admin: true },
  });
  if (!u) throw new Error(`ugasiOznakeNaloga: nalog ${userId} ne postoji`);
  if (!prestaoStatus(u)) {
    throw new Error(`ugasiOznakeNaloga: nalogu ${userId} status nije prestao — prvo se upisuje EXCLUDED ili deaktiviranAt`);
  }
  const sada = new Date();

  // 1. Keš statusa.
  const promena = await preracunajStatusNaloga(tx, userId);

  // 2. Administratorski nivo i ukinut brojač.
  await tx.user.update({
    where: { id: userId },
    // Zadružni admin (U2) gubi nivo i vezu sa zadrugom kao i ADMIN.
    data: {
      slotoviPotroseni: 0,
      ...(u.admin === "ADMIN" ? { admin: "NONE" } : {}),
      ...(u.admin === "ZADRUGA" ? { admin: "NONE", adminZadrugaId: null } : {}),
    },
  });

  // 3. Spisak za poziv.
  await tx.zahtevZaRazgovor.deleteMany({ where: { userId } });
  await tx.zahtevZaRazgovor.updateMany({
    where: { otvorioId: userId },
    data: { otvorioId: null, otvorenDo: null },
  });

  // 4–5. Preporuke i evidencija identiteta.
  await obrisiPreporuke(userId, tx);
  await obrisiIdentitet(userId, tx);

  // 6. Ime uz javnu donaciju.
  await tx.donationRecord.updateMany({
    where: { userId, donatorIme: { not: null } },
    data: { donatorIme: null, imePovucenoAt: sada },
  });

  // 15. „Nismo se upoznali lično" na spisku razmena.
  await tx.razmenaBezSusreta.deleteMany({ where: { OR: [{ clanId: userId }, { gostId: userId }] } });

  // 7. Predlog za nabavku.
  await tx.predlogNabavke.deleteMany({ where: { userId } });

  // 8. Zadruga.
  await tx.krugClanstvo.updateMany({
    where: { userId, leftAt: null },
    data: { leftAt: sada, imePrezime: null, pristanakAt: null },
  });
  await tx.krugPristupnica.updateMany({
    where: { userId, status: "PENDING" },
    data: { status: "REJECTED" },
  });

  // 9. ZRNO — zahtevi i delegiranje.
  await tx.zrnoUpisZahtev.updateMany({ where: { userId, status: "PENDING" }, data: { status: "CANCELLED" } });
  await tx.zrnoOtpisZahtev.updateMany({ where: { userId, status: "PENDING" }, data: { status: "CANCELLED" } });
  await tx.zrnoStatusZahtev.updateMany({ where: { userId, status: "PENDING" }, data: { status: "CANCELLED" } });
  await tx.zrnoDelegacija.deleteMany({ where: { delegatorId: userId } });
  const kaNalogu = await tx.zrnoDelegacija.findMany({
    where: { OR: [{ delegatId: userId }, { zakazaniDelegatId: userId }] },
    select: { delegatorId: true, delegatId: true },
  });
  await tx.zrnoDelegacija.updateMany({ where: { delegatId: userId }, data: { delegatId: null } });
  await tx.zrnoDelegacija.updateMany({
    where: { zakazaniDelegatId: userId },
    data: { zakazaniDelegatId: null, imaZakazano: false },
  });
  // Red bez važećeg i bez zakazanog delegata nema više predmet.
  await tx.zrnoDelegacija.deleteMany({
    where: { delegatorId: { in: kaNalogu.map((d) => d.delegatorId) }, delegatId: null, imaZakazano: false },
  });
  const delegatori = kaNalogu.filter((d) => d.delegatId === userId).map((d) => d.delegatorId);

  // 10. Socijalni programi.
  const prijave = await tx.programEnrollment.findMany({
    where: { userId, status: { in: ["PENDING", "ACTIVE"] } },
    select: { id: true },
  });
  if (prijave.length > 0) {
    const ids = prijave.map((p) => p.id);
    await tx.programEnrollment.updateMany({
      where: { id: { in: ids } },
      data: {
        status: "INACTIVE",
        rejectionReason: "Status učesnika je prestao.",
        metadata: Prisma.DbNull,
      },
    });
    // Isto što `zatvoriPostupakPotvrda`, u ovoj transakciji.
    await tx.programPotvrda.deleteMany({ where: { enrollmentId: { in: ids }, status: "CEKA" } });
    for (const id of ids) {
      await tx.notifikacija.deleteMany({
        where: { kljuc: KLJUC_ZAHTEV_POTVRDA, parametri: { path: ["enrollmentId"], equals: id } },
      });
    }
  }
  await tx.programPotvrda.deleteMany({ where: { verifikatorId: userId, status: "CEKA" } });
  await tx.notifikacija.deleteMany({ where: { userId, kljuc: KLJUC_ZAHTEV_POTVRDA } });

  // 11. Push pretplate.
  await tx.pushPretplata.deleteMany({ where: { userId } });

  // 12. Slobodan tekst, dokazi i opisi (Politika čl. 37 st. 2).
  const novcanik = await tx.wallet.findUnique({ where: { userId }, select: { id: true } });
  const { slike: slikeDokaza } = await obrisiSadrzajPriPrestanku(tx, userId, novcanik?.id ?? null);

  // 14. Proizvođač domaće hrane: mesto i adresa se brišu; upisan POEN ostaje kako jeste.
  await tx.proizvodjacHrane.deleteMany({ where: { userId } });

  // 13. Tim Kola.
  await zatvoriTimKolaPriIzlazu(tx, userId);

  return { promena, delegatori, slikeDokaza };
}

/**
 * Posledice izlaska — VAN transakcije, ne baca (pravilo 8; svaki korak zasebno):
 *
 *  - `posledicePromeneStatusa` za sam nalog, BEZ obaveštenja njemu o statusu: aktivno
 *    ZRNO ide u otključavanje (Pravilnik čl. 33 st. 1);
 *  - vaučeri: uzeti a neiskorišćeni se oslobađaju (nabavke čl. 33), ovlašćenja radnika da
 *    očitavaju vaučere prestaju (donacije čl. 32 st. 3), upis pokrovitelja bez neiskorišćenih
 *    vaučera se briše (donacije čl. 18 st. 4);
 *  - obaveštenja DRUGIMA: delegatorima čije je delegiranje prestalo;
 *  - fotografije dokaza operativnog doprinosa se brišu sa R2.
 */
export async function poslediceIzlaskaNaloga(userId: string, izlaz: IzlazNaloga): Promise<void> {
  try {
    await posledicePromeneStatusa(userId, izlaz.promena.pre, izlaz.promena.posle, { obavestiUcesnika: false });
  } catch (e) {
    console.error("[izlaz] posledice promene statusa", userId, e);
  }

  // Pomoćne funkcije ispod same hvataju greške i ne bacaju.
  const { oslobodiPriGasenjuNaloga, opozoviZaposlenePriGasenjuNaloga } = await import("./pokroviteljstvo-dobrima");
  const { obrisiUpisePriGasenjuNaloga } = await import("./upis-pokrovitelja");
  await oslobodiPriGasenjuNaloga(userId);
  const { oslobodiVaucereLancaPriGasenjuNaloga } = await import("./lanac");
  await oslobodiVaucereLancaPriGasenjuNaloga(userId);
  await opozoviZaposlenePriGasenjuNaloga(userId);
  await obrisiUpisePriGasenjuNaloga(userId);

  // Fotografije dokaza operativnog doprinosa sa R2 (Politika čl. 30 st. 5) —
  // best-effort, ne sme da obori izlaz.
  if (izlaz.slikeDokaza.length > 0) {
    const { obrisiSaR2 } = await import("@/lib/skladiste");
    for (const slika of izlaz.slikeDokaza) {
      await obrisiSaR2(slika).catch((e) => console.error("[izlaz] brisanje dokaza sa R2", userId, e));
    }
  }

  if (izlaz.delegatori.length === 0) return;
  try {
    const { obavesti } = await import("@/lib/notifikacije");
    for (const d of izlaz.delegatori) {
      await obavesti(d, {
        tip: "ZRNO",
        kljuc: "notifikacije.delegiranje_prestalo",
        naslov: "Delegiranje je prestalo",
        tekst:
          "Čuvar Kola kome si delegirao glasačku moć više nema status učesnika, pa je delegiranje prestalo. Glasačka moć ti se vraća; možeš je delegirati drugom čuvaru Kola.",
        link: "/zrno",
        email: false,
      }).catch((e) => console.error("[izlaz] obaveštenje delegatoru", d, e));
    }
  } catch (e) {
    console.error("[izlaz] obaveštenja drugima nisu poslata", userId, e);
  }
}
