"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";

/**
 * Potpis ugovora — jedno dugme, bez koda sa mejla i bez kvačica (donacije čl. 32 st. 1; odluka
 * vlasnika 24.12.2026, br. 8). Iznad dugmeta stoje sažetak, rečenica šta se potpisom potvrđuje i
 * ceo snimljen tekst ugovora. Isto za vaučere i za novčano pokroviteljstvo.
 */
export default function PotpisUgovora({
  vrsta,
  id,
  naziv,
  sazetak,
  ugovorTekst,
  onPotpisano,
  onIzmeni,
}: {
  vrsta: "dobra" | "prijava";
  id: string;
  naziv: string;
  sazetak: string[];
  ugovorTekst: string;
  onPotpisano: (cekaFondaciju: boolean) => void;
  /** Povratak na obrazac; samo dok se nacrt tek pravi. */
  onIzmeni?: () => void;
}) {
  const t = useTranslations("vauceri");
  const tp = useTranslations("postaniPokrovitelj");
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);

  async function potpisi() {
    if (radi) return;
    setRadi(true);
    setGreska(null);
    const r = await fetch(`/api/pokroviteljstvo/${vrsta}/${id}/potpisi`, { method: "POST" }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(false);
    if (r?.ok) onPotpisano(d.cekaFondaciju !== false);
    else setGreska(d?.error ?? t("greska"));
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1 rounded-kontrola bg-kolo-bg p-4 text-sm text-kolo-text">
        {sazetak.map((r, i) => <p key={i} className={i === 0 ? "font-semibold" : ""}>{r}</p>)}
      </div>
      <details className="group">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 text-sm font-medium text-kolo-green-700 underline [&::-webkit-details-marker]:hidden">
          {t("prikazi_ugovor")}
          <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
        </summary>
        <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-kontrola bg-kolo-bg p-4 font-sans text-xs text-kolo-text">{ugovorTekst}</pre>
      </details>
      <p className="text-sm text-kolo-text">{t("potpis_recenica", { naziv })}</p>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      <div className="flex flex-wrap gap-2">
        <Dugme velicina="lg" onClick={potpisi} disabled={radi}>{t("potpisi")}</Dugme>
        {onIzmeni && <Dugme varijanta="sekundarno" velicina="lg" onClick={onIzmeni} disabled={radi}>{tp("izmeni_dugme")}</Dugme>}
      </div>
    </div>
  );
}
