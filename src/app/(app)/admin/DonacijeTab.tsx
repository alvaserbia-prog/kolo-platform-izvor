"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import Segmenti from "@/components/ui/Segmenti";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import type { DonacijaItem } from "./admin-tipovi";
import EmisijaTab from "./EmisijaTab";

export default function DonacijeTab({ donacije, onDone, pocetniNacin = "izvod" }: { donacije: DonacijaItem[]; onDone: () => void; pocetniNacin?: "izvod" | "pseudonim" }) {
  // Dve forme za istu radnju (POST /api/admin/donacija) bile su u dva taba
  // (Donacije, Emisija); sada su jedna, sa izborom načina. `?tab=emisija` i dalje
  // radi i otvara drugi način.
  const [nacin, setNacin] = useState<"izvod" | "pseudonim">(pocetniNacin);
  const locale = useLocale();
  const t = useTranslations("admin");
  const [loading, setLoading] = useState<string | null>(null);
  const [poruke, setPoruke] = useState<Record<string, { text: string; ok: boolean }>>({});
  const [duplikati, setDuplikati] = useState<Record<string, boolean>>({});
  const [izvodDuplikat, setIzvodDuplikat] = useState(false);
  // Iznos za potvrdu — prefill iz najave, admin koriguje prema stvarnom prilivu
  // iz izvoda (IPS/uplatnica mogu stići sa drugačijim iznosom od najavljenog).
  const [iznosi, setIznosi] = useState<Record<string, string>>({});

  // Evidentiranje uplate iz izvoda (bez najave) — po pozivu na broj (model 97).
  const [izvodPnb, setIzvodPnb] = useState("");
  const [izvodIznos, setIzvodIznos] = useState("");
  const [izvodUplatilac, setIzvodUplatilac] = useState("");
  // Uplatilac i oznaka stranog priliva po redu (potvrda najavljene donacije).
  const [uplatioci, setUplatioci] = useState<Record<string, string>>({});
  const [izvodLoading, setIzvodLoading] = useState(false);
  const [izvodPoruka, setIzvodPoruka] = useState<{ text: string; ok: boolean } | null>(null);
  // Obrazloženje uz radnju nad najavom, po redu.
  const [obrazlozenja, setObrazlozenja] = useState<Record<string, string>>({});

  // Radnje Fondacije nad najavom, sve uz obavezno obrazloženje i obaveštenje donatoru; nijedna
  // ništa ne upisuje ni ne poništava (set 5.3.0; odluka vlasnika 07.12.2026):
  // „Odbij potvrdu” (odmah, najava se vraća na čekanje uplate) i „Otkaži najavu” (najava bez
  // potvrde). „Nije primljeno” je ukinuto 19.12.2026 (odluka vlasnika): najava čeka novac.
  async function radnjaNadNajavom(d: DonacijaItem, putanja: "odbij-potvrdu" | "otkazi", uspeh: string) {
    const obrazlozenje = (obrazlozenja[d.id] ?? "").trim();
    if (obrazlozenje.length < 5) {
      setPoruke((p) => ({ ...p, [d.id]: { text: t("donacije_nije_primljena_obrazlozenje_obavezno"), ok: false } }));
      return;
    }
    setLoading(d.id);
    const res = await fetch(`/api/admin/donacija/${d.id}/${putanja}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ obrazlozenje }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(null);
    setPoruke((p) => ({ ...p, [d.id]: { text: res.ok ? uspeh : (data.error ?? t("greska_generalna")), ok: res.ok } }));
    if (res.ok) setTimeout(onDone, 1200);
  }

  async function potvrdi(d: DonacijaItem, potvrdiDuplikat = false) {
    const iznos = Math.round(Number(iznosi[d.id] ?? d.amountRSD));
    if (!Number.isFinite(iznos) || iznos <= 0) {
      setPoruke((p) => ({ ...p, [d.id]: { text: t("emisija_iznos_nevalidan"), ok: false } }));
      return;
    }
    const up = (uplatioci[d.id] ?? "").trim();
    if (up.length < 2) {
      setPoruke((p) => ({ ...p, [d.id]: { text: t("donacije_uplatilac_obavezan"), ok: false } }));
      return;
    }
    setLoading(d.id);
    const res = await fetch("/api/admin/donacija", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        donationId: d.id,
        amountRSD: iznos,
        uplatilac: up,
        potvrdiDuplikat,
      }),
    });
    const data = await res.json();
    setLoading(null);
    // Poklapanje uplatioca sa drugim nalogom (mera C-1) ne blokira samo od sebe —
    // traži izričitu ljudsku odluku, pa se nudi dugme za ponovnu potvrdu.
    setDuplikati((p) => ({ ...p, [d.id]: res.status === 409 && data.duplikat === true }));
    setPoruke((p) => ({ ...p, [d.id]: { text: res.ok ? t("donacije_potvrdjena_msg", { poen: data.poenEmitted?.toLocaleString(intlTag(locale)) }) : (data.error ?? t("greska_generalna")), ok: res.ok } }));
    if (res.ok) setTimeout(onDone, 1200);
  }

  async function evidentirajIzIzvoda(e: { preventDefault: () => void }, potvrdiDuplikat = false) {
    e.preventDefault();
    setIzvodPoruka(null);
    const iznos = Math.round(Number(izvodIznos));
    if (!izvodPnb.trim() || !Number.isFinite(iznos) || iznos <= 0) {
      setIzvodPoruka({ text: t("emisija_iznos_nevalidan"), ok: false });
      return;
    }
    if (izvodUplatilac.trim().length < 2) {
      setIzvodPoruka({ text: t("donacije_uplatilac_obavezan"), ok: false });
      return;
    }
    setIzvodLoading(true);
    const res = await fetch("/api/admin/donacija", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pozivNaBroj: izvodPnb.trim(),
        amountRSD: iznos,
        uplatilac: izvodUplatilac.trim(),
        potvrdiDuplikat,
      }),
    });
    const data = await res.json();
    setIzvodLoading(false);
    setIzvodDuplikat(res.status === 409 && data.duplikat === true);
    setIzvodPoruka({
      text: res.ok
        ? t("donacije_potvrdjena_msg", { poen: data.poenEmitted?.toLocaleString(intlTag(locale)) })
        : (data.error ?? t("greska_generalna")),
      ok: res.ok,
    });
    if (res.ok) {
      setIzvodPnb(""); setIzvodIznos("");
      setIzvodUplatilac("");
      setTimeout(onDone, 1200);
    }
  }

  const nacinLabel = (nacin: string) =>
    // Kartica se ne prima (donacije čl. 4 st. 1); u bazi nema donacije sa tim načinom (provera 20.12.2026).
    nacin === "IPS" ? t("donacije_nacin_ips")
    : t("donacije_nacin_rucno");

  const saPotvrdom = donacije.filter((d) => d.potvrdaPoslata || d.status === "NAPLACENO");
  const bezPotvrde = donacije.filter((d) => !d.potvrdaPoslata && d.status !== "NAPLACENO");
  const datum = (iso: string) =>
    new Date(iso).toLocaleString(intlTag(locale), { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  const kartica = (d: DonacijaItem) => {
        const poruka = poruke[d.id];
        return (
          <div key={d.id} className={`${klaseKartice()} space-y-3`}>
            <div className="flex justify-between items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-kolo-text text-sm">{d.pseudonim}</p>
                <p className="text-xs text-kolo-muted mt-0.5">
                  {nacinLabel(d.nacinUplate)}
                  {d.referenceNumber ? ` · ${d.referenceNumber}` : ""}
                  {" · "}{new Date(d.createdAt).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "short", year: "numeric" })}
                </p>
                {d.status === "NAPLACENO" && (
                  <p className="text-xs font-semibold text-kolo-gold-700 mt-1">{t("donacije_status_naplaceno")}</p>
                )}
                {/* Set 5.0.9: donator je poslao potvrdu o uplati — vidi je samo administratorski tim. */}
                {d.potvrdaPoslata && (
                  <>
                    {d.potvrdaPoslataAt && (
                      <p className="text-xs text-kolo-muted mt-1">{t("donacije_potvrda_poslata", { vreme: datum(d.potvrdaPoslataAt) })}</p>
                    )}
                    <a href={`/api/admin/donacija/${d.id}/potvrda`} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-9 items-center text-xs font-semibold text-kolo-green-700 underline">
                      {t("donacije_pogledaj_potvrdu")}
                    </a>
                  </>
                )}
                <p className="text-xs text-kolo-muted mt-1">{t("donacije_kumulativ", { val: d.cumulativeRSD.toLocaleString(intlTag(locale)) })}</p>
              </div>
              <div className="shrink-0 text-right">
                <div className="relative w-32">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={iznosi[d.id] ?? String(d.amountRSD)}
                    onChange={(e) => setIznosi((p) => ({ ...p, [d.id]: e.target.value }))}
                    title={t("donacije_iznos_korekcija")}
                    aria-label={t("donacije_iznos_korekcija")}
                    className={KLASE_UNOSA + " pl-2 pr-10 font-bold text-right"}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-kolo-muted">RSD</span>
                </div>
                <button onClick={() => potvrdi(d)} disabled={loading === d.id}
                  className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" }) + " mt-2"}>
                  {loading === d.id ? t("donacije_potvrdjujem") : t("donacije_potvrdi")}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={uplatioci[d.id] ?? ""}
                onChange={(e) => setUplatioci((p) => ({ ...p, [d.id]: e.target.value }))}
                placeholder={t("donacije_uplatilac_placeholder")} aria-label={t("donacije_uplatilac_placeholder")}
                className={KLASE_UNOSA}
              />
              <p className="text-xs text-kolo-muted">
                {t("donacije_uplatilac_pomoc")}
                {" "}
                <span className="font-semibold text-kolo-text">
                  {t("donacije_donator_nalog", { ime: d.donatorIme ?? "—" })}
                </span>
              </p>
            </div>
            {/* Radnje bez upisa (set 5.3.0; odluka vlasnika 07.12.2026): najava bez potvrde se
                otkazuje, a potvrda se odbija odmah. Obrazloženje je obavezno za svaku. */}
            {d.status === "PENDING" && (
              <div className="space-y-2 border-t border-kolo-border pt-3">
                <input
                  type="text"
                  value={obrazlozenja[d.id] ?? ""}
                  onChange={(e) => setObrazlozenja((p) => ({ ...p, [d.id]: e.target.value }))}
                  placeholder={t("donacije_razlog_placeholder")} aria-label={t("donacije_razlog_placeholder")}
                  className={KLASE_UNOSA}
                />
                <div className="flex flex-wrap gap-2">
                  {!d.potvrdaPoslata && (
                    <button onClick={() => radnjaNadNajavom(d, "otkazi", t("donacije_najava_otkazana"))} disabled={loading === d.id}
                      className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}>
                      {t("donacije_otkazi_najavu")}
                    </button>
                  )}
                  {d.potvrdaPoslata && (
                    <button onClick={() => radnjaNadNajavom(d, "odbij-potvrdu", t("donacije_potvrda_odbijena"))} disabled={loading === d.id}
                      className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}>
                      {t("donacije_odbij_potvrdu")}
                    </button>
                  )}
                </div>
              </div>
            )}
            {poruka && <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.text}</Obavestenje>}
            {duplikati[d.id] && (
              <button onClick={() => potvrdi(d, true)} disabled={loading === d.id}
                className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>
                {t("donacije_duplikat_ipak")}
              </button>
            )}
          </div>
        );
  };

  return (
    <div className="space-y-3">
      <Segmenti
        oznaka={t("donacije_nacin")}
        vrednost={nacin}
        onPromena={setNacin}
        opcije={[
          { vrednost: "izvod", oznaka: t("donacije_nacin_izvod") },
          { vrednost: "pseudonim", oznaka: t("donacije_nacin_pseudonim") },
        ]}
      />
      {nacin === "pseudonim" ? (
        <EmisijaTab onSuccess={onDone} />
      ) : (
      /* Uplata iz izvoda — poziv na broj vodi do najavljene donacije (javna/anonimna je izbor iz najave) */
      <div className={klaseKartice()}>
        <div className="mb-1"><NaslovSekcije nivo={3}>{t("donacije_izvod_naslov")}</NaslovSekcije></div>
        <p className="text-xs text-kolo-muted mb-3">{t("donacije_izvod_opis")}</p>
        <form onSubmit={evidentirajIzIzvoda} noValidate className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={izvodPnb}
              onChange={(e) => setIzvodPnb(e.target.value)}
              placeholder={t("donacije_izvod_pnb_placeholder")} aria-label={t("donacije_izvod_pnb_placeholder")}
              className="flex-1 px-3 py-2.5 rounded-kontrola border border-kolo-border text-sm font-mono transition-colors bg-kolo-surface outline-none focus:border-kolo-green-700 min-h-10"
            />
            <div className="relative sm:w-40">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={izvodIznos}
                onChange={(e) => setIzvodIznos(e.target.value)}
                placeholder={t("donacije_izvod_iznos_placeholder")} aria-label={t("donacije_izvod_iznos_placeholder")}
                className={KLASE_UNOSA + " pl-3 pr-12"}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-kolo-muted">RSD</span>
            </div>
            <button type="submit" disabled={izvodLoading}
              className={klaseDugmeta()}>
              {izvodLoading ? t("donacije_potvrdjujem") : t("donacije_izvod_evidentiraj")}
            </button>
          </div>
          <div>
            <input
              type="text"
              value={izvodUplatilac}
              onChange={(e) => setIzvodUplatilac(e.target.value)}
              placeholder={t("donacije_uplatilac_placeholder")} aria-label={t("donacije_uplatilac_placeholder")}
              className={KLASE_UNOSA}
            />
            <p className="text-xs text-kolo-muted mt-1">{t("donacije_uplatilac_pomoc")}</p>
          </div>
          {izvodPoruka && <Obavestenje vrsta={izvodPoruka.ok ? "uspeh" : "greska"}>{izvodPoruka.text}</Obavestenje>}
          {izvodDuplikat && (
            <button type="button" onClick={(e) => evidentirajIzIzvoda(e, true)} disabled={izvodLoading}
              className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>
              {t("donacije_duplikat_ipak")}
            </button>
          )}
        </form>
      </div>
      )}

      {/* Set 5.3.0: najave uz koje je donator poslao potvrdu idu prve i otvorene; najave bez
          potvrde ne ističu, pa su skupljene ispod (donator ih sam otkazuje). */}
      {saPotvrdom.length === 0 ? (
        <div className={klaseKartice({ padding: "nema" })}><PraznoStanje naslov={t("donacije_nema")} /></div>
      ) : saPotvrdom.map(kartica)}
      {bezPotvrde.length > 0 && (
        <details className={klaseKartice()}>
          <summary className="cursor-pointer text-sm font-semibold text-kolo-text">
            {t("donacije_bez_potvrde_naslov", { n: bezPotvrde.length })}
          </summary>
          <p className="text-xs text-kolo-muted mt-2">{t("donacije_bez_potvrde_opis")}</p>
          <div className="space-y-3 mt-3">{bezPotvrde.map(kartica)}</div>
        </details>
      )}
    </div>
  );
}
