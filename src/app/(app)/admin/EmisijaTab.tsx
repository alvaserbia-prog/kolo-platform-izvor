"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import Pseudonim from "@/components/Pseudonim";
import OznakaStatusa from "@/components/OznakaStatusa";
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";

export default function EmisijaTab({ onSuccess }: { onSuccess: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [pseudonim, setPseudonim] = useState("");
  const [amountRSD, setAmountRSD] = useState("");
  // Uplatilac iz izvoda (Pravilnik o pokroviteljstvu i donacijama, čl. 6).
  const [uplatilac, setUplatilac] = useState("");
  const [loading, setLoading] = useState(false);
  const [rezultat, setRezultat] = useState<{ poenEmitted: number; noviKumulativ: number } | null>(null);
  const [error, setError] = useState("");

  // Autocomplete članova (potencijalni donatori)
  const [predlozi, setPredlozi] = useState<{ id: string; pseudonim: string; status: StatusUcesnika; location?: string | null }[]>([]);
  const [showPredlozi, setShowPredlozi] = useState(false);
  const [aktivniIndex, setAktivniIndex] = useState(-1);
  const [pretragaLoading, setPretragaLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setShowPredlozi(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const traziClanove = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.trim().length < 2) { setPredlozi([]); setShowPredlozi(false); return; }
    debounceRef.current = setTimeout(async () => {
      setPretragaLoading(true);
      try {
        const res = await fetch(`/api/korisnici/pretraga?q=${encodeURIComponent(q.trim())}`);
        const data = await res.json();
        setPredlozi(Array.isArray(data) ? data : []);
        setShowPredlozi(true);
        setAktivniIndex(-1);
      } finally {
        setPretragaLoading(false);
      }
    }, 250);
  }, []);

  function handlePseudonimInput(val: string) {
    setPseudonim(val);
    traziClanove(val);
  }

  function odaberiClana(k: { pseudonim: string }) {
    setPseudonim(k.pseudonim);
    setShowPredlozi(false);
    setPredlozi([]);
    setAktivniIndex(-1);
  }

  function handlePseudonimKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showPredlozi || predlozi.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const novi = Math.min(aktivniIndex + 1, predlozi.length - 1);
      setAktivniIndex(novi);
      listaRef.current?.children[novi]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const novi = Math.max(aktivniIndex - 1, 0);
      setAktivniIndex(novi);
      listaRef.current?.children[novi]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      if (aktivniIndex >= 0 && aktivniIndex < predlozi.length) {
        e.preventDefault();
        odaberiClana(predlozi[aktivniIndex]);
      }
    } else if (e.key === "Escape") {
      setShowPredlozi(false);
      setAktivniIndex(-1);
    }
  }

  async function handleDonacija(e: { preventDefault: () => void }) {
    e.preventDefault();
    setError(""); setRezultat(null);

    if (!pseudonim.trim()) { setError(t("emisija_pseudonim_obavezan")); return; }
    const iznos = Number(amountRSD);
    if (!amountRSD || isNaN(iznos) || iznos <= 0) { setError(t("emisija_iznos_nevalidan")); return; }
    if (uplatilac.trim().length < 2) { setError(t("donacije_uplatilac_obavezan")); return; }

    setLoading(true);
    const res = await fetch("/api/admin/donacija", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pseudonim: pseudonim.trim(),
        amountRSD: iznos,
        uplatilac: uplatilac.trim(),
      }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) { setError(data.error ?? t("greska_generalna")); return; }
    setRezultat(data);
    setPseudonim(""); setAmountRSD(""); setUplatilac("");
    onSuccess();
  }

  return (
    <div className="space-y-5">
      {/* Forma za donaciju (na vrhu) */}
      <div className={klaseKartice()}>
        <div className="mb-4"><NaslovSekcije nivo={3}>{t("emisija_donacija_naslov")}</NaslovSekcije></div>
        <form onSubmit={handleDonacija} noValidate className="space-y-3">
          <div ref={wrapperRef} className="relative">
            <label htmlFor="adm-emisija-pseudonim-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("emisija_pseudonim_label")}</label>
            <div className="relative">
              <input id="adm-emisija-pseudonim-label"
                type="text"
                value={pseudonim}
                onChange={(e) => handlePseudonimInput(e.target.value)}
                onKeyDown={handlePseudonimKeyDown}
                onFocus={() => { if (predlozi.length > 0) setShowPredlozi(true); }}
                placeholder={t("emisija_pseudonim_placeholder")}
                autoComplete="off"
                className={KLASE_UNOSA}
              />
              {pretragaLoading && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-kolo-green-600 border-t-transparent rounded-full animate-spin" />
              )}
            </div>
            {showPredlozi && predlozi.length > 0 && (
              <ul ref={listaRef} className="absolute z-30 left-0 right-0 mt-1 bg-kolo-surface border border-kolo-border rounded-kontrola shadow-lg overflow-y-auto max-h-56">
                {predlozi.map((k, i) => (
                  <li key={k.id}>
                    <button
                      type="button"
                      onMouseDown={() => odaberiClana(k)}
                      onMouseEnter={() => setAktivniIndex(i)}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${i === aktivniIndex ? "bg-kolo-green-100 text-kolo-green-800" : "hover:bg-kolo-green-50 hover:text-kolo-green-700"}`}
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-kolo-text truncate block"><Pseudonim>{k.pseudonim}</Pseudonim></span>
                        {k.location && <span className="text-xs text-kolo-muted">{k.location}</span>}
                      </div>
                      <OznakaStatusa status={k.status} className="shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {showPredlozi && pseudonim.trim().length >= 2 && predlozi.length === 0 && !pretragaLoading && (
              <div className="absolute z-30 left-0 right-0 mt-1 bg-kolo-surface border border-kolo-border rounded-kontrola shadow-lg px-4 py-3 text-sm text-kolo-muted">
                {t("emisija_nema_clanova")}
              </div>
            )}
          </div>
          <div>
            <label htmlFor="adm-emisija-iznos-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("emisija_iznos_label")}</label>
            <input id="adm-emisija-iznos-label"
              type="number"
              min={1}
              step={0.01}
              value={amountRSD}
              onChange={(e) => setAmountRSD(e.target.value)}
              placeholder="5000"
              className={KLASE_UNOSA + " font-mono"}
            />
          </div>
          {/* Uplatilac iz izvoda (donacije čl. 6) — doprinos ide onome čijim je sredstvima
              uplata izvršena, a poziv na broj je trajan broj člana. */}
          <div>
            <label htmlFor="adm-donacije-uplatilac-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("donacije_uplatilac_label")}</label>
            <input id="adm-donacije-uplatilac-label"
              type="text"
              value={uplatilac}
              onChange={(e) => setUplatilac(e.target.value)}
              placeholder={t("donacije_uplatilac_placeholder")}
              className={KLASE_UNOSA}
            />
            <p className="text-xs text-kolo-muted mt-1">{t("donacije_uplatilac_pomoc")}</p>
          </div>
          {error && <Obavestenje vrsta="greska">{error}</Obavestenje>}
          {rezultat && (
            <Obavestenje vrsta="uspeh" naslov={t("emisija_evidentirana")}>
              {rezultat.poenEmitted > 0 ? (
                <p>{t("emisija_emitovano", { poen: rezultat.poenEmitted.toLocaleString(intlTag(locale)) })}</p>
              ) : (
                <p className="text-kolo-muted">{t("emisija_prag_nedostignut")}</p>
              )}
              <p className="text-xs">{t("emisija_kumulativ", { val: rezultat.noviKumulativ.toLocaleString(intlTag(locale)) })}</p>
            </Obavestenje>
          )}
          <button
            type="submit"
            disabled={loading}
            className={klaseDugmeta({ varijanta: "primarno", velicina: "lg" }) + " w-full"}
          >
            {loading ? t("emisija_evidentiram") : t("emisija_btn")}
          </button>
        </form>
      </div>

      {/* Nivoa donacija i koeficijenta donacije više nema (odluka vlasnika 18.12.2026):
          za svaki dinar jedan POEN, pa se tabela više ne prikazuje. */}
      <p className="text-xs text-kolo-muted">{t("emisija_jedan_za_dinar")}</p>
    </div>
  );
}
