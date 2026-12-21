"use client";

import { useState, useEffect, useMemo } from "react";
import { intlTag } from "@/lib/format";
import Link from "next/link";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { klaseKartice } from "@/components/ui/Kartica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { useTranslations, useLocale } from "next-intl";
import Pojam from "@/components/Pojam";
import Pseudonim from "@/components/Pseudonim";

import {
  ClanoviSekcija,
  ProtokolLista,
  DrugaStranaRazmene,
  Ucesnik,
  type Clan,
  type Transakcija,
} from "@/components/SistemListe";

import { SEKCIJE, type Sekcija } from "./sekcije";
import { PRAG_FAZE_2_POEN } from "@/lib/faza-sistema-pravila";
import { pocetnoIzAdrese } from "@/hooks/useStanjeUAdresi";
import { profilHref } from "@/lib/profil-link";
import { PRAG_PRVE_ZADRUGE } from "@/lib/zadruga-pravila";
import DinarskaStranaProjekata from "./DinarskaStranaProjekata";
import PokazateljiSistemaKartica from "@/components/PokazateljiSistemaKartica";
import type { SirovoStanje } from "@/lib/pokazatelji-pravila";
import LokacijeSekcija, { normalizujLokaciju, type ZadrugaNaLokaciji } from "@/components/LokacijeSekcija";

interface FondTx {
  id: string;
  datum: string;
  smer: "PRILIV" | "ODLIV";
  kategorija: string;
  opis: string;
  userId: string | null;
  iznosRSD: number;
}

interface EmisijaChart {
  date: string;
  emitted: number;
  limit: number;
}

interface ProgramPregled {
  datum: string;
  program: string;
  label: string;
  korisnika: number;
  poen: number;
}

interface DonacijaItem {
  id: string;
  /**
   * Ime i prezime donatora javne donacije (donacije čl. 11 st. 1). 🔴 Pseudonim i
   * veza ka profilu se u listi ne prikazuju nikome; kod anonimne donacije i kod
   * povučenog imena `null` (R-03, M-3c; donacije čl. 12).
   */
  ime: string | null;
  anonimno: boolean;
  /** 🔴 Bez broja POEN-a i nivoa — RSD i POEN u istom redu daju odnos (R-01;
   *  odluka vlasnika 25.10.2026). POEN se vidi u zapisima Protokola, uz pseudonim. */
  amountRSD: number;
  confirmedAt: string;
}

interface PokroviteljItem {
  id: string;
  naziv: string;
  logoUrl: string | null;
  rsdKumulativ: number;
}

interface Props {
  pseudonim: string;
  /** Neprijavljen posetilac: vidi kartice i zbirove, spiskovi su mu zatvoreni. */
  gost?: boolean;
  verified: boolean;
  opticaj: number;
  protokolBalance: number;
  ukupnoKorisnika: number;
  verifikovanih: number;
  /** Korisnici: živi nalozi koji nisu u Kolu. */
  korisnika: number;
  ukupnoTransakcija: number;
  danasEmitovano: number;
  danasLimit: number;
  danasKorisnika: number;
  danasTransakcija: number;
  ukupnoVerifikacija: number;
  danasVerifikacija: number;
  racunFondacije: number;
  ukupnoDonacija: number;
  danasDonacija: number;
  ukupanIznosTx: number;
  danasIznosTx: number;
  donacije: DonacijaItem[];
  pokrovitelji: PokroviteljItem[];
  emisijeChart: EmisijaChart[];
  /** Dnevni zbir po socijalnom programu (R-03, M-1) — stoji umesto pojedinačnih redova. */
  programiPregled: ProgramPregled[];
  /** Zapisi Protokola — sve što nije prepis između korisnika. */
  protokolTx: Transakcija[];
  /** Prepisi između korisnika (TRANSFER) — kartica „Ukupno razmena". */
  razmene: Transakcija[];
  clanovi: Clan[];
  pocetnaSekcija: Sekcija;
  zadruge: ZadrugaNaLokaciji[];
  /** Pokazatelji zajednice za kartice (raspored od 24.10.2026). */
  pokazatelji: Pokazatelji;
  /** Pokazatelji sistema (odluka vlasnika 15.11.2026): današnji zbirni brojevi za karticu na vrhu. */
  pokazateljiSistema: { dan: string; sirovo: SirovoStanje };
}

export interface Pokazatelji {
  aktivni7: number;
  aktivni30: number;
  /** Čuvari Kola i osnivači (osnivači su početni čuvari Kola). */
  cuvara: number;
  ponuda: number;
  potraznja: number;
  vauceraPreuzeto: number;
  vauceraIskorisceno: number;
  gazdinstava: number;
  clanovaGazdinstava: number;
  firmi: number;
  firmiSaVaucerima: number;
}


export default function SistemKlijent({
  pseudonim,
  gost = false,
  verified,
  opticaj,
  protokolBalance,
  ukupnoKorisnika,
  verifikovanih,
  korisnika,
  ukupnoTransakcija,
  danasEmitovano,
  danasLimit,
  danasKorisnika,
  danasTransakcija,
  racunFondacije,
  ukupnoDonacija,
  danasDonacija,
  ukupanIznosTx,
  danasIznosTx,
  emisijeChart,
  protokolTx,
  programiPregled,
  razmene,
  clanovi,
  pocetnaSekcija,
  zadruge,
  pokazatelji: pk,
  pokazateljiSistema,
  pokrovitelji,
}: Props) {
  const locale = useLocale();
  // Adresa je merodavna i pri povratku (back) — vidi `pocetnoIzAdrese`.
  const [sekcija, postaviSekciju] = useState<Sekcija>(() =>
    pocetnoIzAdrese("sekcija", SEKCIJE, pocetnaSekcija),
  );
  const t = useTranslations("sistem");

  // Aktivna sekcija se ogleda u URL-u (?sekcija=...) bez nove navigacije,
  // da povratak (back) sa profila vrati korisnika na istu sekciju, a ne na
  // „Pregled". replaceState — promena sekcije ne pravi novi unos u istoriji.
  const setSekcija = (s: Sekcija) => {
    postaviSekciju(s);
    window.history.replaceState(null, "", s === "nijedan" ? "/sistem" : `/sistem?sekcija=${s}`);
  };
  // Kartica otvara svoj spisak na dnu strane i spušta pogled do njega.
  const otvoriSpisak = (s: Sekcija) => {
    setSekcija(s);
    requestAnimationFrame(() => document.getElementById(`spisak-${s}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  // Kartica „Učesnici" (24.10.2026): veliki broj su verifikovani punoletni (član
  // bez potvrde, član Kola, čuvar, osnivač); ispod je ukupno korisnika — učesnici
  // i korisnici van Kola, prebrojani zasebno.
  const ukupnoKorisnikaBezDece = verifikovanih + korisnika;

  const zeroSum = opticaj + protokolBalance === 0;

  const brojLokacija = useMemo(() => {
    const skup = new Set<string>();
    for (const c of clanovi) {
      const kljuc = normalizujLokaciju(c.location);
      if (kljuc) skup.add(kljuc);
    }
    return skup.size;
  }, [clanovi]);

  // Napredak do prve zadruge: mesto sa najviše učesnika (gost Kola, član
  // Kola, čuvar, osnivač — isti broj kao na kartici lokacije i `/zadruge`).
  const najviseUMestu = useMemo(() => {
    const po = new Map<string, number>();
    for (const c of clanovi) {
      const kljuc = normalizujLokaciju(c.location);
      if (kljuc && c.verified) po.set(kljuc, (po.get(kljuc) ?? 0) + 1);
    }
    return Math.max(0, ...po.values());
  }, [clanovi]);

  return (
    <div className="space-y-6">
      {/* Sopstveni naslov: sa pozdravom „Zdravo, X" stranica se nije razlikovala
          od Početne, pa čovek nije video da je promenio stranicu. Pozdrav ostaje
          samo na Početnoj. */}
      <NaslovStranice naslov={t("naslov_stranice")} opis={gost ? t("opis_gost") : t("opis_stranice")} />

      {/* Pokazatelji sistema (odluka vlasnika 15.11.2026): jedna široka kartica sa
          četiri bara, iznad svih ostalih kartica; kretanje po danima je na zasebnoj stranici. */}
      <PokazateljiSistemaKartica dan={pokazateljiSistema.dan} sirovo={pokazateljiSistema.sirovo} vezaKretanje />

      {/* Bez kartice statusa (odluka vlasnika 02.11.2026): status stoji na Profilu,
          Početnoj i Potvrdama; ovde bi samo gurao brojke ispod prvog ekrana. */}

      {/* Kartice pokazatelja (odluka vlasnika 20.12.2026, krug 8): tri grupe po četiri.
          Kartica sa nulom zadržava mesto i naslov, a umesto nule nosi rečenicu i vezu.
          Račun Fondacije stoji kao broj i kad je nula. Ukupno POENA i Račun Fondacije su u
          različitim grupama — iz dva broja jedan do drugog čitalo bi se „pokriće". */}
      <RedPokazatelja naslov={t("red_kolo")}>
        <Pokazatelj
          onClick={() => otvoriSpisak("clanovi")}
          label={t("kartica_ucesnici")} broj={verifikovanih}
          podnaslov={t("ucesnici_ukupno", { n: ukupnoKorisnikaBezDece })}
        />
        <Pokazatelj
          label={t("kartica_aktivni")} broj={pk.aktivni7}
          podnaslov={t("aktivni_30", { n: pk.aktivni30 })}
        />
        <Pokazatelj label={t("kartica_cuvari")} broj={pk.cuvara} />
        <Pokazatelj
          onClick={() => otvoriSpisak("lokacije")}
          label={t("kartica_lokacije")} broj={brojLokacija} podnaslov={t("kartica_lokacije_opis")}
        />
      </RedPokazatelja>

      <RedPokazatelja naslov={t("red_razmena")}>
        <Pokazatelj
          href="/pijaca" label={t("kartica_oglasi")} broj={pk.ponuda + pk.potraznja}
          podnaslov={t("oglasi_tip", { ponuda: pk.ponuda, potraznja: pk.potraznja })}
        />
        <Pokazatelj
          onClick={() => otvoriSpisak("transakcije")}
          label={t("kartica_razmene")} broj={ukupnoTransakcija} danas={danasTransakcija}
        />
        <Pokazatelj
          onClick={() => otvoriSpisak("transakcije")}
          label={t("kartica_razmenjeno")} broj={ukupanIznosTx} danas={danasIznosTx}
        />
        <Pokazatelj
          onClick={() => otvoriSpisak("pregled")}
          label={<Pojam termin={t("kartica_opticaj")} objasnjenje={t("kartica_opticaj_opis")} />}
          broj={opticaj} danas={danasEmitovano}
          podnaslov={
            zeroSum ? (
              <span className="inline-flex items-center gap-1.5">
                <span>✓</span>
                <Pojam termin={<span>{t("zero_sum_ok")}</span>} objasnjenje={t("zero_sum_ok_opis")} />
              </span>
            ) : (
              <span>✗ {t("zero_sum_greska")}</span>
            )
          }
        />
      </RedPokazatelja>

      <RedPokazatelja naslov={t("red_zajednica")}>
        {pk.gazdinstava > 0 ? (
          <Pokazatelj
            href="/gazdinstva" label={t("kartica_gazdinstva")} broj={pk.gazdinstava}
            podnaslov={t("gazdinstva_clanova", { n: pk.clanovaGazdinstava })}
          />
        ) : (
          <Pokazatelj href="/gazdinstva" label={t("kartica_gazdinstva")} tekst={t("nula_gazdinstva")} />
        )}
        {pk.firmi > 0 ? (
          <Pokazatelj
            href="/firme" label={t("kartica_firme")} broj={pk.firmi}
            podnaslov={t("firme_vauceri", { n: pk.firmiSaVaucerima })}
          />
        ) : (
          <Pokazatelj href="/firme" label={t("kartica_firme")} tekst={t("nula_firme")} />
        )}
        {pk.vauceraPreuzeto > 0 || pk.vauceraIskorisceno > 0 ? (
          <Pokazatelj
            href="/vauceri" label={t("kartica_vauceri")} broj={pk.vauceraPreuzeto}
            podnaslov={t("vauceri_iskorisceno", { n: pk.vauceraIskorisceno })}
          />
        ) : (
          <Pokazatelj href="/firme" label={t("kartica_vauceri")} tekst={t("nula_vauceri")} />
        )}
        <Pokazatelj
          onClick={() => otvoriSpisak("fondacija")}
          label={<Pojam termin={t("kartica_racun_fondacije")} objasnjenje={t("kartica_racun_fondacije_opis")} />}
          broj={racunFondacije} podnaslov={t("racun_dinara")}
        />
      </RedPokazatelja>

      {/* Put Kola (K4, krug 11): naslov i traka do praga uvek; tri stanice dodirom. */}
      <PutKola opticaj={opticaj} najviseUMestu={najviseUMestu} />

      {/* Spiskovi, sklopljeni (krug 8): otvara ih dodir na naslov ili na karticu iznad. */}
      <section className="space-y-2">
        {(gost ? SPISKOVI_GOST : SPISKOVI).map((s) => (
          <div key={s} id={`spisak-${s}`} className="scroll-mt-20"><Spisak naslov={t(`spisak_${s}`)} otvoren={sekcija === s} onToggle={() => setSekcija(sekcija === s ? "nijedan" : s)}>
            {s === "clanovi" && (gost ? <ZatvorenoGostu /> : <ClanoviSekcija clanovi={clanovi} verified={verified} />)}
            {s === "lokacije" && (
              <LokacijeSekcija clanovi={clanovi} verified={verified} zadruge={zadruge} bezRangListe={gost} saMapom />
            )}
            {s === "pregled" && (
              <PregledSekcija
                gost={gost}
                verified={verified}
                danasEmitovano={danasEmitovano}
                danasLimit={danasLimit}
                emisijeChart={emisijeChart}
                protokolTx={protokolTx}
                programiPregled={programiPregled}
              />
            )}
            {s === "transakcije" && (gost ? <ZatvorenoGostu /> : (
              <IznosSekcija
                ukupanIznosTx={ukupanIznosTx}
                danasIznosTx={danasIznosTx}
                razmene={razmene}
                verified={verified}
              />
            ))}
            {s === "pokrovitelji" && <PokroviteljiSpisak broj={pokrovitelji.length} />}
            {s === "fondacija" && (
              <>
                <FondacijaSekcija />
                {/* Dinarska strana projekata, odvojeno od kalkulacije nabavke (nabavke čl. 37 st. 2). */}
                <DinarskaStranaProjekata />
              </>
            )}
          </Spisak></div>
        ))}
      </section>
    </div>
  );
}

// ── Račun Fondacije — transakcije sa bankovnog računa (priliv/odliv, RSD) ──────
function FondacijaSekcija() {
  const locale = useLocale();
  const t = useTranslations("sistem");
  const [stavke, setStavke] = useState<FondTx[] | null>(null);

  useEffect(() => {
    let aktivno = true;
    fetch("/api/javno/fondacija/transakcije")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (aktivno) setStavke(d?.stavke ?? []); })
      .catch(() => { if (aktivno) setStavke([]); });
    return () => { aktivno = false; };
  }, []);

  if (stavke === null) {
    return (
      <div className={`${klaseKartice({ padding: "nema" })} p-8 text-center text-sm text-kolo-muted`}>
        {t("fondacija_ucitavanje")}
      </div>
    );
  }
  if (stavke.length === 0) {
    return (
      <div className={`${klaseKartice({ padding: "nema" })} p-8 text-center text-sm text-kolo-muted`}>
        {t("fondacija_nema_tx")}
      </div>
    );
  }

  const datum = (iso: string) =>
    new Date(iso).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
      <div className="hidden sm:grid grid-cols-[1fr_140px_110px] gap-4 px-5 py-2.5 bg-kolo-bg border-b border-kolo-border text-xs font-semibold text-kolo-muted">
        <span>{t("fondacija_col_opis")}</span>
        <span className="text-right">{t("fondacija_col_iznos")}</span>
        <span className="text-right">{t("col_datum")}</span>
      </div>
      {stavke.map((s, i) => (
        <div key={s.id} className={i < stavke.length - 1 ? "border-b border-kolo-border/30" : ""}>
          {/* Desktop */}
          <div className="hidden sm:grid grid-cols-[1fr_140px_110px] gap-4 px-5 py-3 items-center text-sm">
            <div className="min-w-0">
              {s.userId ? (
                <Link href={profilHref({ id: s.userId, pseudonim: s.opis })} className="font-medium text-kolo-green-700 hover:underline truncate block">
                  <Pseudonim>{s.opis}</Pseudonim>
                </Link>
              ) : (
                <p className="text-kolo-text truncate">{s.opis}</p>
              )}
              <p className="text-xs text-kolo-muted">{s.kategorija}</p>
            </div>
            <span className={`text-right font-semibold ${s.smer === "PRILIV" ? "text-kolo-green-700" : "text-kolo-danger"}`}>
              {s.smer === "PRILIV" ? "+" : "−"}{s.iznosRSD.toLocaleString(intlTag(locale))}
            </span>
            <span className="text-right text-kolo-muted">{datum(s.datum)}</span>
          </div>
          {/* Mobilna */}
          <div className="sm:hidden px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              {s.userId ? (
                <Link href={profilHref({ id: s.userId, pseudonim: s.opis })} className="text-sm font-medium text-kolo-green-700 hover:underline truncate block">
                  <Pseudonim>{s.opis}</Pseudonim>
                </Link>
              ) : (
                <p className="text-sm text-kolo-text truncate">{s.opis}</p>
              )}
              <p className="text-xs text-kolo-muted">{s.kategorija} · {datum(s.datum)}</p>
            </div>
            <span className={`shrink-0 text-sm font-bold ${s.smer === "PRILIV" ? "text-kolo-green-700" : "text-kolo-danger"}`}>
              {s.smer === "PRILIV" ? "+" : "−"}{s.iznosRSD.toLocaleString(intlTag(locale))}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Faza (preslikano sa /o-nama) ──────────────────────────────────────────────

/**
 * Faza sistema — sedam koraka razvoja, grupisanih u DVE faze iz Pravilnika.
 *
 * Dva reda pojmova su se do sada mešala: „faza" u ovom spisku znači korak
 * razvoja (Pripremna, Testiranje, Kritična masa…), a „Faza 1 / Faza 2" u
 * Pravilniku znači ko odlučuje — Fondacija, odnosno Gornje Kolo. Zato su
 * koraci sada podeljeni: prva tri su Faza 1, poslednja četiri Faza 2. Granica
 * pada tačno tamo gde treba i po sadržaju: četvrti korak („Potpuno aktivan
 * sistem") je onaj u kome odlučivanje ide kroz Gornje Kolo.
 *
 * Uz korake stoji i traka napretka do praga od 1.000.000 POENA, koja je do
 * 2026-09-03 stajala uz spisak zapisa Protokola. Prag JESTE prelaz iz Faze 1
 * u Fazu 2, pa mu je mesto ovde.
 */
// ── Kartica pokazatelja ───────────────────────────────────────────────────────

/** Red kartica sa malim naslovom: četiri kolone na računaru, dve na telefonu. */
function RedPokazatelja({ naslov, children }: { naslov: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <NaslovSekcije varijanta="oznaka">{naslov}</NaslovSekcije>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">{children}</div>
    </section>
  );
}

/**
 * Jedna kartica: broj (ili `tekstVelik`), a kad zapisa još nema — `tekst` umesto
 * nule. Klik otvara sekciju ispod (`onClick`) ili vodi na stranicu (`href`);
 * kartica bez ijednog od ta dva je samo pokazatelj.
 */
function Pokazatelj({
  label, broj, tekst, tekstVelik, danas = 0, podnaslov, traka, aktivan = false, onClick, href,
}: {
  label: React.ReactNode;
  broj?: number;
  tekst?: string;
  tekstVelik?: string;
  danas?: number;
  podnaslov?: React.ReactNode;
  traka?: number;
  aktivan?: boolean;
  onClick?: () => void;
  href?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");
  // Uniformno na telefonu (vlasnik, 24.10.2026): ista visina u redu, naslov ima
  // rezervisana dva reda, vrednost je na istom mestu, a podnaslov pri dnu — pa
  // kartica sa brojem i kartica sa rečenicom stoje poravnato jedna pored druge.
  const klase = `${klaseKartice({ ton: aktivan ? "naglasena" : "obicna", padding: "nema", link: !aktivan && Boolean(onClick || href) })} flex flex-col h-full min-h-[9rem] md:min-h-[10.5rem] p-3.5 md:p-5 text-left`;
  const sadrzaj = (
    <>
      <p className={`text-sm md:text-base font-semibold leading-tight min-h-[2.5em] md:min-h-0 mb-1 ${aktivan ? "text-white/70" : "text-kolo-muted"}`}>{label}</p>
      {tekst ? (
        <p className={`text-sm md:text-base font-medium leading-snug ${aktivan ? "text-white" : "text-kolo-green-700"}`}>{tekst}</p>
      ) : (
        <p className={`text-2xl md:text-4xl font-bold tabular-nums leading-tight ${aktivan ? "text-white" : "text-kolo-text"}`}>
          {tekstVelik ?? (broj ?? 0).toLocaleString(intlTag(locale))}
        </p>
      )}
      {danas > 0 && (
        <span className={`self-start inline-block text-xs font-semibold px-2 py-0.5 rounded-full mt-1 ${aktivan ? "bg-white/20 text-white/80" : "bg-kolo-green-100 text-kolo-green-700"}`}>
          +{danas.toLocaleString(intlTag(locale))} {t("danas")}
        </span>
      )}
      {traka !== undefined && (
        <div className={`w-full h-1.5 rounded-full mt-2 ${aktivan ? "bg-white/20" : "bg-kolo-bg"}`}>
          <div
            className={`h-1.5 rounded-full transition-all ${aktivan ? "bg-white/70" : "bg-kolo-green-500"}`}
            style={{ width: `${traka}%` }}
          />
        </div>
      )}
      {podnaslov && (
        <div className={`text-xs mt-auto pt-1 leading-snug ${aktivan ? "text-white/60" : "text-kolo-muted"}`}>{podnaslov}</div>
      )}
    </>
  );
  if (href) return <Link href={href} className={klase}>{sadrzaj}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`w-full ${klase}`}>{sadrzaj}</button>;
  return <div className={klase}>{sadrzaj}</div>;
}

// ── Zatvoreno gostu ───────────────────────────────────────────────────────────

/** Spisak koji gost ne vidi: jedna rečenica i put unutra (bez objašnjenja zašto). */
function ZatvorenoGostu() {
  const t = useTranslations("sistem");
  return (
    <div className={`${klaseKartice({ padding: "nema" })} p-6 md:p-8 text-center`}>
      <p className="text-sm text-kolo-muted mb-4">{t("gost_zatvoreno")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/registracija" className={klaseDugmeta({ varijanta: "zlatno" })}>{t("gost_pridruzi")}</Link>
        <Link href="/login" className={klaseDugmeta({ varijanta: "sekundarno" })}>{t("gost_prijavi")}</Link>
      </div>
    </div>
  );
}

// ── Pregled ───────────────────────────────────────────────────────────────────

function PregledSekcija({
  gost,
  verified,
  danasEmitovano,
  danasLimit,
  emisijeChart,
  protokolTx,
  programiPregled,
}: {
  gost: boolean;
  verified: boolean;
  danasEmitovano: number;
  danasLimit: number;
  emisijeChart: EmisijaChart[];
  protokolTx: Transakcija[];
  programiPregled: ProgramPregled[];
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");
  const tc = useTranslations("common");
  const maxEmitted = Math.max(...emisijeChart.map((e) => e.emitted), 1);

  return (
    <div className="space-y-5">
      {/* Traka „Napredak do Faze 2" preseljena je u sekciju Faza sistema (2026-09-03):
          prag od 1.000.000 POENA je granica između Faze 1 i Faze 2, pa stoji tamo
          gde su faze i nabrojane, a ne uz spisak zapisa Protokola. */}
      {/* Socijalni programi — dnevni zbir po programu.
          🔴 Stoji UMESTO pojedinačnih emisija, koje su merom M-1 (R-03) izašle iz
          spiska ispod: naziv programa je posebna kategorija po ZZPL čl. 17, a
          iznos sam invertuje godište (Podrška starijima: 1000 + 100 × (godine −
          50)) i broj i uzrast dece (Podrška majkama). Zbir uz broj korisnika to
          ne odaje, a proverljivost ostaje potpuna — zbir agregata plus ostali
          kanali daju promenu opticaja. */}
      {programiPregled.length > 0 && (
        <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
          <div className="px-5 py-3 border-b border-kolo-border">
            <p className="text-sm font-semibold text-kolo-text">{t("programi_zbir_naslov")}</p>
            <p className="text-xs text-kolo-muted mt-0.5">{t("programi_zbir_opis")}</p>
          </div>
          <div className="hidden sm:grid grid-cols-[9rem_1fr_7rem_7rem] gap-x-3 px-4 py-2 border-b border-kolo-border bg-kolo-bg">
            <span className="text-xs font-semibold text-kolo-muted">{t("col_datum")}</span>
            <span className="text-xs font-semibold text-kolo-muted">{t("programi_zbir_program")}</span>
            <span className="text-xs font-semibold text-kolo-muted text-right">{t("programi_zbir_korisnika")}</span>
            <span className="text-xs font-semibold text-kolo-muted text-right">{tc("poen")}</span>
          </div>
          {programiPregled.map((r, i) => (
            <div
              key={`${r.datum}-${r.program}`}
              className={`px-4 py-2.5 ${i < programiPregled.length - 1 ? "border-b border-kolo-border/30" : ""}`}
            >
              <div className="hidden sm:grid grid-cols-[9rem_1fr_7rem_7rem] gap-x-3 items-center text-sm">
                <span className="text-kolo-muted">
                  {new Date(r.datum).toLocaleDateString(intlTag(locale), {
                    day: "2-digit", month: "2-digit", year: "numeric",
                  })}
                </span>
                <span className="text-kolo-text">{r.label}</span>
                <span className="text-right text-kolo-muted">{r.korisnika}</span>
                <span className="text-right font-bold text-kolo-text">
                  {r.poen.toLocaleString(intlTag(locale))}
                </span>
              </div>
              <div className="sm:hidden space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-kolo-text">{r.label}</span>
                  <span className="text-sm font-bold text-kolo-text">
                    {tc("poen_n", { n: r.poen })}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-kolo-muted">
                  <span>
                    {new Date(r.datum).toLocaleDateString(intlTag(locale), {
                      day: "2-digit", month: "2-digit", year: "numeric",
                    })}
                  </span>
                  <span className="ml-auto">{t("programi_zbir_korisnika")}: {r.korisnika}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Zapisi Protokola — ista komponenta koju otvara kartica na /pocetna. Gostu
          se ne čitaju; vidi dnevni zbir programa iznad i zbir na kartici. */}
      {gost ? <ZatvorenoGostu /> : <ProtokolLista protokolTx={protokolTx} verified={verified} />}

      {/* Grafikon emisija — samo za verifikovane */}
      {verified && emisijeChart.length > 0 && (
        <div className={`${klaseKartice({ padding: "nema" })} p-5`}>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm font-semibold text-kolo-text">
              {t("emisija_14_dana")}
            </p>
            <p className="text-xs text-kolo-muted">
              {t("emisija_limit_danas", { limit: danasLimit.toLocaleString(intlTag(locale)) })}
            </p>
          </div>
          <div className="flex items-end gap-1.5 h-24">
            {emisijeChart.map((e) => {
              const pct = (e.emitted / maxEmitted) * 100;
              return (
                <div
                  key={e.date}
                  className="flex-1 flex flex-col items-center gap-1 group"
                >
                  <div
                    className="w-full bg-kolo-green-500 rounded-t-sm relative"
                    style={{ height: `${Math.max(pct, 4)}%` }}
                  >
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block bg-kolo-text text-white text-xs rounded px-1.5 py-0.5 whitespace-nowrap z-10">
                      {e.emitted.toLocaleString(intlTag(locale))}
                    </div>
                  </div>
                  <span className="text-[11px] text-kolo-muted rotate-45 origin-left translate-y-1">
                    {e.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-kolo-muted mt-4">
            {t("emisija_danas")}{" "}
            <strong className="text-kolo-text">
              {tc("poen_n", { n: danasEmitovano })}
            </strong>
          </p>
        </div>
      )}
    </div>
  );
}

// ── Donacije ──────────────────────────────────────────────────────────────────

// ── Iznos transakcija ─────────────────────────────────────────────────────────

function IznosSekcija({
  ukupanIznosTx,
  danasIznosTx,
  razmene,
  verified,
}: {
  ukupanIznosTx: number;
  danasIznosTx: number;
  razmene: Transakcija[];
  verified: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");
  const transferi = razmene;
  const ukupnoTransferi = transferi.reduce((s, tx) => s + tx.amount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className={`${klaseKartice({ padding: "nema" })} p-5`}>
          <p className="text-xs text-kolo-muted mb-1">{t("ukupno_prometa")}</p>
          <p className="text-2xl font-bold text-kolo-text">
            {ukupanIznosTx.toLocaleString(intlTag(locale))}
          </p>
          <p className="text-xs text-kolo-muted mt-1">{t("poen_izmedju_clanova")}</p>
        </div>
        <div className={`${klaseKartice({ padding: "nema" })} p-5`}>
          <p className="text-xs text-kolo-muted mb-1">{t("danas")}</p>
          <p className="text-2xl font-bold text-kolo-text">
            {danasIznosTx.toLocaleString(intlTag(locale))}
          </p>
          <p className="text-xs text-kolo-muted mt-1">{t("poen_izmedju_clanova")}</p>
        </div>
      </div>
      {transferi.length > 0 && (
        <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
          <div className="px-5 py-2.5 bg-kolo-bg border-b border-kolo-border flex justify-between items-center">
            <p className="text-xs font-semibold text-kolo-muted">
              {t("poslednjih_transfera", { count: transferi.length })}
            </p>
            <p className="text-xs text-kolo-muted">
              {t("ukupno_poen", { iznos: ukupnoTransferi.toLocaleString(intlTag(locale)) })}
            </p>
          </div>
          <div className="hidden sm:grid grid-cols-[7rem_1fr_1rem_1fr_6rem] gap-x-3 px-5 py-2 border-b border-kolo-border bg-kolo-bg/50 text-xs font-semibold text-kolo-muted">
            <span>{t("vreme")}</span>
            <span>{t("posalje")}</span>
            <span />
            <span>{t("primalac")}</span>
            <span className="text-right">{t("iznos")}</span>
          </div>
          {transferi.slice(0, 20).map((tx, i) => (
            <div
              key={tx.id}
              className={`px-4 sm:px-5 py-2.5 ${
                i < Math.min(transferi.length, 20) - 1 ? "border-b border-kolo-border/30" : ""
              }`}
            >
              {/* Desktop grid */}
              <div className="hidden sm:grid grid-cols-[7rem_1fr_1rem_1fr_6rem] gap-x-3 items-center text-sm">
                <span className="text-xs text-kolo-muted">
                  {new Date(tx.createdAt).toLocaleString(intlTag(locale), {
                    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                  })}
                </span>
                <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} />
                <span className="text-kolo-muted text-center">→</span>
                <DrugaStranaRazmene tx={tx} verified={verified} />
                <span className="font-semibold text-kolo-text text-right">
                  {tx.amount.toLocaleString(intlTag(locale))}
                </span>
              </div>
              {/* Mobilna kartica */}
              <div className="sm:hidden space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 flex items-center gap-1.5 text-sm">
                    <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} />
                    <span className="text-kolo-muted shrink-0">→</span>
                    <DrugaStranaRazmene tx={tx} verified={verified} />
                  </div>
                  <span className="font-bold text-kolo-text shrink-0 text-sm">{tx.amount.toLocaleString(intlTag(locale))}</span>
                </div>
                <p className="text-xs text-kolo-muted">
                  {new Date(tx.createdAt).toLocaleString(intlTag(locale), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Put Kola (K4; krug 11, prvi deo) ──────────────────────────────────────────

/** Spiskovi na dnu strane, redom (krug 8). Gost ne vidi Račun Fondacije kao spisak. */
const SPISKOVI: Sekcija[] = ["clanovi", "lokacije", "pregled", "transakcije", "pokrovitelji", "fondacija"];
const SPISKOVI_GOST: Sekcija[] = ["clanovi", "lokacije", "pregled", "transakcije", "pokrovitelji"];

const RADI_DANAS = ["radi_1", "radi_2", "radi_3", "radi_4", "radi_5"] as const;
const SLEDI = ["sledi_1", "sledi_2", "sledi_3", "sledi_4", "sledi_5"] as const;
const NA_PRAGU = ["prag_1", "prag_2"] as const;

/**
 * Put Kola: uvek naslov i traka do praga Faze 2 (Pravilnik čl. 41 st. 1), a tri stanice
 * („Radi danas", „Sledi", „Kad ukupan zapisan doprinos dostigne…") otvara dugme. Na ovaj blok
 * vodi veza sa strane svakog dela koji još nije počeo (`PUT_KOLA_HREF`).
 */
function PutKola({ opticaj, najviseUMestu }: { opticaj: number; najviseUMestu: number }) {
  const t = useTranslations("sistem");
  const locale = useLocale();
  const [otvoreno, setOtvoreno] = useState(false);
  const procenat = Math.min((opticaj / PRAG_FAZE_2_POEN) * 100, 100);
  const prag = PRAG_FAZE_2_POEN.toLocaleString(intlTag(locale));
  return (
    <section id="put-kola" className={`${klaseKartice({ padding: "nema" })} scroll-mt-20 p-5 md:p-6`}>
      <h2 className="text-lg font-semibold text-kolo-text">{t("put_kola_naslov")}</h2>
      <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-kolo-bg">
        <div className="h-full rounded-full bg-kolo-green-500 transition-all" style={{ width: `${procenat}%` }} />
      </div>
      <p className="mt-2 text-sm text-kolo-muted">
        {t("put_kola_traka", {
          zapisano: opticaj.toLocaleString(intlTag(locale)),
          prag,
          procenat: `${procenat.toLocaleString(intlTag(locale), { maximumFractionDigits: 1 })}%`,
        })}
      </p>
      <button
        type="button"
        onClick={() => setOtvoreno((o) => !o)}
        aria-expanded={otvoreno}
        className={`${klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })} mt-4`}
      >
        {t("put_kola_dugme")}
      </button>
      {otvoreno && (
        <ol className="mt-5 space-y-5 border-l-2 border-kolo-border pl-5">
          <Stanica naslov={t("put_radi_naslov")} aktivna>
            {RADI_DANAS.map((k) => <li key={k}>{t(`put_${k}`)}</li>)}
          </Stanica>
          <Stanica naslov={t("put_sledi_naslov")}>
            {SLEDI.map((k) => (
              <li key={k}>
                {t(`put_${k}`)}
                {k === "sledi_5" && (
                  <span className="text-kolo-muted"> {t("nula_zadruge", { n: najviseUMestu, prag: PRAG_PRVE_ZADRUGE })}</span>
                )}
              </li>
            ))}
          </Stanica>
          <Stanica naslov={t("put_prag_naslov", { prag })}>
            {NA_PRAGU.map((k) => <li key={k}>{t(`put_${k}`)}</li>)}
          </Stanica>
        </ol>
      )}
    </section>
  );
}

function Stanica({ naslov, aktivna = false, children }: { naslov: string; aktivna?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative">
      <span
        className={`absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 ${aktivna ? "border-kolo-green-700 bg-kolo-green-700" : "border-kolo-border bg-white"}`}
        aria-hidden
      />
      <p className={`text-sm font-semibold ${aktivna ? "text-kolo-green-700" : "text-kolo-text"}`}>{naslov}</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-kolo-text">{children}</ul>
    </li>
  );
}

/** Sklopljen spisak na dnu strane: naslov je dugme, sadržaj se crta tek kad je otvoren. */
function Spisak({ naslov, otvoren, onToggle, children }: {
  naslov: string; otvoren: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={otvoren}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm font-semibold text-kolo-text hover:bg-kolo-bg"
      >
        {naslov}
        <span aria-hidden className={`transition-transform ${otvoren ? "rotate-180" : ""}`}>▾</span>
      </button>
      {otvoren && <div className="border-t border-kolo-border p-4 md:p-5">{children}</div>}
    </div>
  );
}

/**
 * Pokrovitelji: rang-lista ima jedan dom, `/pokrovitelji`, sa logotipom iz upisa (donacije čl. 13
 * st. 4); ovde stoji samo broj i veza (brana `logotip-pokrovitelja-izvor.test.ts`).
 */
function PokroviteljiSpisak({ broj }: { broj: number }) {
  const t = useTranslations("sistem");
  return (
    <div className="space-y-2">
      {broj === 0 && <p className="text-sm text-kolo-muted">{t("pokrovitelji_nema")}</p>}
      <Link href="/pokrovitelji" className="text-sm font-medium text-kolo-green-700 hover:underline">
        {t("ranglista_pokrovitelja")} →
      </Link>
    </div>
  );
}
