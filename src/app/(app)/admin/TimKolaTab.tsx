"use client";

/**
 * Tim Kola — Admin (Pravilnik o operativnom doprinosu Glava VIII, čl. 26–31; set 5.2.4).
 *
 * Admin panel je alat operative: odsek otvara i zatvara Upravni odbor (u Fazi 2 UO i
 * Gornje Kolo, čl. 27 st. 3), a ovde se ta odluka samo UPISUJE, uz obaveznu napomenu.
 * Volonter se javlja sam; „Ugovor zaključen" se upisuje kad je ugovor o volontiranju
 * potpisan na papiru. Koordinatora određuju volonteri dogovorom, upisuje ga admin.
 *
 * 🔴 Ime, adresa i datum rođenja iz ugovora se ovde ne upisuju (radnja br. 30).
 * 🔴 Volontiranje samo po sebi ne evidentira POEN (čl. 31) — ovde nema ničega o POEN-u.
 */

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Kartica from "@/components/ui/Kartica";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Pecat from "@/components/ui/Pecat";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import { useDijalog } from "@/components/ui/Dijalog";
import { fmtDatum } from "@/lib/format";
import { NAPOMENA_MAX, type Ko } from "@/lib/tim-kola-pravila";
import TimPrijaveSpisak from "./TimPrijaveSpisak";

type OdsekAdmin = { kod: string; ko: Ko; otvoren: boolean; otvorenAt: string | null; zatvorenAt: string | null; napomena: string | null };
type Volonter = {
  id: string;
  pseudonim: string;
  odsek: string;
  status: "PRIJAVLJEN" | "AKTIVAN" | "PRESTAO";
  ugovorZakljucenAt: string | null;
  poverljivostAt: string | null;
  koordinator: boolean;
  datum: string;
  prestaoAt: string | null;
};
type Podaci = { sektori: { kod: string; odseci: OdsekAdmin[] }[]; volonteri: Volonter[] };

const OZNAKA_KO: Record<Ko, string> = { U: "U", K: "K", C: "Č" };

export default function TimKolaTab({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("admin");
  const tt = useTranslations("timKola");
  const locale = useLocale();
  const [podaci, setPodaci] = useState<Podaci | null>(null);
  const [napomene, setNapomene] = useState<Record<string, string>>({});
  const [radi, setRadi] = useState<string | null>(null);
  const [greska, setGreska] = useState<string | null>(null);
  const { dijalog, potvrdi } = useDijalog();

  const ucitaj = useCallback(async () => {
    const r = await fetch("/api/admin/tim-kola", { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    setPodaci(r.ok ? d : { sektori: [], volonteri: [] });
  }, []);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const posalji = async (kljuc: string, url: string, body: unknown) => {
    setRadi(kljuc);
    setGreska(null);
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setGreska(d.error ?? t("tim_greska"));
    setRadi(null);
    await ucitaj();
    onDone?.();
    return r.ok;
  };

  const odsek = async (o: OdsekAdmin) => {
    const radnja = o.otvoren ? "ZATVORI" : "OTVORI";
    const ok = await posalji(o.kod, `/api/admin/tim-kola/odseci/${o.kod}`, { radnja, napomena: napomene[o.kod] ?? "" });
    if (ok) setNapomene((s) => ({ ...s, [o.kod]: "" }));
  };

  const volonter = async (v: Volonter, radnja: "UGOVOR" | "PRESTANAK" | "KOORDINATOR", da?: boolean) => {
    if (radnja === "PRESTANAK" && !(await potvrdi({ poruka: `${v.pseudonim}: ${t("tim_prestanak")}`, dugme: t("tim_prestanak"), opasno: true }))) return;
    await posalji(v.id, `/api/admin/tim-kola/volonteri/${v.id}`, { radnja, da });
  };

  if (podaci === null) return <p className="text-sm text-kolo-muted">{t("tim_ucitavanje")}</p>;

  return (
    <div className="space-y-6">
      {dijalog}
      <NaslovSekcije opis={t("tim_opis")}>{t("tim_naslov")}</NaslovSekcije>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}

      {/* Prijave za Tim Kola (139) stoje prve: na njih se odgovara telefonom ili porukom. */}
      <TimPrijaveSpisak />

      <section className="space-y-3">
        <NaslovSekcije nivo={3}>{t("tim_volonteri")}</NaslovSekcije>
        {podaci.volonteri.length === 0 ? (
          <p className="text-sm text-kolo-muted">{t("tim_prazno")}</p>
        ) : (
          <ul className="space-y-2">
            {podaci.volonteri.map((v) => (
              <Kartica as="li" key={v.id} padding="sm" className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-kolo-text">{v.pseudonim}</span>
                  <span className="text-kolo-muted">{tt(`odsek.${v.odsek}.naziv`)}</span>
                  <Pecat ton={v.status === "AKTIVAN" ? "zeleni" : "sivi"}>{t(`tim_status_${v.status}`)}</Pecat>
                  {v.koordinator && <Pecat ton="zlatni">{t("tim_koordinator")}</Pecat>}
                </div>
                <p className="text-xs text-kolo-muted">
                  {[
                    t("tim_javio_se", { datum: fmtDatum(v.datum, locale) }),
                    v.ugovorZakljucenAt ? t("tim_ugovor_datum", { datum: fmtDatum(v.ugovorZakljucenAt, locale) }) : null,
                    v.poverljivostAt ? t("tim_poverljivost", { datum: fmtDatum(v.poverljivostAt, locale) }) : null,
                    v.prestaoAt ? t("tim_prestao_datum", { datum: fmtDatum(v.prestaoAt, locale) }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {v.status !== "PRESTAO" && (
                  <div className="flex flex-wrap gap-2">
                    {v.status === "PRIJAVLJEN" && (
                      <Dugme velicina="sm" disabled={radi === v.id} onClick={() => volonter(v, "UGOVOR")}>
                        {t("tim_ugovor")}
                      </Dugme>
                    )}
                    {v.status === "AKTIVAN" && (
                      <Dugme varijanta="sekundarno" velicina="sm" disabled={radi === v.id} onClick={() => volonter(v, "KOORDINATOR", !v.koordinator)}>
                        {v.koordinator ? t("tim_koordinator_ne") : t("tim_koordinator_da")}
                      </Dugme>
                    )}
                    <Dugme varijanta="tiho" velicina="sm" disabled={radi === v.id} onClick={() => volonter(v, "PRESTANAK")}>
                      {t("tim_prestanak")}
                    </Dugme>
                  </div>
                )}
              </Kartica>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <NaslovSekcije nivo={3}>{t("tim_odseci")}</NaslovSekcije>
        {podaci.sektori.map((s) => (
          <div key={s.kod} className="space-y-2">
            <p className="text-sm font-semibold text-kolo-text">{tt(`sektor.${s.kod}`)}</p>
            <ul className="space-y-2">
              {s.odseci.map((o) => (
                <Kartica as="li" key={o.kod} padding="sm" className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-kolo-text">{tt(`odsek.${o.kod}.naziv`)}</span>
                    <span className="text-kolo-muted">{t("tim_ko", { ko: OZNAKA_KO[o.ko] })}</span>
                    <Pecat ton={o.otvoren ? "zeleni" : "sivi"}>{o.otvoren ? t("tim_otvoren") : t("tim_zatvoren")}</Pecat>
                  </div>
                  {o.napomena && <p className="text-xs text-kolo-muted">{o.napomena}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={napomene[o.kod] ?? ""}
                      onChange={(e) => setNapomene((x) => ({ ...x, [o.kod]: e.target.value }))}
                      maxLength={NAPOMENA_MAX}
                      placeholder={t("tim_napomena")}
                      aria-label={t("tim_napomena")}
                      className={KLASE_UNOSA + " flex-1"}
                    />
                    <Dugme varijanta={o.otvoren ? "sekundarno" : "primarno"} velicina="sm" disabled={radi === o.kod} onClick={() => odsek(o)}>
                      {o.otvoren ? t("tim_zatvori") : t("tim_otvori")}
                    </Dugme>
                  </div>
                </Kartica>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
