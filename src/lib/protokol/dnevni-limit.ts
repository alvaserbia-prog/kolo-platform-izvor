/**
 * Dnevni limit programa podrške i operativnog doprinosa — čitanje činilaca iz baze
 * (Pravilnik o operativnom doprinosu čl. 20, set 5.2.0). Formula je u
 * `src/lib/dnevni-limit-pravila.ts`; ovde se samo broji.
 *
 * 🔴 Šta se broji (čl. 20 st. 2), i zašto baš tako:
 *  - razmena je `USLOV_RAZMENE` (prepis od najmanje 100 POEN-a, bez Protokola), a obe
 *    strane su punoletni, živi nalozi — ista definicija kao u pokazateljima i u
 *    `docs/merenje-stanja.md` (pravilo 19); dete ne ulazi ni u jedan broj;
 *  - A i N su BROJEVI lica: iz prepisa se čita samo skup novčanika koji su u njima
 *    učestvovali. 🔴 Nijedan upit ne grupiše prepise po paru strana i ništa odavde ne
 *    vraća identifikator lica (praćenje obrazaca prepisa je odbijena mera);
 *  - N′ se ne rekonstruiše iz istorije oglasa (baza ne pamti kad je oglas bio aktivan),
 *    nego se čita iz činilaca zabeleženih pre 30 perioda (st. 6); kad ih nema, N′ = N.
 *
 * 🔴 Modul ne menja stanje: noćni obračun (`programi.ts`) beleži činioce uz svoj red
 * `DailyEmissionSummary`, a ekrani ovde samo čitaju procenu.
 */
import { prisma } from "@/lib/prisma";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { USLOVI_STATUSA } from "@/lib/admin-clanovi";
import { USLOV_RAZMENE } from "@/lib/razmena-brojac-pravila";
import { opticajNaPocetkuPerioda } from "@/lib/programi-iznosi-pravila";
import {
  PERIODA_RAZMENE,
  PERIODA_ZIVOG_PONUDJACA,
  dnevniLimit,
  procitajCinioce,
  type CiniociLimita,
} from "@/lib/dnevni-limit-pravila";
import { beogradskiDan, danObracuna, ponocUSrbiji, prethodniDan } from "./obracunski-dan";
import { TransactionType } from "@/generated/prisma/client";

export * from "@/lib/dnevni-limit-pravila";

const PROTOKOL_WALLET_ID = "banka-singleton";
const ZIV_PUNOLETAN = { ...USLOV_CLANA_U_SPISKU, maloletan: false } as const;
const PONUDA = { status: "ACTIVE" as const, tip: "PONUDA" as const };

/** Dan pomeren za `n` kalendarskih dana (oblik iz `beogradskiDan`: UTC ponoć). */
function pomeriDan(dan: Date, n: number): Date {
  const d = new Date(dan);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

/**
 * O — ukupan broj POEN-a evidentiranih na početku obračunskog perioda koji prolaz
 * za `danas` zatvara (čl. 20 st. 2 t. 4).
 *
 * 🔴 Ne čita se stanje Protokola u trenutku obračuna: tokom dana opticaj raste
 * (donacije, potvrde, prvi oglasi), pa bi limit zavisio od toga koliko je kasno
 * obračun pokrenut. Od današnjeg stanja se oduzima svako kretanje Protokola od
 * početka perioda.
 *
 * Izuzete su emisije programa i operativnog doprinosa (`EMISIJA_PROGRAM`,
 * `EMISIJA_OPERATIVNI`): nastaju samo u noćnom prolazu, a prolaz koji se izvršio
 * posle ponoći zatvarao je PRETHODNI period — njegov iznos je deo stanja na
 * početku ovog. Tekući prolaz u ovom trenutku još ništa nije upisao.
 */
export async function opticajZaLimit(danas: Date): Promise<number> {
  const od = ponocUSrbiji(prethodniDan(danas));
  const izuzeti = [TransactionType.EMISIJA_PROGRAM, TransactionType.EMISIJA_OPERATIVNI];
  const [protokol, ulaz, izlaz] = await Promise.all([
    prisma.wallet.findUnique({ where: { id: PROTOKOL_WALLET_ID }, select: { balance: true } }),
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { toWalletId: PROTOKOL_WALLET_ID, createdAt: { gte: od }, type: { notIn: izuzeti } },
    }),
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { fromWalletId: PROTOKOL_WALLET_ID, createdAt: { gte: od }, type: { notIn: izuzeti } },
    }),
  ]);
  return opticajNaPocetkuPerioda({
    stanjeProtokolaSada: protokol?.balance ?? 0,
    ulazUProtokolOdPocetka: ulaz._sum.amount ?? 0,
    izlazIzProtokolaOdPocetka: izlaz._sum.amount ?? 0,
  });
}

/**
 * Činioci i dnevni limit za obračunski period koji noćni prolaz za `danas` zatvara
 * (`prethodniDan(danas)`). Isti poziv daje i procenu za period u toku, kad je `danas`
 * sutrašnji dan — tada je N izmeren sada, a ne na kraju perioda.
 */
export async function dnevniLimitZaDan(danas: Date): Promise<{ cinioci: CiniociLimita; limit: number }> {
  const kraj = ponocUSrbiji(danas);
  const od30 = ponocUSrbiji(pomeriDan(danas, -PERIODA_RAZMENE));
  const od60 = ponocUSrbiji(pomeriDan(danas, -2 * PERIODA_RAZMENE));
  const od90 = ponocUSrbiji(pomeriDan(danas, -PERIODA_ZIVOG_PONUDJACA));
  const pocetak = od60 < od90 ? od60 : od90;

  const [opticaj, prepisi, saPonudom, ucesnici, zabelezeno] = await Promise.all([
    opticajZaLimit(danas),
    // Samo iznos, vreme i dva novčanika po prepisu — bez grupisanja po paru strana.
    prisma.transaction.findMany({
      where: {
        ...USLOV_RAZMENE,
        createdAt: { gte: pocetak, lt: kraj },
        fromWallet: { user: ZIV_PUNOLETAN },
        toWallet: { user: ZIV_PUNOLETAN },
      },
      select: { amount: true, createdAt: true, fromWalletId: true, toWalletId: true },
    }),
    prisma.user.findMany({
      where: { ...ZIV_PUNOLETAN, listings: { some: PONUDA } },
      select: { wallet: { select: { id: true } } },
    }),
    // K — učesnici: član bez potvrde, član Kola, čuvar Kola, osnivač (punoletni, živi).
    prisma.user.count({ where: { AND: [USLOV_CLANA_U_SPISKU, USLOVI_STATUSA.verifikovan] } }),
    // N′ — zabeležen u redu prolaza koji je zatvorio period 30 perioda ranije.
    prisma.dailyEmissionSummary.findUnique({
      where: { date: pomeriDan(danas, -PERIODA_RAZMENE) },
      select: { cinioci: true },
    }),
  ]);

  let razmena = 0;
  const lica = new Set<string>();
  const licaPre = new Set<string>();
  const zivi = new Set<string>();
  for (const p of prepisi) {
    const strane = [p.fromWalletId, p.toWalletId].filter((w): w is string => !!w);
    if (p.createdAt >= od90) strane.forEach((w) => zivi.add(w));
    if (p.createdAt >= od30) {
      razmena += p.amount;
      strane.forEach((w) => lica.add(w));
    } else if (p.createdAt >= od60) {
      strane.forEach((w) => licaPre.add(w));
    }
  }

  const ponudjaci = saPonudom.filter((u) => u.wallet && zivi.has(u.wallet.id)).length;
  const ranije = procitajCinioce(zabelezeno?.cinioci);

  const cinioci: CiniociLimita = {
    razmena,
    lica: lica.size,
    licaPre: licaPre.size,
    ponudjaci,
    ponudjaciPre: ranije ? ranije.ponudjaci : ponudjaci,
    ponudjaciPreZabelezeni: ranije !== null,
    opticaj,
    ucesnici,
  };
  return { cinioci, limit: dnevniLimit(cinioci) };
}

/**
 * Limit za prikaz uz današnji obračun: zabeležen u današnjem redu kad postoji, a
 * inače izračunat isto kao što bi ga izračunao prolaz (npr. pre prvog prolaza).
 * Zatečeni redovi bez činilaca vraćaju `cinioci: null` (pravilo 11).
 */
export async function dnevniLimitDanas(sada: Date = new Date()): Promise<{ cinioci: CiniociLimita | null; limit: number }> {
  const danas = danObracuna(sada);
  const red = await prisma.dailyEmissionSummary.findUnique({
    where: { date: danas },
    select: { limit: true, cinioci: true },
  });
  if (red) return { limit: red.limit, cinioci: procitajCinioce(red.cinioci) };
  return dnevniLimitZaDan(danas);
}

/** Procena limita za obračunski period u toku (obračunava ga naredna ponoć). */
export async function procenaTekucegLimita(sada: Date = new Date()): Promise<{ cinioci: CiniociLimita; limit: number }> {
  return dnevniLimitZaDan(pomeriDan(beogradskiDan(sada), 1));
}
