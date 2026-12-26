"use client";

import { useZapamcenoStanje } from "@/hooks/useZapamcenoStanje";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { klaseKartice } from "@/components/ui/Kartica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import PokazateljiSistemaKartica from "@/components/PokazateljiSistemaKartica";
import type { Transakcija } from "@/components/SistemListe";
import type { SirovoStanje } from "@/lib/pokazatelji-pravila";
import type { MestoNaRangListi } from "@/lib/sistem-kartice-pravila";
import type { ZapisanoDana } from "@/lib/protokol/zapisano-po-danima";
import { PRAG_FAZE_2_POEN } from "@/lib/faza-sistema-pravila";
import { PRAG_PRVE_ZADRUGE } from "@/lib/zadruga-pravila";
import { pocetnoIzAdrese } from "@/hooks/useStanjeUAdresi";
import { SEKCIJE, type Sekcija } from "./sekcije";
import {
  PanelFirme,
  PanelFondacija,
  PanelDomaceHrane,
  PanelLjudi,
  PanelMesta,
  PanelPoen,
  PanelRazmene,
  PanelVauceri,
  Veza,
  type FirmaNaKartici,
  type ProizvodjacNaKartici,
  type ProgramPregled,
  type VaucerNaKartici,
} from "./PaneliKartica";

interface Props {
  /** Neprijavljen posetilac: vidi kartice i zbirove, spiskovi su mu zatvoreni. */
  gost: boolean;
  verified: boolean;
  opticaj: number;
  protokolBalance: number;
  /** Koliko je Protokol ukupno zapisao i koliko je od toga poništeno. */
  zapisao: number;
  ponistio: number;
  verifikovanih: number;
  /** Korisnici: živi nalozi koji nisu u Kolu. */
  korisnika: number;
  ukupnoTransakcija: number;
  danasTransakcija: number;
  ukupanIznosTx: number;
  danasIznosTx: number;
  racunFondacije: number;
  imaPokrovitelja: boolean;
  /** Zapisi Protokola po danu, poslednjih 14; poslednji je današnji. */
  poDanima: ZapisanoDana[];
  /** Dnevni zbir po socijalnom programu (R-03, M-1) — gostu i kandidatu umesto pojedinačnih redova. */
  programiPregled: ProgramPregled[];
  /** Poslednje razmene — kartice „Razmene" i „Razmenjeno POENA". */
  razmene: Transakcija[];
  mesta: MestoNaRangListi[];
  /** Odobreni proizvođači domaće hrane, isti ljudi kao na mapi. */
  proizvodjaci: ProizvodjacNaKartici[];
  firme: FirmaNaKartici[];
  vauceri: VaucerNaKartici[];
  pokazatelji: Pokazatelji;
  /** Pokazatelji sistema (odluka vlasnika 15.11.2026): današnji zbirni brojevi za karticu na vrhu. */
  pokazateljiSistema: { dan: string; sirovo: SirovoStanje };
  pocetnaSekcija: Sekcija;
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
  firmi: number;
  firmiSaVaucerima: number;
}

/** Jedna kartica: šta piše na njoj i šta se otvara ispod njenog reda. */
type Kartica = {
  id: Exclude<Sekcija, "nijedan">;
  label: string;
  broj: number;
  /** Dok zapisa nema, rečenica umesto nule. */
  tekst?: string;
  danas?: number;
  podnaslov?: ReactNode;
  panel: ReactNode;
  /** Veza ka strani na kojoj je sadržaj u celini. */
  veza?: ReactNode;
};

export default function SistemKlijent({
  gost, verified, opticaj, protokolBalance, zapisao, ponistio, verifikovanih, korisnika,
  ukupnoTransakcija, danasTransakcija, ukupanIznosTx, danasIznosTx,
  racunFondacije, imaPokrovitelja, poDanima, programiPregled, razmene, mesta, proizvodjaci,
  firme, vauceri, pokazatelji: pk, pokazateljiSistema, pocetnaSekcija,
}: Props) {
  const t = useTranslations("sistem");
  const tf = useTranslations("firme");
  // Adresa je merodavna i pri povratku (back) — vidi `pocetnoIzAdrese`.
  const [otvorena, postaviOtvorenu] = useState<Sekcija>(() =>
    pocetnoIzAdrese("sekcija", SEKCIJE, pocetnaSekcija),
  );
  // Otvorena kartica se ogleda u adresi (?sekcija=...) bez nove navigacije, da povratak
  // (back) sa profila vrati na istu karticu.
  const otvori = (s: Sekcija) => {
    postaviOtvorenu(s);
    window.history.replaceState(null, "", s === "nijedan" ? "/sistem" : `/sistem?sekcija=${s}`);
  };

  // Kad se otvori druga kartica, panel iznad nje nestaje i sve ispod skoči naviše. Dodirnuta
  // kartica zato ostaje pod prstom: skrol se pomera za onoliko koliko se ona pomerila.
  const dodir = useRef<{ el: HTMLElement; vrh: number } | null>(null);
  const dodirni = (id: Kartica["id"], el: HTMLElement) => {
    dodir.current = { el, vrh: el.getBoundingClientRect().top };
    otvori(otvorena === id ? "nijedan" : id);
  };
  useLayoutEffect(() => {
    const d = dodir.current;
    dodir.current = null;
    if (d) skrolZa(d.el, d.el.getBoundingClientRect().top - d.vrh);
  }, [otvorena]);
  // „Zatvori" sa dna dugog spiska vraća pogled na karticu.
  const zatvori = (id: Kartica["id"]) => {
    otvori("nijedan");
    requestAnimationFrame(() => document.getElementById(`kartica-${id}`)?.scrollIntoView({ block: "center" }));
  };

  const uRavnotezi = opticaj + protokolBalance === 0;
  // Napredak do prve zadruge: mesto sa najviše ljudi u Kolu (isti broj kao na `/zadruge`).
  const najviseUMestu = Math.max(0, ...mesta.map((m) => m.uKolu));
  const spisakRazmena = <PanelRazmene gost={gost} verified={verified} razmene={razmene} />;

  // Tri grupe po četiri (odluka vlasnika 20.12.2026, krug 8). Ukupno POENA i Račun Fondacije
  // su u različitim grupama — iz dva broja jedan do drugog čitalo bi se „pokriće".
  // Račun Fondacije stoji kao broj i kad je nula.
  const grupe: { naslov: string; kartice: Kartica[] }[] = [
    {
      naslov: t("red_kolo"),
      kartice: [
        {
          id: "u-kolu", label: t("kartica_ucesnici"), broj: verifikovanih,
          podnaslov: t("ucesnici_ukupno", { n: verifikovanih + korisnika }),
          panel: <PanelLjudi vrsta="u-kolu" gost={gost} verified={verified} />,
          veza: verified && <Veza href="/korisnici">{t("veza_korisnici")}</Veza>,
        },
        {
          id: "aktivni", label: t("kartica_aktivni"), broj: pk.aktivni7,
          podnaslov: t("aktivni_30", { n: pk.aktivni30 }),
          panel: <PanelLjudi vrsta="aktivni" gost={gost} verified={verified} />,
        },
        {
          id: "cuvari", label: t("kartica_cuvari"), broj: pk.cuvara,
          panel: <PanelLjudi vrsta="cuvari" gost={gost} verified={verified} />,
        },
        {
          id: "lokacije", label: t("kartica_lokacije"), broj: mesta.length, podnaslov: t("kartica_lokacije_opis"),
          panel: <PanelMesta mesta={mesta} verified={verified} />,
        },
      ],
    },
    {
      naslov: t("red_razmena"),
      kartice: [
        {
          id: "oglasi", label: t("kartica_oglasi"), broj: pk.ponuda + pk.potraznja,
          podnaslov: t("oglasi_tip", { ponuda: pk.ponuda, potraznja: pk.potraznja }),
          panel: <PanelLjudi vrsta="oglasi" gost={gost} verified={verified} />,
          veza: <Veza href="/pijaca">{t("veza_pijaca")}</Veza>,
        },
        {
          id: "transakcije", label: t("kartica_razmene"), broj: ukupnoTransakcija, danas: danasTransakcija,
          panel: spisakRazmena,
        },
        {
          id: "razmenjeno", label: t("kartica_razmenjeno"), broj: ukupanIznosTx, danas: danasIznosTx,
          panel: spisakRazmena,
        },
        {
          id: "pregled", label: t("kartica_opticaj"), broj: opticaj, danas: poDanima.at(-1)?.poen,
          podnaslov: uRavnotezi ? `✓ ${t("zero_sum_ok")}` : `✗ ${t("zero_sum_greska")}`,
          panel: (
            <PanelPoen
              gost={gost} verified={verified} uRavnotezi={uRavnotezi}
              zapisao={zapisao} ponistio={ponistio} opticaj={opticaj}
              poDanima={poDanima} programiPregled={programiPregled}
            />
          ),
        },
      ],
    },
    {
      naslov: t("red_zajednica"),
      kartice: [
        {
          id: "gazdinstva", label: t("kartica_gazdinstva"), broj: proizvodjaci.length,
          tekst: proizvodjaci.length === 0 ? t("nula_gazdinstva") : undefined,
          panel: <PanelDomaceHrane proizvodjaci={proizvodjaci} />,
          veza: <Veza href="/pijaca?domace=1">{t("veza_gazdinstva")}</Veza>,
        },
        {
          id: "firme", label: t("kartica_firme"), broj: pk.firmi,
          tekst: pk.firmi === 0 ? t("nula_firme") : undefined,
          podnaslov: pk.firmi > 0 && t("firme_vauceri", { n: pk.firmiSaVaucerima }),
          panel: <PanelFirme firme={firme} />,
          veza:
              pk.firmi === 0 && verified ? (
                <Veza href="/postani-pokrovitelj/upis">{tf("upisi_firmu")}</Veza>
              ) : (
                <Veza href="/firme">{t("veza_firme")}</Veza>
              ),
        },
        {
          id: "vauceri", label: t("kartica_vauceri"), broj: pk.vauceraPreuzeto,
          tekst: pk.vauceraPreuzeto === 0 ? t("nula_vauceri") : undefined,
          podnaslov: pk.vauceraPreuzeto > 0 && t("vauceri_iskorisceno", { n: pk.vauceraIskorisceno }),
          panel: <PanelVauceri vauceri={vauceri} />,
          veza: <Veza href="/pijaca?tip=VAUCERI">{t("veza_vauceri")}</Veza>,
        },
        {
          id: "fondacija", label: t("kartica_racun_fondacije"), broj: racunFondacije, podnaslov: t("racun_dinara"),
          panel: <PanelFondacija gost={gost} />,
        },
      ],
    },
  ];

  return (
    // Pregledač ne sme sam da drži mesto na strani (`overflow-anchor`): to radi `skrolZa`.
    <div className="space-y-6 [overflow-anchor:none]">
      {/* Sopstveni naslov: sa pozdravom „Zdravo, X" stranica se nije razlikovala
          od Početne, pa čovek nije video da je promenio stranicu. Pozdrav ostaje
          samo na Početnoj. */}
      <NaslovStranice naslov={t("naslov_stranice")} opis={gost ? t("opis_gost") : t("opis_stranice")} />

      {/* Pokazatelji sistema (odluka vlasnika 15.11.2026): jedna široka kartica sa
          četiri bara, iznad svih ostalih kartica; kretanje po danima je na zasebnoj stranici. */}
      <PokazateljiSistemaKartica dan={pokazateljiSistema.dan} sirovo={pokazateljiSistema.sirovo} vezaKretanje />

      {/* Bez kartice statusa (odluka vlasnika 02.11.2026): status stoji na Profilu,
          Početnoj i Potvrdama; ovde bi samo gurao brojke ispod prvog ekrana. */}

      {grupe.map((g) => (
        <RedPokazatelja key={g.naslov} {...g} otvorena={otvorena} onDodir={dodirni} onZatvori={zatvori} />
      ))}

      {/* Put Kola (K4, krug 11): naslov i traka do praga uvek; tri stanice dodirom. */}
      <PutKola opticaj={opticaj} najviseUMestu={najviseUMestu} />

      {/* Rang-lista pokrovitelja ima jedan dom, `/pokrovitelji` (brana `logotip-pokrovitelja-izvor.test.ts`). */}
      <div>
        {!imaPokrovitelja && <p className="text-sm text-kolo-muted">{t("pokrovitelji_nema")}</p>}
        <Link href="/pokrovitelji" className="text-sm font-medium text-kolo-green-700 hover:underline">
          {t("ranglista_pokrovitelja")} →
        </Link>
      </div>
    </div>
  );
}

/** Pomera skrol za `razlika` piksela: na telefonu skroluje stranica, na računaru okvir iz `AppShell`. */
function skrolZa(el: HTMLElement, razlika: number) {
  if (Math.abs(razlika) < 1) return;
  for (let r = el.parentElement; r; r = r.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(r).overflowY) && r.scrollHeight > r.clientHeight) {
      r.scrollTop += razlika;
      return;
    }
  }
  window.scrollBy({ top: razlika, behavior: "instant" });
}

// ── Red kartica ───────────────────────────────────────────────────────────────

/**
 * Četiri kartice: dve kolone na telefonu, četiri na računaru. Panel otvorene kartice je u
 * mreži odmah iza njenog reda na telefonu (posle druge ili četvrte); na računaru je ceo red
 * jedan, pa ga `md:order-last` spušta ispod sve četiri.
 */
function RedPokazatelja({
  naslov, kartice, otvorena, onDodir, onZatvori,
}: {
  naslov: string;
  kartice: Kartica[];
  otvorena: Sekcija;
  onDodir: (id: Kartica["id"], el: HTMLElement) => void;
  onZatvori: (id: Kartica["id"]) => void;
}) {
  const t = useTranslations("common");
  const redni = kartice.findIndex((k) => k.id === otvorena);
  const aktivna = kartice[redni];
  const krajReda = redni < 2 ? 2 : 4;
  // 🔴 Kartice i panel su JEDAN niz sa ključevima: iz dva niza bi se kartica pri otvaranju
  // iscrtala iznova, pa `skrolZa` ne bi znao gde je bila i ekran bi skočio.
  const mreza = kartice.map((k) => (
    <Pokazatelj key={k.id} kartica={k} aktivan={k.id === otvorena} onDodir={onDodir} />
  ));
  if (aktivna) {
    mreza.splice(krajReda, 0, (
      <div
        key="panel"
        id="panel-kartice"
        role="region"
        aria-label={aktivna.label}
        className={`${klaseKartice({ padding: "nema" })} col-span-full px-4 pt-4 ring-2 ring-kolo-green-700 md:order-last md:px-5`}
      >
        <h3 className="mb-1 text-base font-semibold text-kolo-green-700">{aktivna.label}</h3>
        {/* Ključ: svaka kartica kreće od svojih prvih redova. */}
        <div key={aktivna.id}>{aktivna.panel}</div>
        {/* Uvek na dohvat ruke, i usred spiska od više stotina redova. */}
        <div className="sticky bottom-0 mt-3 flex items-center justify-between gap-3 border-t border-kolo-border bg-kolo-surface py-2">
          <span>{aktivna.veza}</span>
          <button type="button" onClick={() => onZatvori(aktivna.id)} className={klaseDugmeta({ varijanta: "tiho" })}>
            {t("zatvori")} <span aria-hidden>▴</span>
          </button>
        </div>
      </div>
    ));
  }
  return (
    <section className="space-y-2">
      <NaslovSekcije varijanta="oznaka">{naslov}</NaslovSekcije>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">{mreza}</div>
    </section>
  );
}

/**
 * Jedna kartica je dugme: dodir je pozeleni i otvori njen panel, ponovni dodir je zatvori
 * (odluka vlasnika 23.12.2026).
 */
function Pokazatelj({
  kartica: { id, label, broj, tekst, danas = 0, podnaslov }, aktivan, onDodir,
}: {
  kartica: Kartica;
  aktivan: boolean;
  onDodir: (id: Kartica["id"], el: HTMLElement) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");
  // Uniformno na telefonu (vlasnik, 24.10.2026): ista visina u redu, naslov ima
  // rezervisana dva reda, vrednost je na istom mestu, a podnaslov pri dnu — pa
  // kartica sa brojem i kartica sa rečenicom stoje poravnato jedna pored druge.
  return (
    <button
      type="button"
      id={`kartica-${id}`}
      onClick={(e) => onDodir(id, e.currentTarget)}
      aria-expanded={aktivan}
      aria-controls={aktivan ? "panel-kartice" : undefined}
      className={`${klaseKartice({ ton: aktivan ? "naglasena" : "obicna", padding: "nema", link: !aktivan })} flex h-full min-h-[9rem] w-full cursor-pointer flex-col p-3.5 text-left md:min-h-[10.5rem] md:p-5`}
    >
      <span className={`mb-1 flex min-h-[2.5em] w-full items-start justify-between gap-1 text-sm font-semibold leading-tight md:min-h-0 md:text-base ${aktivan ? "text-white/80" : "text-kolo-muted"}`}>
        {label}
        <span aria-hidden className={`shrink-0 transition-transform ${aktivan ? "rotate-180" : ""}`}>▾</span>
      </span>
      {tekst ? (
        <span className={`text-sm font-medium leading-snug md:text-base ${aktivan ? "text-white" : "text-kolo-green-700"}`}>{tekst}</span>
      ) : (
        <span className={`text-2xl font-bold leading-tight tabular-nums md:text-3xl ${aktivan ? "text-white" : "text-kolo-text"}`}>
          {broj.toLocaleString(intlTag(locale))}
        </span>
      )}
      {danas > 0 && (
        <span className={`mt-1 inline-block self-start rounded-full px-2 py-0.5 text-xs font-semibold ${aktivan ? "bg-white/20 text-white" : "bg-kolo-green-100 text-kolo-green-700"}`}>
          +{danas.toLocaleString(intlTag(locale))} {t("danas")}
        </span>
      )}
      {podnaslov && (
        <span className={`mt-auto pt-1 text-xs leading-snug ${aktivan ? "text-white/80" : "text-kolo-muted"}`}>{podnaslov}</span>
      )}
    </button>
  );
}

// ── Put Kola (K4; krug 11, prvi deo) ──────────────────────────────────────────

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
  const [otvoreno, setOtvoreno] = useZapamcenoStanje("sistem-put-kola", false);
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
