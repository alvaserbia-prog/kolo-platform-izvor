"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { NAZIV_DRZAVE } from "@/lib/drzava-pravila";
import { CIFARA_BROJA_FIRME, DRZAVE_DAVAOCA, type DrzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { MAX_IME_PREZIME } from "@/lib/identitet-pravila";
import LogotipPolje from "../LogotipPolje";
import MestoIAdresa, { PRAZNO_MESTO, saTackom, type MestoUnos } from "../MestoIAdresa";
import FaliUzDugme, { type OdgovorSaGreskama } from "../FaliUzDugme";
import Dugme, { klaseDugmeta } from "@/components/ui/Dugme";
import Kartica, { klaseKartice } from "@/components/ui/Kartica";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import Segmenti from "@/components/ui/Segmenti";

/**
 * Upis firme ili gazdinstva (Pravilnik o pokroviteljstvu i donacijama čl. 16; odluke vlasnika
 * 24.12.2026) — jedna strana: naziv, broj iz registra, mesto i adresa na mapi. Ime i telefon
 * stoje sa profila, logotip je na dnu i nije obavezan. Odnos prema firmi se ne pita, kvačica nema.
 *
 * Šta nije u redu kaže server (`procitajUpis`), sve odjednom, uz svako polje.
 */
export default function UpisForma({
  pocetnaVrsta,
  upisanoIme,
  telefon,
  pocetnaDrzava,
}: {
  pocetnaVrsta: "FIRMA" | "GAZDINSTVO";
  upisanoIme: string | null;
  telefon: string | null;
  /** Država mesta sa naloga; može se promeniti. */
  pocetnaDrzava: DrzavaDavaoca;
}) {
  const t = useTranslations("postaniPokrovitelj");
  const [vrsta, setVrsta] = useState(pocetnaVrsta);
  const gazdinstvo = vrsta === "GAZDINSTVO";
  const [f, setF] = useState({ naziv: "", maticniBroj: "", pib: "", bpg: "", imePrezime: upisanoIme ?? "", kontaktTelefon: telefon ?? "" });
  const [mesto, setMesto] = useState<MestoUnos>(PRAZNO_MESTO);
  const [drzava, setDrzava] = useState<DrzavaDavaoca>(pocetnaDrzava);
  const [menjaDrzavu, setMenjaDrzavu] = useState(false);
  const [menjaKontakt, setMenjaKontakt] = useState(!upisanoIme || !telefon);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const [odgovor, setOdgovor] = useState<OdgovorSaGreskama | null>(null);
  const [poslato, setPoslato] = useState<string | null>(null);
  const greske = odgovor?.polja ?? {};

  /** Greška nestaje čim se njeno polje menja. */
  const skloni = (...polja: string[]) =>
    setOdgovor((o) => {
      if (!o?.polja) return null;
      const ostale = Object.fromEntries(Object.entries(o.polja).filter(([k]) => !polja.includes(k)));
      return Object.keys(ostale).length > 0 ? { polja: ostale } : null;
    });
  const postavi = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    skloni(k);
  };

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    if (radi) return;
    setRadi(true);
    const m = await saTackom(mesto);
    setMesto(m);
    const r = await fetch("/api/pokroviteljstvo/upis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vrsta, drzava, ...f, mapaMesto: m.mesto, mapaAdresa: m.adresa, mapaLat: m.tacka?.lat, mapaLng: m.tacka?.lng, logoUrl }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(false);
    if (!r?.ok) {
      if (d?.polja?.imePrezime || d?.polja?.kontaktTelefon) setMenjaKontakt(true);
      setOdgovor(d ?? {});
      return;
    }
    setPoslato(d.id);
    window.scrollTo({ top: 0 });
  }

  if (poslato)
    return (
      <Kartica className="space-y-4">
        <p role="status" className="text-lg font-semibold text-kolo-text">{t("upis_poslato")}</p>
        <Link href={`/postani-pokrovitelj/${poslato}`} className={klaseDugmeta({ varijanta: "sekundarno" })}>{f.naziv}</Link>
      </Kartica>
    );

  const broj = (k: "maticniBroj" | "pib" | "bpg", oznaka: string, max: number, brojevi = true) => (
    <Polje oznaka={oznaka} greska={greske[k]}>
      <input value={f[k]} onChange={postavi(k)} inputMode={brojevi ? "numeric" : "text"} maxLength={max} className={KLASE_UNOSA} />
    </Polje>
  );
  const veza = "font-medium text-kolo-green-700 underline min-h-9";

  return (
    <form onSubmit={posalji} noValidate className={`space-y-4 ${klaseKartice()}`}>
      <Segmenti
        punaSirina
        oznaka={t("upis_naslov")}
        opcije={[
          { vrednost: "FIRMA" as const, oznaka: t("upis_vrsta_firma") },
          { vrednost: "GAZDINSTVO" as const, oznaka: t("upis_vrsta_gazdinstvo") },
        ]}
        vrednost={vrsta}
        onPromena={(v) => { setVrsta(v); setOdgovor(null); }}
      />

      <Polje oznaka={gazdinstvo ? t("dobra_naziv_gazdinstva_label") : t("forma_naziv_label")} greska={greske.naziv}>
        <input value={f.naziv} onChange={postavi("naziv")} placeholder={gazdinstvo ? t("upis_naziv_gazdinstva_primer") : undefined} className={KLASE_UNOSA} />
      </Polje>

      {menjaDrzavu ? (
        <Polje oznaka={t("upis_drzava_label")} greska={greske.drzava}>
          <select value={drzava} onChange={(e) => { setDrzava(e.target.value as DrzavaDavaoca); setOdgovor(null); }} className={KLASE_UNOSA}>
            {DRZAVE_DAVAOCA.map((d) => <option key={d} value={d}>{NAZIV_DRZAVE[d]}</option>)}
          </select>
        </Polje>
      ) : (
        <p className="text-sm text-kolo-text">
          {t("upis_drzava_label")}: {NAZIV_DRZAVE[drzava]} · <button type="button" onClick={() => setMenjaDrzavu(true)} className={veza}>{t("promeni")}</button>
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {gazdinstvo ? (
          broj("bpg", t(drzava === "RS" ? "dobra_bpg_label" : "dobra_broj_gazdinstva_label"), drzava === "RS" ? 12 : 20, drzava === "RS")
        ) : (
          <>
            {broj("maticniBroj", t(drzava === "RS" ? "forma_mb_label" : `forma_broj_firme_${drzava}`), drzava === "RS" ? 8 : CIFARA_BROJA_FIRME[drzava])}
            {drzava === "RS" && broj("pib", t("forma_pib_label"), 9)}
          </>
        )}
      </div>

      <MestoIAdresa
        vrednost={mesto}
        onChange={(m) => { setMesto(m); if (greske.mapaMesto || greske.mapaAdresa) skloni("mapaMesto", "mapaAdresa"); }}
        oznakaAdrese={t("upis_mapa_adresa_label")}
        greske={{ mesto: greske.mapaMesto, adresa: greske.mapaAdresa }}
      />

      {menjaKontakt ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Polje oznaka={t("dobra_podnosilac_label")} greska={greske.imePrezime}>
            <input value={f.imePrezime} onChange={postavi("imePrezime")} maxLength={MAX_IME_PREZIME} autoComplete="name" className={KLASE_UNOSA} />
          </Polje>
          <Polje oznaka={t("upis_kontakt_telefon_label")} greska={greske.kontaktTelefon}>
            <input type="tel" value={f.kontaktTelefon} onChange={postavi("kontaktTelefon")} autoComplete="tel" className={KLASE_UNOSA} />
          </Polje>
        </div>
      ) : (
        <p className="text-sm text-kolo-text">
          {t("upis_upisuje", { ime: f.imePrezime, telefon: f.kontaktTelefon })} ·{" "}
          <button type="button" onClick={() => setMenjaKontakt(true)} className={veza}>{t("izmeni")}</button>
        </p>
      )}

      <LogotipPolje url={logoUrl} onChange={setLogoUrl} />

      <FaliUzDugme odgovor={odgovor} />
      <Dugme type="submit" velicina="lg" punaSirina disabled={radi}>
        {radi ? t("forma_saljem") : t("upis_posalji")}
      </Dugme>
      <p className="text-xs text-kolo-muted">
        <Link href="/pravilnik/pokroviteljstvo-donacije" className="underline">{t("upis_pravilnik_link")}</Link>
        {" · "}
        <Link href="/privatnost" className="underline">{t("upis_privatnost_link")}</Link>
      </p>
    </form>
  );
}
