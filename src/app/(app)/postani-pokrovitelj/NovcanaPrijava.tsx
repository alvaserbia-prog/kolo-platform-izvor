"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { MINIMUM_PRIJAVE_POKROVITELJSTVA } from "@/lib/donacija-pravila";
import PotpisUgovora from "./PotpisUgovora";
import { klaseKartice } from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme from "@/components/ui/Dugme";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";

/**
 * Prijava novčanog pokroviteljstva (Pravilnik o pokroviteljstvu i donacijama čl. 19) iz
 * odobrenog upisa: samo iznos, pa potpis istim dugmetom kao za vaučere (čl. 20 st. 1).
 */
export default function NovcanaPrijava({ upisId, naziv, onPotpisano }: { upisId: string; naziv: string; onPotpisano: () => void }) {
  const locale = useLocale();
  const t = useTranslations("postaniPokrovitelj");
  const [vrednost, setVrednost] = useState("");
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState("");
  const [nacrt, setNacrt] = useState<{ id: string; ugovorTekst: string } | null>(null);
  const minimum = MINIMUM_PRIJAVE_POKROVITELJSTVA.toLocaleString(intlTag(locale));

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    setGreska("");
    if (radi) return;
    if (!(Number(vrednost) >= MINIMUM_PRIJAVE_POKROVITELJSTVA)) {
      setGreska(t("forma_minimum", { iznos: minimum }));
      return;
    }
    setRadi(true);
    const res = await fetch("/api/pokroviteljstvo/prijava", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upisId, vrednostRsd: Number(vrednost) }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setRadi(false);
    if (res?.ok) setNacrt({ id: d.id, ugovorTekst: d.ugovorTekst });
    else setGreska(d?.error ?? t("forma_greska_slanja"));
  }

  if (nacrt)
    return (
      <section className={klaseKartice()}>
        <PotpisUgovora
          vrsta="prijava" id={nacrt.id} naziv={naziv} ugovorTekst={nacrt.ugovorTekst}
          sazetak={[`${Number(vrednost).toLocaleString(intlTag(locale))} RSD`]}
          onPotpisano={() => onPotpisano()}
        />
      </section>
    );

  return (
    <form onSubmit={posalji} noValidate className={`space-y-3 ${klaseKartice()}`}>
      <NaslovSekcije>{t("doniraj_novac")}</NaslovSekcije>
      <Polje className="max-w-xs" oznaka={t("forma_vrednost_label")} greska={greska || undefined}>
        <input type="number" inputMode="numeric" value={vrednost} onChange={(e) => { setVrednost(e.target.value); setGreska(""); }} className={KLASE_UNOSA} />
      </Polje>
      <Dugme type="submit" disabled={radi}>
        {radi ? t("forma_saljem") : t("dobra_pregledaj")}
      </Dugme>
    </form>
  );
}
