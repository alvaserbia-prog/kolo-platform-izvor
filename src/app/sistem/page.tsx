import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { javnaRangListaNovca } from "@/lib/protokol/pokrovitelj";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dohvatiSaldoFondacije } from "@/lib/protokol/fondacija";
import { dnevniPregledPrograma, labelPrograma } from "@/lib/protokol/programi";
import { opisTransakcije } from "@/lib/prevod-servera";
import { USLOV_RAZMENE, jeRazmenaVaucerom, straneVidiKandidat } from "@/lib/razmena-brojac-pravila";
import { idZapisaRazmenaVaucerom, razmeneVaucerom } from "@/lib/protokol/razmene-vaucerom";
import { dnevniLimitDanas } from "@/lib/protokol/dnevni-limit";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { rangMesta, RAZMENA_NA_KARTICI } from "@/lib/sistem-kartice-pravila";
import { uslovPonudeVaucera } from "@/lib/protokol/ponuda-vaucera";
import SistemKlijent from "./SistemKlijent";
import { danasnjeStanje } from "@/lib/protokol/pokazatelji";
import { USLOVI_STATUSA } from "@/lib/admin-clanovi";
import { pokroviteljiZaMapu } from "@/lib/protokol/upis-pokrovitelja";
import { proizvodjaciZaMapu } from "@/lib/protokol/domaca-hrana";

/** Živ nalog (CLAUDE.md pravilo 19; `docs/merenje-stanja.md`). */
const ZIV_NALOG = { oauthPending: false, deaktiviranAt: null, status: "ACTIVE" } as const;
/**
 * Razmena se broji samo kad su OBE strane živi nalozi — isti uslov kao naslovna
 * (`src/app/page.tsx`), da dve stranice sa istom brojkom ne mere dva skupa
 * (pregled ekipe, 24.10.2026). Ide uz `USLOV_RAZMENE` u broj, „danas", zbir i spisak.
 */
const ZIVE_STRANE = {
  fromWallet: { user: USLOV_CLANA_U_SPISKU },
  toWallet: { user: USLOV_CLANA_U_SPISKU },
};
import { SEKCIJE, STARE_SEKCIJE, type Sekcija } from "./sekcije";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sistem");
  return pageMetadata({ title: `${t("naslov_stranice")} — KOLO`, description: t("meta_opis"), path: "/sistem" });
}

export default async function SistemPage({
  searchParams,
}: {
  searchParams: Promise<{ sekcija?: string }>;
}) {
  // Stranica je javna (odluka vlasnika, 24.10.2026). Gost vidi kartice i zbirove;
  // spiskove (zapisi, razmene, korisnici) server za njega NE čita —
  // Politika privatnosti čl. 11 st. 4: neprijavljenom samo agregat.
  const session = await getServerSession(authOptions);
  const gost = !session;

  // Sekcija iz URL-a (npr. ?sekcija=lokacije) — back navigacija vraća na istu sekciju.
  const { sekcija } = await searchParams;
  // Pun spisak korisnika sa pretragom ima svoju stranu (21.12.2026); stara adresa vodi na nju.
  if (sekcija === "clanovi" && session?.user.verified) redirect("/korisnici");
  const pocetnaSekcija: Sekcija = (SEKCIJE as readonly string[]).includes(sekcija ?? "")
    ? (sekcija as Sekcija)
    : (STARE_SEKCIJE[sekcija ?? ""] ?? "nijedan");

  const verified = !!session?.user.verified;

  // Uzeti vaučeri ulaze u spisak razmena uz prepise (odluka vlasnika 07.12.2026).
  const vaucerZapisi = gost ? [] : await idZapisaRazmenaVaucerom(RAZMENA_NA_KARTICI);

  const danas = new Date();
  danas.setHours(0, 0, 0, 0);

  const [
    protokol,
    verifikovanih,
    emisije,
    razmeneZapisi,
    ukupnoTransakcija,
    danasTransakcija,
    ukupanIznosTxRaw,
    danasIznosTxRaw,
    pokroviteljiLista,
    saldoFondacije,
    korisnika,
    mesta,
    vauceriUkupno,
    vauceriDanas,
    protokolZapisao,
    protokolPonistio,
  ] = await Promise.all([
    prisma.wallet.findUnique({
      where: { id: "banka-singleton" },
      select: { balance: true },
    }),
    // U Kolu (verifikovani: gost Kola, član Kola, čuvar, osnivač) — samo
    // živi nalozi (CLAUDE.md pravilo 19).
    prisma.user.count({
      where: { AND: [USLOVI_STATUSA.verifikovan, ZIV_NALOG] },
    }),
    prisma.dailyEmissionSummary.findMany({
      orderBy: { date: "desc" },
      take: 30,
    }),
    // Spisak razmena → prepisi između korisnika (TRANSFER), i to oni od najmanje
    // `MIN_POEN_RAZMENE`, kroz isti uslov kao prepisi u brojaču iznad njega, i uzeti
    // vaučeri (zapis o poništenju, uz pseudonim imaoca; odluka vlasnika 07.12.2026)
    // po istom uslovu kao `razmeneVaucerom` niže.
    gost ? Promise.resolve([]) : prisma.transaction.findMany({
      where: {
        OR: [{ ...USLOV_RAZMENE, ...ZIVE_STRANE }, { id: { in: vaucerZapisi } }],
      },
      orderBy: { createdAt: "desc" },
      take: RAZMENA_NA_KARTICI,
      include: {
        fromWallet: { include: { user: { select: { id: true, pseudonim: true } } } },
        toWallet: { include: { user: { select: { id: true, pseudonim: true } } } },
      },
    }),
    // Kartica „Razmene" broji prenose između korisnika (TRANSFER), ne i
    // evidentiranje Protokola (EMISIJA_*, UPIS/OTPIS_ZRNO), i ne prepise ispod praga
    // iz `razmena-brojac-pravila.ts`; preuzeti vaučeri se dodaju na kraju upita.
    prisma.transaction.count({ where: { ...USLOV_RAZMENE, ...ZIVE_STRANE } }),
    prisma.transaction.count({
      where: { ...USLOV_RAZMENE, ...ZIVE_STRANE, createdAt: { gte: danas } },
    }),
    // Kartica „Razmenjeno POENA" (odluka vlasnika, 24.10.2026) broji ISTI skup kao
    // kartica „Razmene" pored nje — `USLOV_RAZMENE` — pa zbir podeljen brojem daje
    // prosečnu razmenu. Vraćanja Protokolu i prepisi ispod praga ne ulaze; ranija
    // „Ukupno prepisa" brojala je svaki `TRANSFER`, i vraćanja pri gašenju naloga.
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { ...USLOV_RAZMENE, ...ZIVE_STRANE },
    }),
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { ...USLOV_RAZMENE, ...ZIVE_STRANE, createdAt: { gte: danas } },
    }),
    // Samo da li ih ima; rang-lista ima jedan dom, `/pokrovitelji`.
    javnaRangListaNovca(),
    dohvatiSaldoFondacije(),
    // Korisnici (set 4.8.2): živi nalozi koji još nisu u Kolu.
    prisma.user.count({
      where: { AND: [USLOVI_STATUSA.korisnik, ZIV_NALOG] },
    }),
    // 🔴 Za karticu „Mesta" samo mesto i da li je u Kolu, bez ičeg drugog o licu. Spisak ljudi
    // (pseudonim, stanje) ova stranica ne čita: diže ga `/api/pocetna/liste` tek kad se
    // kartica otvori, i samo za onoga ko je u Kolu. Brana: `sistem-vidljivost-izvor.test.ts`.
    prisma.user.findMany({
      where: USLOV_CLANA_U_SPISKU,
      select: { verified: true, location: true },
    }),
    // Preuzimanje vaučera je takođe razmena (odluka vlasnika 07.12.2026): ulazi u
    // kartice „Razmene" i „Razmenjeno POENA", od početka i danas, a u spisku razmena stoji
    // uz pseudonim imaoca kao svaki zapis (nabavke čl. 33 st. 2, set 5.3.1).
    razmeneVaucerom(),
    razmeneVaucerom(danas),
    // „Ukupno POENA": koliko je Protokol ukupno zapisao i koliko je od toga poništeno.
    prisma.transaction.aggregate({ _sum: { amount: true }, where: { fromWalletId: "banka-singleton" } }),
    prisma.transaction.aggregate({ _sum: { amount: true }, where: { toWalletId: "banka-singleton" } }),
  ]);

  // Pokazatelji zajednice (raspored kartica od 24.10.2026). Broji se samo živo
  // (pravilo 19, `docs/merenje-stanja.md`).
  const odNedelje = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const odMeseca = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [
    aktivni7, aktivni30, cuvara, osnivaca, oglasiPoTipu, vauceraPreuzeto, vauceraIskorisceno,
    firmi, pokroviteljiNaMapi, vauceriUPonudi, proizvodjaci,
  ] = await Promise.all([
    prisma.aktivnostLog.findMany({
      where: { createdAt: { gte: odNedelje }, user: ZIV_NALOG },
      distinct: ["userId"], select: { userId: true },
    }),
    prisma.aktivnostLog.findMany({
      where: { createdAt: { gte: odMeseca }, user: ZIV_NALOG },
      distinct: ["userId"], select: { userId: true },
    }),
    // Čuvari Kola: čuvari i osnivači (osnivači su početni čuvari Kola).
    prisma.user.count({ where: { AND: [USLOVI_STATUSA.cuvar, ZIV_NALOG] } }),
    prisma.user.count({ where: { AND: [USLOVI_STATUSA.osnivac, ZIV_NALOG] } }),
    // Isti uslov kao naslovna (`src/app/page.tsx`).
    prisma.marketplaceListing.groupBy({
      by: ["tip"],
      where: { status: "ACTIVE" },
      _count: { _all: true },
    }),
    // Vaučeri: samo komadi, nikad dinari (R-01).
    prisma.vaucer.count({ where: { status: { in: ["DODELJEN", "ISKORISCEN"] } } }),
    prisma.vaucer.count({ where: { status: "ISKORISCEN" } }),
    prisma.upisPokrovitelja.count({ where: { status: "ODOBREN", obrisanAt: null, vrsta: "FIRMA" } }),
    // „sa vaučerima" — isti spisak kao stranica `/firme`.
    pokroviteljiZaMapu(),
    // Isti uslov kao ponuda na Pijaci. 🔴 Bez dinarske vrednosti (nabavke čl. 31 st. 2).
    prisma.ugovorDobra.findMany({
      where: uslovPonudeVaucera(session?.user.id ?? null),
      orderBy: { potpisanoAt: "desc" },
      select: {
        id: true, opis: true, naziv: true, mesto: true, poenaPoVauceru: true,
        upis: { select: { naziv: true } },
        _count: { select: { vauceri: { where: { status: "SLOBODAN" } } } },
      },
    }),
    proizvodjaciZaMapu(),
  ]);
  // Samo ono što već stoji na mapi: naziv i mesto (donacije čl. 26 st. 2). Prvo one koje sada
  // imaju slobodne vaučere.
  const firme = pokroviteljiNaMapi
    .filter((p) => p.vrsta === "FIRMA")
    .sort((a, b) => b.vauceri - a.vauceri || a.naziv.localeCompare(b.naziv, "sr"));
  const oglasa = (tip: "PONUDA" | "POTRAZNJA") =>
    oglasiPoTipu.find((g) => g.tip === tip)?._count._all ?? 0;
  const pokazatelji = {
    aktivni7: aktivni7.length,
    aktivni30: aktivni30.length,
    cuvara: cuvara + osnivaca,
    ponuda: oglasa("PONUDA"),
    potraznja: oglasa("POTRAZNJA"),
    vauceraPreuzeto,
    vauceraIskorisceno,
    firmi,
    firmiSaVaucerima: firme.filter((p) => p.vauceri > 0).length,
  };

  const opticaj = Math.abs(protokol?.balance ?? 0);
  const protokolBalance = protokol?.balance ?? 0;

  const ukupanIznosTx = (ukupanIznosTxRaw._sum.amount ?? 0) + vauceriUkupno.poen;
  const danasIznosTx = (danasIznosTxRaw._sum.amount ?? 0) + vauceriDanas.poen;
  const danasEmisija = emisije[0];
  const danasEmitovano = danasEmisija?.totalEmitted ?? 0;
  // Limit iz današnjeg obračuna; pre prvog obračuna izračunat istom formulom
  // (operativni čl. 20, set 5.2.0).
  const danasLimit = danasEmisija?.limit ?? (await dnevniLimitDanas()).limit;

  const locale = await getLocale();
  // 🔴 Strane zapisa (pseudonim i id) dobija verifikovan posmatrač, a kandidat Kola
  // samo uz zapis razmene (Pravilnik čl. 56 st. 2; set 5.3.2, O4); inače `null` —
  // iznos i vreme bez strana, isto kao `/api/pocetna/liste`. Protokol nije osoba i
  // njegovo ime ostaje.
  const strana = (w: { user: { id: string; pseudonim: string } | null } | null, razmena: boolean) =>
    !w?.user
      ? { pseudonim: "Protokol" as string | null, id: null as string | null }
      : verified || razmena
        ? { pseudonim: w.user.pseudonim as string | null, id: w.user.id as string | null }
        : { pseudonim: null, id: null };
  const zaPrikaz = (t: (typeof razmeneZapisi)[number]) => {
    const razmena = straneVidiKandidat(t.type, !!t.fromWallet?.user, !!t.toWallet?.user);
    return {
    id: t.id,
    amount: t.amount,
    type: t.type,
    // Napomena uz prepis ostaje među njima dvoma; opis nosi samo uzet vaučer.
    description: t.type === "TRANSFER" ? null : opisTransakcije(locale, t),
    createdAt: t.createdAt.toISOString(),
    fromPseudonim: strana(t.fromWallet, razmena).pseudonim,
    fromId: strana(t.fromWallet, razmena).id,
    toPseudonim: strana(t.toWallet, razmena).pseudonim,
    toId: strana(t.toWallet, razmena).id,
    };
  };

  // Kod uzetog vaučera druga strana je vaučer, ne Protokol (`vaucer`).
  const razmene = razmeneZapisi.map((t) => ({ ...zaPrikaz(t), vaucer: jeRazmenaVaucerom(t.type) }));

  // Socijalni programi: dnevni zbir po programu stoji UMESTO pojedinačnih redova,
  // koji su merom M-1 (R-03) izašli iz spiska zapisa Protokola. Proverljivost
  // ostaje potpuna — zbir agregata plus ostali kanali daju promenu opticaja.
  const programiPregled = await dnevniPregledPrograma(14);
  // Pokazatelji sistema: samo zbirni brojevi, isti za gosta i za prijavljenog.
  const pokazateljiSistema = await danasnjeStanje();

  const emisijeChart = emisije
    .slice(0, 14)
    .reverse()
    .map((e) => ({
      date: e.date.toISOString().split("T")[0],
      emitted: e.totalEmitted,
      limit: e.limit,
    }));

  return (
    <SistemKlijent
      gost={gost}
      verified={verified}
      opticaj={opticaj}
      protokolBalance={protokolBalance}
      zapisao={protokolZapisao._sum.amount ?? 0}
      ponistio={protokolPonistio._sum.amount ?? 0}
      verifikovanih={verifikovanih}
      korisnika={korisnika}
      ukupnoTransakcija={ukupnoTransakcija + vauceriUkupno.broj}
      danasTransakcija={danasTransakcija + vauceriDanas.broj}
      ukupanIznosTx={ukupanIznosTx}
      danasIznosTx={danasIznosTx}
      danasEmitovano={danasEmitovano}
      danasLimit={danasLimit}
      racunFondacije={saldoFondacije.saldo}
      imaPokrovitelja={pokroviteljiLista.length > 0}
      emisijeChart={emisijeChart}
      programiPregled={programiPregled.map((r) => ({ ...r, label: labelPrograma(r.program) }))}
      razmene={razmene}
      mesta={rangMesta(mesta)}
      proizvodjaci={proizvodjaci.map(({ id, naziv, mesto }) => ({ id, naziv, mesto }))}
      firme={firme.map((f) => ({ id: f.id, naziv: f.naziv, mesto: f.mesto, vaucera: f.vauceri }))}
      vauceri={vauceriUPonudi.map((v) => ({
        id: v.id, opis: v.opis, davalac: v.upis?.naziv ?? v.naziv, mesto: v.mesto,
        poen: v.poenaPoVauceru ?? 0, preostalo: v._count.vauceri,
      }))}
      pokazatelji={pokazatelji}
      pokazateljiSistema={pokazateljiSistema}
      pocetnaSekcija={pocetnaSekcija}
    />
  );
}
