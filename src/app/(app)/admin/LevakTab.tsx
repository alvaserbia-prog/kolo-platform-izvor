"use client";

/**
 * Levak — put novog čoveka jednog TALASA (nalozi otvoreni od–do), od naloga do
 * toga da sam uvodi druge, i „druga strana“ (da li odgovaraju oni kojima se piše).
 *
 * Svaki korak se iskazuje kao udeo SVIH iz talasa: koraci nisu strogo ulančani,
 * pa donji broj ume da bude veći od gornjeg (ulazak u Kolo preko poznanika bez
 * zahteva za poziv, razmena bez sopstvene ponude). Uslovni prelazi idu posebno.
 *
 * Računanje je u `src/lib/levak.ts` (čiste funkcije, testovi), ovde je samo prikaz.
 */

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { KLASE_TABELE, KLASE_ZAGLAVLJA, KLASE_REDA, klaseTh, klaseTd } from "./tabela";
import { klaseKartice } from "@/components/ui/Kartica";
import Obavestenje from "@/components/ui/Obavestenje";
import StatKartica from "@/components/ui/StatKartica";
import { KLASE_UNOSA } from "@/components/ui/Polje";

interface Korak {
  korak: string;
  broj: number;
  udeo: number | null;
}

interface GlavniBroj {
  kljuc: string;
  dana: number;
  osnova: number;
  broj: number;
  udeo: number | null;
}

interface Odgovor {
  od: string;
  do: string;
  /** Radnje u roku od otvaranja naloga, samo za naloge kojima je rok istekao. */
  glavni: GlavniBroj[];
  nedelje: { nedelja: string; nalozi: number; glavni: GlavniBroj[] }[];
  talas: {
    koraci: Korak[];
    grana: Korak[];
    prelazi: { od: string; do: string; osnova: number; broj: number; udeo: number | null }[];
    vremena: { od: string; do: string; medijanaDana: number | null; broj: number }[];
    google: number;
    ugaseni: number;
    bezPoena: number;
    saMestom: number;
    bezPonudeUMestu: number;
  };
  drugaStrana: {
    poruke: { zapoceti: number; procitani: number; odgovor72h: number; bezOdgovora: number };
    oglasivaci: number;
    oglasivaciAktivni7: number;
    potraznja: number;
    potraznjaBezPonude: number;
  };
  /** Zbirni brojači pozivnice za period (bez podatka ko je). */
  pozivnice: { pritisnuto: number; otvoreno: number; brojiSeOd: string | null };
  aktivnostOd: string | null;
}

const DAN_MS = 24 * 60 * 60 * 1000;
const dan = (d: Date) => d.toISOString().slice(0, 10);
const procenat = (u: number | null) => (u === null ? "—" : `${u}%`);

export default function LevakTab() {
  const t = useTranslations("admin");
  const danas = dan(new Date());
  const [od, setOd] = useState(dan(new Date(Date.now() - 59 * DAN_MS)));
  const [doD, setDoD] = useState(danas);
  const [podaci, setPodaci] = useState<Odgovor | null>(null);
  const [greska, setGreska] = useState(false);

  const ucitaj = useCallback(async (a: string, b: string) => {
    setGreska(false);
    try {
      const res = await fetch(`/api/admin/levak?od=${a}&do=${b}`);
      if (!res.ok) throw new Error();
      setPodaci(await res.json());
    } catch {
      setGreska(true);
    }
  }, []);

  useEffect(() => {
    ucitaj(od, doD);
  }, [od, doD, ucitaj]);

  const brzo = (dana: number | null) => {
    setDoD(danas);
    setOd(dana === null ? "2025-01-01" : dan(new Date(Date.now() - (dana - 1) * DAN_MS)));
  };

  const ime = (k: string) => t(`levak_k_${k}`);

  const tabela = (koraci: Korak[], ukupno: number) => (
    <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
      <table className={KLASE_TABELE}>
        <thead>
          <tr className={KLASE_ZAGLAVLJA}>
            <th className={klaseTh()}>{t("levak_kolona_korak")}</th>
            <th className={`${klaseTh("desno")} w-20`}>{t("levak_kolona_ljudi")}</th>
            <th className={`${klaseTh("desno")} w-24`}>{t("levak_kolona_prolaz")}</th>
          </tr>
        </thead>
        <tbody>
          {koraci.map((k) => (
            <tr key={k.korak} className={KLASE_REDA}>
              <td className={klaseTd()}>
                <span className="text-kolo-text">{ime(k.korak)}</span>
                <span
                  className="block mt-1 h-1.5 rounded-full bg-kolo-green-500/70"
                  style={{ width: ukupno > 0 ? `${Math.max(2, Math.round((k.broj / ukupno) * 100))}%` : "2%" }}
                />
              </td>
              <td className={`${klaseTd("desno")} font-semibold text-kolo-text`}>{k.broj}</td>
              <td className={`${klaseTd("desno")} text-kolo-muted`}>{procenat(k.udeo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-kolo-muted">{t("levak_opis")}</p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-kolo-muted">
          {t("levak_od")}
          <input type="date" value={od} max={doD} onChange={(e) => e.target.value && setOd(e.target.value)} className={`${KLASE_UNOSA} mt-1 w-auto`} />
        </label>
        <label className="text-xs text-kolo-muted">
          {t("levak_do")}
          <input type="date" value={doD} min={od} max={danas} onChange={(e) => e.target.value && setDoD(e.target.value)} className={`${KLASE_UNOSA} mt-1 w-auto`} />
        </label>
        <div className="flex flex-wrap gap-2">
          {([7, 30, 60, null] as const).map((d) => (
            <button
              key={String(d)}
              onClick={() => brzo(d)}
              className="min-h-9 px-3 rounded-kontrola text-xs font-semibold bg-kolo-bg border border-kolo-border text-kolo-muted hover:bg-kolo-border"
            >
              {d === null ? t("levak_brzo_sve") : t("levak_brzo_dana", { dana: d })}
            </button>
          ))}
        </div>
      </div>

      {greska && <Obavestenje vrsta="greska">{t("levak_greska")}</Obavestenje>}
      {!podaci && !greska && <p className="text-sm text-kolo-muted">{t("levak_ucitavanje")}</p>}

      {podaci && (() => {
        const ukupno = podaci.talas.koraci[0]?.broj ?? 0;
        const s = podaci.drugaStrana;
        return (
          <>
            <p className="text-xs font-semibold text-kolo-text">
              {t("levak_talas", { broj: ukupno, google: podaci.talas.google, ugaseni: podaci.talas.ugaseni })}
            </p>

            {ukupno === 0 ? (
              <p className="text-sm text-kolo-muted">{t("levak_bez_perioda")}</p>
            ) : (
              <>
                <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_glavni")}</h3>
                <p className="text-xs text-kolo-muted">{t("levak_glavni_opis")}</p>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {podaci.glavni.map((g) => (
                    <StatKartica
                      key={g.kljuc}
                      oznaka={t(`levak_g_${g.kljuc}`, { dana: g.dana })}
                      vrednost={procenat(g.udeo)}
                      podnaslov={g.osnova === 0 ? t("levak_rok_tece") : t("levak_od_naloga", { broj: g.broj, osnova: g.osnova })}
                    />
                  ))}
                </div>

                <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_nedelje")}</h3>
                <p className="text-xs text-kolo-muted">{t("levak_nedelje_opis")}</p>
                <div className={`${klaseKartice({ padding: "nema" })} overflow-x-auto`}>
                  <table className={KLASE_TABELE}>
                    <thead>
                      <tr className={KLASE_ZAGLAVLJA}>
                        <th className={klaseTh()}>{t("levak_kolona_nedelja")}</th>
                        <th className={klaseTh("desno")}>{t("levak_kolona_nalozi")}</th>
                        {podaci.glavni.map((g) => (
                          <th key={g.kljuc} className={klaseTh("desno")}>{t(`levak_g_${g.kljuc}`, { dana: g.dana })}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {podaci.nedelje.map((n) => (
                        <tr key={n.nedelja} className={KLASE_REDA}>
                          <td className={`${klaseTd()} whitespace-nowrap text-kolo-text`}>
                            {new Date(n.nedelja).toLocaleDateString("sr-RS", { timeZone: "UTC" })}
                          </td>
                          <td className={`${klaseTd("desno")} font-semibold text-kolo-text`}>{n.nalozi}</td>
                          {n.glavni.map((g) => (
                            <td key={g.kljuc} className={`${klaseTd("desno")} whitespace-nowrap text-kolo-text`}>
                              {g.osnova === 0 ? "—" : (
                                <>
                                  <span className="font-semibold">{procenat(g.udeo)}</span>{" "}
                                  <span className="text-xs text-kolo-muted">{g.broj}/{g.osnova}</span>
                                </>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_put")}</h3>
                {tabela(podaci.talas.koraci, ukupno)}

                <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_grana")}</h3>
                <p className="text-xs text-kolo-muted">{t("levak_grana_opis")}</p>
                {tabela(podaci.talas.grana, ukupno)}

                <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_prelazi")}</h3>
                <ul className="space-y-1 text-sm text-kolo-text">
                  {podaci.talas.prelazi.map((p) => (
                    <li key={`${p.od}-${p.do}`}>
                      {t("levak_prelaz", { od: ime(p.od), do: ime(p.do), broj: p.broj, osnova: p.osnova })}{" "}
                      <span className="font-semibold">{procenat(p.udeo)}</span>
                    </li>
                  ))}
                </ul>

                <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_vremena")}</h3>
                <ul className="space-y-1 text-sm text-kolo-text">
                  {podaci.talas.vremena.map((v) => (
                    <li key={`${v.od}-${v.do}`}>
                      {t("levak_vreme", { od: ime(v.od), do: ime(v.do), broj: v.broj })}{" "}
                      <span className="font-semibold">{v.medijanaDana === null ? "—" : t("levak_dana", { dana: v.medijanaDana })}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_kocnice")}</h3>
            <p className="text-xs text-kolo-muted">{t("levak_kocnice_opis")}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <StatKartica
                oznaka={t("levak_kocnica_poruke", { zapoceti: s.poruke.zapoceti })}
                vrednost={`${s.poruke.procitani} / ${s.poruke.odgovor72h} / ${s.poruke.bezOdgovora}`}
              />
              <StatKartica
                oznaka={t("levak_kocnica_oglasivaci", { ukupno: s.oglasivaci })}
                vrednost={`${s.oglasivaciAktivni7} / ${s.oglasivaci}`}
              />
              <StatKartica
                oznaka={t("levak_kocnica_poen", { ukupno })}
                vrednost={`${podaci.talas.bezPoena} / ${ukupno}`}
              />
              <StatKartica
                oznaka={t("levak_kocnica_mesto", { saMestom: podaci.talas.saMestom })}
                vrednost={`${podaci.talas.bezPonudeUMestu} / ${podaci.talas.saMestom}`}
              />
              <StatKartica
                oznaka={t("levak_kocnica_potraznja", { ukupno: s.potraznja })}
                vrednost={`${s.potraznjaBezPonude} / ${s.potraznja}`}
              />
            </div>

            <h3 className="text-sm font-semibold text-kolo-text">{t("levak_naslov_pozivnice")}</h3>
            <p className="text-xs text-kolo-muted">
              {t("levak_pozivnice_opis")}{" "}
              {podaci.pozivnice.brojiSeOd
                ? t("levak_pozivnice_od", { datum: new Date(podaci.pozivnice.brojiSeOd).toLocaleDateString("sr-RS") })
                : t("levak_pozivnice_prazno")}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <StatKartica oznaka={t("levak_pozivnice_pritisnuto")} vrednost={String(podaci.pozivnice.pritisnuto)} />
              <StatKartica oznaka={t("levak_pozivnice_otvoreno")} vrednost={String(podaci.pozivnice.otvoreno)} />
            </div>

            {podaci.aktivnostOd && (
              <p className="text-xs text-kolo-muted">
                {t("levak_napomena_dnevnik", { datum: new Date(podaci.aktivnostOd).toLocaleDateString("sr-RS") })}
              </p>
            )}
          </>
        );
      })()}
    </div>
  );
}
