"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Kartica from "@/components/ui/Kartica";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Pecat from "@/components/ui/Pecat";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import Stranica from "@/components/ui/Stranica";
import Ucitavanje from "@/components/ui/Ucitavanje";
import { useDijalog } from "@/components/ui/Dijalog";
import { fmtDatum, fmtDatumVreme } from "@/lib/format";
import { OPIS_MAX, MESTA_MAX, type Ko, type Posledica } from "@/lib/tim-kola-pravila";

type OdsekPrikaz = { kod: string; ko: Ko; otvoren: boolean; brojAktivnih: number; smem: boolean; poverljivost: boolean };
type Moj = {
  odsek: string;
  ko: Ko;
  status: "PRIJAVLJEN" | "AKTIVAN";
  ugovorZakljucenAt: string | null;
  koordinator: boolean;
  smeStatusom: boolean;
  zabranaDo: string | null;
  trajno: boolean;
  posledice: { kada: string; posledica: Posledica }[];
};
type Podaci = { sektori: { kod: string; odseci: OdsekPrikaz[] }[]; moj: Moj | null };

/**
 * Tim Kola (operativni čl. 26–31): mapa sektora i odseka iz Priloga 1, javljanje,
 * moj odsek, raspored termina i — za koordinatora — termini i beleženje dolaska.
 *
 * 🔴 Volontiranje samo po sebi ne donosi POEN (čl. 31): ekran ne prikazuje ni broji
 * POEN, sate ni kvotu. Nazivi sektora i odseka su iz `messages` (`timKola.sektor`,
 * `timKola.odsek`), isti kao u Prilogu 1 akta.
 */
/**
 * Spisak „Sektori i odseci" (sektori na rasklapanje) je za sada sklonjen sa strane
 * (odluka vlasnika 21.12.2026). Podaci i prijava u odsek ostaju u kodu; spisak se vraća
 * ovim jednim prekidačem.
 */
const PRIKAZI_SEKTORE = false as boolean;

/** Zona je zaključana da server i pregledač ispišu isto vreme. */
const U_SRBIJI = { timeZone: "Europe/Belgrade" };

export default function TimKolaKlijent({ vrsta, pocetni, pocetniRaspored }: {
  vrsta: "ucesnik" | "kandidat";
  /** Stiže sa stranom; pregledač ga osvežava u pozadini. `null`: traži ga pregledač. */
  pocetni: Podaci | null;
  pocetniRaspored: RasporedOdseka | null;
}) {
  const t = useTranslations("timKola");
  const locale = useLocale();
  const [podaci, setPodaci] = useState<Podaci | null>(pocetni);
  const [greska, setGreska] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [otvorenJavi, setOtvorenJavi] = useState<string | null>(null);
  const [poverljivost, setPoverljivost] = useState(false);
  const [radi, setRadi] = useState(false);
  const { dijalog, potvrdi } = useDijalog();

  const ucitaj = useCallback(async () => {
    try {
      const r = await fetch("/api/tim-kola", { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error);
      setPodaci(d);
    } catch (e) {
      setGreska(e instanceof Error && e.message ? e.message : t("greska"));
    }
  }, [t]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const javiSe = async (o: OdsekPrikaz) => {
    setGreska(null);
    setPoruka(null);
    if (o.poverljivost && !poverljivost) {
      setGreska(t("poverljivost_fali"));
      return;
    }
    setRadi(true);
    const r = await fetch("/api/tim-kola/javi-se", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ odsek: o.kod, poverljivost: o.poverljivost ? poverljivost : undefined }),
    });
    const d = await r.json().catch(() => ({}));
    setRadi(false);
    if (!r.ok) {
      setGreska(d.error ?? t("greska"));
      return;
    }
    setOtvorenJavi(null);
    setPoverljivost(false);
    setPoruka(t("javljeno"));
    await ucitaj();
  };

  const prestani = async () => {
    if (!(await potvrdi({ poruka: t("prestani_potvrda"), dugme: t("prestani"), opasno: true }))) return;
    setGreska(null);
    const r = await fetch("/api/tim-kola/prestani", { method: "POST" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setGreska(d.error ?? t("greska"));
    else setPoruka(t("prestao"));
    await ucitaj();
  };

  // Dok nijedan odsek nije otvoren, ekran to kaže jednom, na vrhu. Dok je spisak
  // sektora sklonjen, uvod uvek kaže da prijave počinju uskoro.
  const nijedanOtvoren = !PRIKAZI_SEKTORE || (!!podaci && podaci.sektori.every((s) => s.odseci.every((o) => !o.otvoren)));

  return (
    <Stranica>
      {dijalog}
      <NaslovStranice naslov={t("naslov")} opis={nijedanOtvoren ? t("uvod_uskoro") : t("uvod")} />

      {vrsta === "kandidat" && <Obavestenje vrsta="info">{t("kandidat")}</Obavestenje>}
      {PRIKAZI_SEKTORE && vrsta === "ucesnik" && nijedanOtvoren && <Obavestenje vrsta="info">{t("prijave_uskoro")}</Obavestenje>}
      {poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}

      {podaci === null && !greska && <Ucitavanje />}

      {podaci?.moj && (
        <section className="space-y-3">
          <NaslovSekcije>{t("moj_naslov")}</NaslovSekcije>
          <Kartica as="article" className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-kolo-text">{t(`odsek.${podaci.moj.odsek}.naziv`)}</span>
              <Pecat ton={podaci.moj.status === "AKTIVAN" ? "zeleni" : "sivi"}>{t(`moj_status_${podaci.moj.status}`)}</Pecat>
              {podaci.moj.koordinator && <Pecat ton="zlatni">{t("moj_koordinator")}</Pecat>}
            </div>
            {podaci.moj.ugovorZakljucenAt && (
              <p className="text-sm text-kolo-muted">{t("moj_ugovor", { datum: fmtDatum(podaci.moj.ugovorZakljucenAt, locale, U_SRBIJI) })}</p>
            )}
            {!podaci.moj.smeStatusom && <p className="text-sm text-kolo-text">{t("moj_status_ne_dozvoljava")}</p>}
            {podaci.moj.trajno ? (
              <p className="text-sm text-kolo-text">{t("trajno")}</p>
            ) : (
              podaci.moj.zabranaDo &&
              new Date(podaci.moj.zabranaDo).getTime() > Date.now() && (
                <p className="text-sm text-kolo-text">{t("zabrana", { datum: fmtDatum(podaci.moj.zabranaDo, locale, U_SRBIJI) })}</p>
              )
            )}
            {podaci.moj.posledice.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-kolo-text">{t("posledice_naslov")}</p>
                <ul className="space-y-1 text-sm text-kolo-muted">
                  {podaci.moj.posledice.map((p, i) => (
                    <li key={i}>
                      {fmtDatum(p.kada, locale, U_SRBIJI)} — {t(`posledica_${p.posledica}`)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Dugme varijanta="sekundarno" velicina="sm" onClick={prestani}>
              {t("prestani")}
            </Dugme>
          </Kartica>
          {podaci.moj.status === "AKTIVAN" && podaci.moj.smeStatusom && (
            <Raspored odsek={podaci.moj.odsek} pocetni={pocetniRaspored} onGreska={setGreska} />
          )}
        </section>
      )}

      {PRIKAZI_SEKTORE && podaci && (
        <section className="space-y-3">
          <NaslovSekcije>{t("sektori_naslov")}</NaslovSekcije>
          {/* Sektori su sklopljeni (odluka vlasnika 05.12.2026): ekran ne ponavlja isti
              pečat „Uskoro" uz svaki odsek, nego jednom kaže da prijave tek počinju. */}
          {podaci.sektori.map((s) => (
            <Kartica as="div" key={s.kod} padding="nema">
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-base font-semibold text-kolo-text">{t(`sektor.${s.kod}`)}</span>
                  <span className="flex items-center gap-3 text-sm text-kolo-muted">
                    {t("odseka_n", { n: s.odseci.length })}
                    <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
              <ul className="divide-y divide-kolo-border border-t border-kolo-border">
                {s.odseci.map((o) => {
                  const naziv = t(`odsek.${o.kod}.naziv`);
                  const mozeJaviti = o.otvoren && o.smem && !podaci.moj && vrsta === "ucesnik";
                  return (
                    <li key={o.kod} className="space-y-2 px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold text-kolo-text">{naziv}</span>
                        <span className={`rounded-kontrola border px-2 py-0.5 text-xs ${o.otvoren ? "border-kolo-green-700 text-kolo-green-700" : "border-kolo-border text-kolo-muted"}`}>
                          {o.otvoren ? t("otvoren") : t("uskoro")}
                        </span>
                      </div>
                      <p className="text-sm text-kolo-text">
                        <span className="font-semibold">{t("poslovi")}: </span>
                        {t(`odsek.${o.kod}.poslovi`)}
                      </p>
                      <p className="text-sm text-kolo-muted">
                        <span className="font-semibold">{t("znanje")}: </span>
                        {t(`odsek.${o.kod}.znanje`)}
                      </p>
                      <p className="text-sm text-kolo-muted">
                        <span className="font-semibold">{t("ko_oznaka")}: </span>
                        {t(`ko_${o.ko}`)}
                      </p>
                      {o.otvoren && <p className="text-sm text-kolo-muted">{t("broj_volontera", { broj: o.brojAktivnih })}</p>}
                      {mozeJaviti && otvorenJavi !== o.kod && (
                        <Dugme velicina="sm" onClick={() => { setOtvorenJavi(o.kod); setPoverljivost(false); setGreska(null); }}>
                          {t("javi_se")}
                        </Dugme>
                      )}
                      {mozeJaviti && otvorenJavi === o.kod && (
                        <div className="space-y-3 border-t border-kolo-border pt-3">
                          <p className="text-sm font-semibold text-kolo-text">{t("javi_se_naslov", { odsek: naziv })}</p>
                          <p className="text-sm text-kolo-text">{t("javi_se_opis")}</p>
                          {o.poverljivost && (
                            <label className="flex items-start gap-2 text-sm text-kolo-text">
                              <input
                                type="checkbox"
                                className="mt-1 h-4 w-4"
                                checked={poverljivost}
                                onChange={(e) => setPoverljivost(e.target.checked)}
                              />
                              <span>{t("poverljivost")}</span>
                            </label>
                          )}
                          <div className="flex flex-wrap gap-2">
                            <Dugme velicina="sm" disabled={radi} onClick={() => javiSe(o)}>
                              {t("posalji")}
                            </Dugme>
                            <Dugme varijanta="tiho" velicina="sm" onClick={() => setOtvorenJavi(null)}>
                              {t("odustani")}
                            </Dugme>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              </details>
            </Kartica>
          ))}
        </section>
      )}
    </Stranica>
  );
}

type Prijavljeni = { pseudonim: string; userId?: string; status?: "PRIJAVLJEN" | "DOSAO" | "NIJE_DOSAO" };
type Termin = {
  id: string;
  pocetak: string;
  kraj: string;
  opis: string;
  mesta: number;
  zauzeto: number;
  otkazan: boolean;
  pocetakProsao: boolean;
  mojaPrijava: "PRIJAVLJEN" | "DOSAO" | "NIJE_DOSAO" | null;
  smePovuci: boolean;
  prijavljeni: Prijavljeni[];
};

export type RasporedOdseka = { koordinator: boolean; termini: Termin[] };

/** Raspored termina odseka: prijava i povlačenje; koordinator pravi termine i beleži dolazak. */
function Raspored({ odsek, pocetni, onGreska }: { odsek: string; pocetni: RasporedOdseka | null; onGreska: (g: string | null) => void }) {
  const t = useTranslations("timKola");
  const locale = useLocale();
  const [podaci, setPodaci] = useState<RasporedOdseka | null>(pocetni);
  const [nov, setNov] = useState({ pocetak: "", kraj: "", opis: "", mesta: "5" });
  const [radi, setRadi] = useState(false);
  const [napravljen, setNapravljen] = useState(false);
  const { dijalog, potvrdi } = useDijalog();

  const ucitaj = useCallback(async () => {
    const r = await fetch(`/api/tim-kola/termini?odsek=${encodeURIComponent(odsek)}`, { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      onGreska(d.error ?? t("greska"));
      setPodaci((pre) => pre ?? { koordinator: false, termini: [] });
      return;
    }
    setPodaci(d);
  }, [odsek, onGreska, t]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const posalji = async (url: string, method: string, body?: unknown) => {
    onGreska(null);
    setRadi(true);
    const r = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    setRadi(false);
    if (!r.ok) onGreska(d.error ?? t("greska"));
    await ucitaj();
    return r.ok;
  };

  const napravi = async (e: React.FormEvent) => {
    e.preventDefault();
    setNapravljen(false);
    const pocetak = nov.pocetak ? new Date(nov.pocetak).toISOString() : "";
    const kraj = nov.kraj ? new Date(nov.kraj).toISOString() : "";
    const ok = await posalji("/api/tim-kola/termini", "POST", { odsek, pocetak, kraj, opis: nov.opis, mesta: Number(nov.mesta) });
    if (ok) {
      setNov({ pocetak: "", kraj: "", opis: "", mesta: "5" });
      setNapravljen(true);
    }
  };

  const nijeDosao = async (termin: Termin, p: Prijavljeni) => {
    if (!(await potvrdi({ poruka: t("nije_dosao_potvrda", { pseudonim: p.pseudonim }), dugme: t("nije_dosao") }))) return;
    await posalji(`/api/tim-kola/termini/${termin.id}/dolazak`, "POST", { userId: p.userId, dosao: false });
  };

  const otkazi = async (termin: Termin) => {
    if (!(await potvrdi({ poruka: t("otkazi_potvrda"), dugme: t("otkazi"), opasno: true }))) return;
    await posalji(`/api/tim-kola/termini/${termin.id}`, "DELETE");
  };

  if (podaci === null) return <Ucitavanje />;

  return (
    <div className="space-y-3">
      {dijalog}
      <NaslovSekcije nivo={3} opis={t("povuci_rok")}>{t("raspored_naslov")}</NaslovSekcije>
      {podaci.termini.length === 0 ? (
        <p className="text-sm text-kolo-muted">{t("raspored_prazno")}</p>
      ) : (
        <ul className="space-y-3">
          {podaci.termini.map((tr) => (
            <Kartica as="li" key={tr.id} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-kolo-text">
                  {fmtDatumVreme(tr.pocetak, locale, { dateStyle: "medium", timeStyle: "short", ...U_SRBIJI })} –{" "}
                  {fmtDatumVreme(tr.kraj, locale, { timeStyle: "short", ...U_SRBIJI })}
                </span>
                {tr.otkazan && <Pecat ton="sivi">{t("termin_otkazan")}</Pecat>}
                {tr.mojaPrijava && !tr.otkazan && <Pecat ton="zeleni">{tr.mojaPrijava === "PRIJAVLJEN" ? t("prijavljen") : t(`status_${tr.mojaPrijava}`)}</Pecat>}
              </div>
              <p className="whitespace-pre-wrap text-sm text-kolo-text">{tr.opis}</p>
              <p className="text-sm text-kolo-muted">{t("termin_mesta", { zauzeto: tr.zauzeto, mesta: tr.mesta })}</p>

              {!tr.otkazan && !tr.pocetakProsao && (
                <div className="flex flex-wrap gap-2">
                  {tr.mojaPrijava === null && (
                    <Dugme velicina="sm" disabled={radi} onClick={() => posalji(`/api/tim-kola/termini/${tr.id}/prijava`, "POST")}>
                      {t("prijavi_se")}
                    </Dugme>
                  )}
                  {tr.mojaPrijava === "PRIJAVLJEN" &&
                    (tr.smePovuci ? (
                      <Dugme varijanta="sekundarno" velicina="sm" disabled={radi} onClick={() => posalji(`/api/tim-kola/termini/${tr.id}/prijava`, "DELETE")}>
                        {t("povuci")}
                      </Dugme>
                    ) : (
                      <span className="text-sm text-kolo-muted">{t("povuci_kasno")}</span>
                    ))}
                  {podaci.koordinator && (
                    <Dugme varijanta="tiho" velicina="sm" disabled={radi} onClick={() => otkazi(tr)}>
                      {t("otkazi")}
                    </Dugme>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <p className="text-sm font-semibold text-kolo-text">{t("prijavljeni")}</p>
                {tr.prijavljeni.length === 0 ? (
                  <p className="text-sm text-kolo-muted">{t("nema_prijavljenih")}</p>
                ) : (
                  <ul className="space-y-1">
                    {tr.prijavljeni.map((p, i) => (
                      <li key={p.userId ?? i} className="flex flex-wrap items-center gap-2 text-sm text-kolo-text">
                        <span>{p.pseudonim}</span>
                        {p.status && p.status !== "PRIJAVLJEN" && <span className="text-kolo-muted">— {t(`status_${p.status}`)}</span>}
                        {podaci.koordinator && tr.pocetakProsao && !tr.otkazan && p.status === "PRIJAVLJEN" && p.userId && (
                          <>
                            <Dugme
                              varijanta="sekundarno"
                              velicina="sm"
                              disabled={radi}
                              onClick={() => posalji(`/api/tim-kola/termini/${tr.id}/dolazak`, "POST", { userId: p.userId, dosao: true })}
                            >
                              {t("dosao")}
                            </Dugme>
                            <Dugme varijanta="tiho" velicina="sm" disabled={radi} onClick={() => nijeDosao(tr, p)}>
                              {t("nije_dosao")}
                            </Dugme>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Kartica>
          ))}
        </ul>
      )}

      {podaci.koordinator && (
        <Kartica as="section" className="space-y-3">
          <NaslovSekcije nivo={3}>{t("nov_termin_naslov")}</NaslovSekcije>
          <form onSubmit={napravi} className="space-y-3">
            <Polje oznaka={t("nov_pocetak")}>
              <input
                id="tim-pocetak"
                type="datetime-local"
                value={nov.pocetak}
                onChange={(e) => setNov((s) => ({ ...s, pocetak: e.target.value }))}
                className={KLASE_UNOSA}
              />
            </Polje>
            <Polje oznaka={t("nov_kraj")}>
              <input
                id="tim-kraj"
                type="datetime-local"
                value={nov.kraj}
                onChange={(e) => setNov((s) => ({ ...s, kraj: e.target.value }))}
                className={KLASE_UNOSA}
              />
            </Polje>
            <Polje oznaka={t("nov_opis")}>
              <textarea
                id="tim-opis"
                rows={3}
                maxLength={OPIS_MAX}
                value={nov.opis}
                onChange={(e) => setNov((s) => ({ ...s, opis: e.target.value }))}
                className={KLASE_UNOSA}
              />
            </Polje>
            <Polje oznaka={t("nov_mesta")}>
              <input
                id="tim-mesta"
                type="number"
                min={1}
                max={MESTA_MAX}
                value={nov.mesta}
                onChange={(e) => setNov((s) => ({ ...s, mesta: e.target.value }))}
                className={KLASE_UNOSA}
              />
            </Polje>
            <Dugme type="submit" velicina="sm" disabled={radi}>
              {t("nov_dugme")}
            </Dugme>
            {napravljen && <p className="text-sm text-kolo-green-700">{t("napravljen")}</p>}
          </form>
        </Kartica>
      )}
    </div>
  );
}
