"use client";

/**
 * Sadržaj ispod kartica na `/sistem` — po jedan panel za svaku karticu (odluka vlasnika
 * 23.12.2026). Panel se crta tek kad se kartica dodirne, pa tek tada i traži podatke.
 *
 * 🔴 Šta ko vidi odlučuje server (`/api/pocetna/liste`, `page.tsx`); ovde se samo kaže zašto
 * spiska nema: gostu `ZatvorenoGostu`, kandidatu `ZatvorenoKandidatu`.
 */
import { useZapamcenoStanje } from "@/hooks/useZapamcenoStanje";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { profilHref } from "@/lib/profil-link";
import { normalizujLokaciju } from "@/lib/lokacija-kljuc";
import {
  PO_UCITAVANJU,
  aktivniPoDanima,
  cuvariKola,
  poBrojuOglasa,
  uKolu,
  type CovekNaKartici,
  type MestoNaRangListi,
} from "@/lib/sistem-kartice-pravila";
import type { ZapisanoDana } from "@/lib/protokol/zapisano-po-danima";
import KorisnikAvatar from "@/components/KorisnikAvatar";
import Pseudonim from "@/components/Pseudonim";
import { SpisakZapisa, type Transakcija } from "@/components/SistemListe";
import { klaseDugmeta } from "@/components/ui/Dugme";
import DinarskaStranaProjekata from "./DinarskaStranaProjekata";
import { SaZnakom, usePoen } from "@/components/Mera";

// ── Zajedničko ────────────────────────────────────────────────────────────────

/** Spisak koji gost ne vidi: jedna rečenica i put unutra (bez objašnjenja zašto). */
export function ZatvorenoGostu() {
  const t = useTranslations("sistem");
  return (
    <div className="py-3 text-center">
      <p className="mb-4 text-sm text-kolo-muted">{t("gost_zatvoreno")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/registracija" className={klaseDugmeta({ varijanta: "zlatno" })}>{t("gost_pridruzi")}</Link>
        <Link href="/login" className={klaseDugmeta({ varijanta: "sekundarno" })}>{t("gost_prijavi")}</Link>
      </div>
    </div>
  );
}

function ZatvorenoKandidatu() {
  const t = useTranslations("sistem");
  return (
    <div className="py-3 text-center">
      <p className="mb-4 text-sm text-kolo-muted">{t("clanovi_pregled_blokiran")}</p>
      <Link href="/verifikacija" className={klaseDugmeta()}>{t("verifikuj_dugme_link")}</Link>
    </div>
  );
}

function Poruka({ children }: { children: ReactNode }) {
  return <p className="py-4 text-center text-sm text-kolo-muted">{children}</p>;
}

export function Veza({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-10 items-center text-sm font-semibold text-kolo-green-700 hover:underline">
      {children}
    </Link>
  );
}

function JosDugme({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  const t = useTranslations("sistem");
  return (
    <div className="pt-3 text-center">
      <button type="button" onClick={onClick} disabled={disabled} className={klaseDugmeta({ varijanta: "sekundarno" })}>
        {t("jos")}
      </button>
    </div>
  );
}

/** Redovi po `PO_UCITAVANJU`; ostatak stiže dugmetom. */
function PoDelovima<T>({ stavke, red }: { stavke: T[]; red: (stavka: T, i: number, sve: T[]) => ReactNode }) {
  const [koliko, setKoliko] = useZapamcenoStanje("sistem-spisak", PO_UCITAVANJU);
  return (
    <>
      <ul>{stavke.slice(0, koliko).map((s, i) => red(s, i, stavke))}</ul>
      {stavke.length > koliko && <JosDugme onClick={() => setKoliko((n) => n + PO_UCITAVANJU)} />}
    </>
  );
}

const RED = "flex items-center gap-3 border-b border-kolo-border/40 py-2.5 last:border-b-0";

function Rang({ n }: { n: number }) {
  return <span className="w-7 shrink-0 text-right text-xs font-semibold tabular-nums text-kolo-muted">{n}.</span>;
}

// ── Ljudi: U Kolu, Aktivni, Čuvari, Aktivni oglasi ────────────────────────────

export type VrstaLjudi = "u-kolu" | "aktivni" | "cuvari" | "oglasi";

const IZBOR: Record<VrstaLjudi, (ljudi: CovekNaKartici[]) => CovekNaKartici[]> = {
  "u-kolu": uKolu,
  aktivni: aktivniPoDanima,
  cuvari: cuvariKola,
  oglasi: poBrojuOglasa,
};

export function PanelLjudi({ vrsta, gost, verified }: { vrsta: VrstaLjudi; gost: boolean; verified: boolean }) {
  if (gost) return <ZatvorenoGostu />;
  if (!verified) return <ZatvorenoKandidatu />;
  return <SpisakLjudi vrsta={vrsta} />;
}

function SpisakLjudi({ vrsta }: { vrsta: VrstaLjudi }) {
  const { poenN } = usePoen();
  const t = useTranslations("sistem");
  const tc = useTranslations("common");
  const tk = useTranslations("korisnici");
  // Četiri kartice dele jedan odgovor servera.
  const { data, isError } = useQuery({
    queryKey: ["sistem-ljudi"],
    queryFn: async (): Promise<CovekNaKartici[]> => {
      const r = await fetch("/api/pocetna/liste?sekcija=ljudi");
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()).ljudi;
    },
    staleTime: 60_000,
  });
  if (isError) return <Poruka>{tc("greska_ucitavanja")}</Poruka>;
  if (!data) return <Poruka>{tc("ucitavanje")}</Poruka>;

  const ljudi = IZBOR[vrsta](data);
  if (ljudi.length === 0) return <Poruka>{t(vrsta === "oglasi" ? "nema_oglasa" : "nema_aktivnih")}</Poruka>;

  // Aktivni su u grupama po danu, čuvari po mestu; ostali spiskovi su rang-liste bez grupa.
  const grupisano = vrsta === "aktivni" || vrsta === "cuvari";
  const grupa = (c: CovekNaKartici) => (vrsta === "aktivni" ? c.dana : normalizujLokaciju(c.mesto));
  const naslovGrupe = (c: CovekNaKartici) => {
    if (vrsta === "cuvari") return c.mesto?.trim() || tk("bez_mesta");
    const dana = c.dana ?? 0;
    return dana <= 2 ? t(`aktivni_dan_${dana as 0 | 1 | 2}`) : t("aktivni_dan_n", { n: dana });
  };

  return (
    <PoDelovima
      stavke={ljudi}
      red={(c, i, sve) => (
        <li key={c.id}>
          {grupisano && (i === 0 || grupa(c) !== grupa(sve[i - 1])) && (
            <p className="mt-3 rounded-kontrola bg-kolo-green-50 px-3 py-1.5 text-sm font-semibold text-kolo-green-700">
              {naslovGrupe(c)} ({sve.filter((x) => grupa(x) === grupa(c)).length})
            </p>
          )}
          <div className={RED}>
            {!grupisano && <Rang n={i + 1} />}
            <KorisnikAvatar avatar={c.avatar} pseudonim={c.pseudonim} userId={c.id} size={32} />
            <div className="min-w-0 flex-1">
              <Link href={profilHref(c)} className="block truncate text-sm font-semibold text-kolo-green-700 hover:underline">
                <Pseudonim>{c.pseudonim}</Pseudonim>
              </Link>
              {c.mesto && vrsta !== "cuvari" && <p className="truncate text-xs text-kolo-muted">{c.mesto}</p>}
            </div>
            <span className="shrink-0 text-right text-sm font-bold tabular-nums text-kolo-text">
              {vrsta === "oglasi" ? t("oglasa_n", { n: c.oglasa }) : <SaZnakom>{tc("poen_n", poenN(c.poen))}</SaZnakom>}
            </span>
          </div>
        </li>
      )}
    />
  );
}

// ── Mesta ─────────────────────────────────────────────────────────────────────

export function PanelMesta({ mesta, verified }: { mesta: MestoNaRangListi[]; verified: boolean }) {
  const t = useTranslations("sistem");
  if (mesta.length === 0) return <Poruka>{t("lok_nema")}</Poruka>;
  return (
    <PoDelovima
      stavke={mesta}
      red={(m, i) => (
        <li key={m.kljuc} className={RED}>
          <Rang n={i + 1} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            {verified ? (
              <Link href={`/korisnici?mesto=${encodeURIComponent(m.kljuc)}`} className="text-kolo-green-700 hover:underline">
                {m.naziv}
              </Link>
            ) : (
              m.naziv
            )}
          </span>
          <span className="shrink-0 text-xs tabular-nums text-kolo-muted">{t("lok_clanova", { ukupno: m.ukupno, verif: m.uKolu })}</span>
        </li>
      )}
    />
  );
}

// ── Razmene i Razmenjeno POENA ────────────────────────────────────────────────

/** Obe kartice otvaraju isti spisak: broje isti skup, jedna komade, druga POEN-e. */
export function PanelRazmene({ gost, verified, razmene }: { gost: boolean; verified: boolean; razmene: Transakcija[] }) {
  const t = useTranslations("sistem");
  if (gost) return <ZatvorenoGostu />;
  if (razmene.length === 0) return <Poruka>{t("nema_tx")}</Poruka>;
  return (
    <>
      <p className="text-xs font-semibold text-kolo-muted">{t("poslednjih_transfera", { count: razmene.length })}</p>
      <SpisakZapisa zapisi={razmene} verified={verified} />
    </>
  );
}

// ── Ukupno POENA ──────────────────────────────────────────────────────────────

export interface ProgramPregled {
  datum: string;
  program: string;
  label: string;
  korisnika: number;
  poen: number;
}

export function PanelPoen({
  gost, verified, uRavnotezi, zapisao, ponistio, opticaj, poDanima, programiPregled,
}: {
  gost: boolean;
  verified: boolean;
  uRavnotezi: boolean;
  zapisao: number;
  ponistio: number;
  opticaj: number;
  poDanima: ZapisanoDana[];
  programiPregled: ProgramPregled[];
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");
  const broj = (n: number) => n.toLocaleString(intlTag(locale));
  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-kolo-muted">{t("kartica_opticaj_opis")}</p>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt>{t("zapisano_ukupno")}</dt>
            <dd className="font-semibold tabular-nums">{broj(zapisao)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>{t("zapisano_ponisteno")}</dt>
            <dd className="font-semibold tabular-nums">−{broj(ponistio)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-kolo-border pt-1.5 font-bold">
            <dt>{t("zapisano_sada")}</dt>
            <dd className="tabular-nums">{broj(opticaj)}</dd>
          </div>
        </dl>
        {uRavnotezi && <p className="mt-2 text-xs text-kolo-muted">{t("zero_sum_ok_opis")}</p>}
      </div>

      {verified && poDanima.length > 0 && <Zapisano14Dana dani={poDanima} />}

      {/* 🔴 Dnevni zbir po programu: gostu i kandidatu stoji UMESTO pojedinačnih zapisa
          (programi čl. 20 st. 2), pa je njima otvoren; ko je u Kolu, zapise vidi ispod. */}
      {programiPregled.length > 0 && <DnevniZbirPrograma stavke={programiPregled} otvoren={!verified} />}

      {gost ? <ZatvorenoGostu /> : <Zapisi verified={verified} />}
    </div>
  );
}

type VrstaZapisa = "protokol" | "svi";

function Zapisi({ verified }: { verified: boolean }) {
  const t = useTranslations("sistem");
  const tc = useTranslations("common");
  const [vrsta, setVrsta] = useZapamcenoStanje<VrstaZapisa>("sistem-zapisi", "protokol");
  const { data, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["sistem-zapisi", vrsta],
    queryFn: async ({ pageParam }): Promise<{ stavke: Transakcija[]; imaJos: boolean }> => {
      const r = await fetch(`/api/pocetna/liste?sekcija=${vrsta}&od=${pageParam}`);
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    },
    initialPageParam: 0,
    getNextPageParam: (zadnja, sve) => (zadnja.imaJos ? sve.length * PO_UCITAVANJU : undefined),
    staleTime: 60_000,
    // Učitani delovi čekaju povratak i posle dužeg zadržavanja na drugoj strani.
    gcTime: 30 * 60_000,
  });
  // Zapis stigao između dva učitavanja pomera redove, pa isti red ume da dođe dvaput.
  const zapisi = [...new Map((data?.pages ?? []).flatMap((p) => p.stavke).map((z) => [z.id, z])).values()];

  return (
    <div>
      <div role="group" aria-label={t("protokol_tx_naslov")} className="grid grid-cols-2 gap-2">
        {(["protokol", "svi"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === vrsta}
            onClick={() => setVrsta(v)}
            className={klaseDugmeta({ varijanta: v === vrsta ? "primarno" : "sekundarno", punaSirina: true })}
          >
            {t(`zapisi_${v}`)}
          </button>
        ))}
      </div>
      {isError ? (
        <Poruka>{tc("greska_ucitavanja")}</Poruka>
      ) : !data ? (
        <Poruka>{tc("ucitavanje")}</Poruka>
      ) : zapisi.length === 0 ? (
        <Poruka>{t("nema_tx")}</Poruka>
      ) : (
        <SpisakZapisa zapisi={zapisi} verified={verified} />
      )}
      {hasNextPage && <JosDugme onClick={() => fetchNextPage()} disabled={isFetchingNextPage} />}
    </div>
  );
}

function Zapisano14Dana({ dani }: { dani: ZapisanoDana[] }) {
  const { osnovno } = usePoen();
  const locale = useLocale();
  const t = useTranslations("sistem");
  const tc = useTranslations("common");
  const najvise = Math.max(...dani.map((d) => d.poen), 1);
  const datum = (d: ZapisanoDana) => `${d.dan.slice(8)}.${d.dan.slice(5, 7)}.`;
  const danas = dani[dani.length - 1];
  return (
    <div>
      <p className="text-sm font-semibold text-kolo-text">{t("emisija_14_dana")}</p>
      <div className="mt-3 flex h-24 items-end gap-1.5">
        {dani.map((d) => (
          <div
            key={d.dan}
            title={`${datum(d)} ${d.poen.toLocaleString(intlTag(locale))}`}
            className="flex-1 rounded-t-sm bg-kolo-green-500"
            style={{ height: `${Math.max((d.poen / najvise) * 100, 2)}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-kolo-muted">
        <span>{datum(dani[0])}</span>
        <span>{datum(danas)}</span>
      </div>
      <p className="mt-2 text-xs text-kolo-muted">
        {t("emisija_danas")} <strong className="text-kolo-text">{tc("poen_n", osnovno(danas.poen))}</strong>
      </p>
    </div>
  );
}

function DnevniZbirPrograma({ stavke, otvoren }: { stavke: ProgramPregled[]; otvoren: boolean }) {
  const { osnovno } = usePoen();
  const locale = useLocale();
  const t = useTranslations("sistem");
  const tc = useTranslations("common");
  return (
    <details open={otvoren}>
      <summary className="cursor-pointer py-1 text-sm font-semibold text-kolo-text">{t("programi_zbir_naslov")}</summary>
      <p className="mt-1 text-xs text-kolo-muted">{t("programi_zbir_opis")}</p>
      <ul className="mt-1">
        {stavke.map((r) => (
          <li key={`${r.datum}-${r.program}`} className="border-b border-kolo-border/40 py-2.5 last:border-b-0">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>{r.label}</span>
              <span className="shrink-0 font-bold tabular-nums">{tc("poen_n", osnovno(r.poen))}</span>
            </div>
            <p className="mt-0.5 flex justify-between gap-3 text-xs text-kolo-muted">
              <span>
                {new Date(r.datum).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "2-digit", year: "numeric" })}
              </span>
              <span>{t("programi_zbir_korisnika")}: {r.korisnika}</span>
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}

// ── Domaća hrana, Firme, Vaučeri ────────────────────────────────────────────────

export type ProizvodjacNaKartici = { id: string; naziv: string; mesto: string | null };
export type FirmaNaKartici = { id: string; naziv: string; mesto: string; vrsta: "FIRMA" | "GAZDINSTVO"; vaucera: number };
export type VaucerNaKartici = { id: string; opis: string; davalac: string; mesto: string; poen: number; preostalo: number };

function RedVeze({ href, naslov, opis, desno }: { href?: string; naslov: ReactNode; opis: string | null; desno?: ReactNode }) {
  return (
    <li className={RED}>
      <div className="min-w-0 flex-1">
        {href ? (
          <Link href={href} className="block truncate text-sm font-semibold text-kolo-green-700 hover:underline">{naslov}</Link>
        ) : (
          <p className="truncate text-sm font-semibold">{naslov}</p>
        )}
        {opis && <p className="truncate text-xs text-kolo-muted">{opis}</p>}
      </div>
      {desno && <span className="shrink-0 text-right text-xs font-semibold text-kolo-text">{desno}</span>}
    </li>
  );
}

export function PanelDomaceHrane({ proizvodjaci }: { proizvodjaci: ProizvodjacNaKartici[] }) {
  const t = useTranslations("sistem");
  if (proizvodjaci.length === 0) return <Poruka>{t("nula_gazdinstva")}</Poruka>;
  return (
    <PoDelovima
      stavke={proizvodjaci}
      red={(p) => <RedVeze key={p.id} href={`/pijaca?oglasivac=${encodeURIComponent(p.id)}`} naslov={p.naziv} opis={p.mesto} />}
    />
  );
}

export function PanelFirme({ firme }: { firme: FirmaNaKartici[] }) {
  const t = useTranslations("sistem");
  const tf = useTranslations("firme");
  if (firme.length === 0) return <Poruka>{t("nula_firme")}</Poruka>;
  return (
    <PoDelovima
      stavke={firme}
      red={(f) => (
        <RedVeze
          key={f.id}
          href={f.vaucera > 0 ? `/pijaca?tip=VAUCERI&upis=${encodeURIComponent(f.id)}` : undefined}
          naslov={
            <>
              {f.naziv}
              {f.vrsta === "GAZDINSTVO" && <span className="ml-2 text-xs font-normal text-kolo-muted">{tf("oznaka_gazdinstvo")}</span>}
            </>
          }
          opis={f.mesto}
          desno={f.vaucera > 0 && tf("vaucera_n", { n: f.vaucera })}
        />
      )}
    />
  );
}

export function PanelVauceri({ vauceri }: { vauceri: VaucerNaKartici[] }) {
  const { poenN } = usePoen();
  const t = useTranslations("sistem");
  const tc = useTranslations("common");
  const tf = useTranslations("firme");
  if (vauceri.length === 0) return <Poruka>{t("nema_vaucera")}</Poruka>;
  return (
    <PoDelovima
      stavke={vauceri}
      red={(v) => (
        <RedVeze
          key={v.id}
          naslov={v.opis}
          opis={`${v.davalac} · ${v.mesto}`}
          desno={<><SaZnakom>{tc("poen_n", poenN(v.poen))}</SaZnakom><br /><span className="font-normal text-kolo-muted">{tf("vaucera_n", { n: v.preostalo })}</span></>}
        />
      )}
    />
  );
}

// ── Račun Fondacije ───────────────────────────────────────────────────────────

interface FondTx {
  id: string;
  datum: string;
  smer: "PRILIV" | "ODLIV";
  kategorija: string;
  opis: string;
  iznosRSD: number;
}

/** Zapisi sa bankovnog računa (priliv i odliv, u dinarima), pa dinarska strana projekata. */
export function PanelFondacija({ gost }: { gost: boolean }) {
  const t = useTranslations("sistem");
  return (
    <div>
      <p className="mb-2 text-sm text-kolo-muted">{t("kartica_racun_fondacije_opis")}</p>
      {gost ? (
        <ZatvorenoGostu />
      ) : (
        <>
          <ZapisiRacuna />
          {/* Odvojeno od kalkulacije nabavke (nabavke čl. 37 st. 2). */}
          <DinarskaStranaProjekata />
        </>
      )}
    </div>
  );
}

function ZapisiRacuna() {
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

  if (stavke === null) return <Poruka>{t("fondacija_ucitavanje")}</Poruka>;
  if (stavke.length === 0) return <Poruka>{t("fondacija_nema_tx")}</Poruka>;
  return (
    <PoDelovima
      stavke={stavke}
      red={(s) => (
        <li key={s.id} className={RED}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-kolo-text">{s.opis}</p>
            <p className="text-xs text-kolo-muted">
              {s.kategorija} · {new Date(s.datum).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "2-digit", year: "numeric" })}
            </p>
          </div>
          <span className={`shrink-0 text-sm font-bold tabular-nums ${s.smer === "PRILIV" ? "text-kolo-green-700" : "text-kolo-danger"}`}>
            {s.smer === "PRILIV" ? "+" : "−"}{s.iznosRSD.toLocaleString(intlTag(locale))}
          </span>
        </li>
      )}
    />
  );
}
