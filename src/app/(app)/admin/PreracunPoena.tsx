"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Obavestenje from "@/components/ui/Obavestenje";
import { useDijalog } from "@/components/ui/Dijalog";
import type { PreracunIshod } from "@/lib/protokol/preracun-poena";

/** Jednokratan preračun starih zapisa: prvo pregled, pa sprovođenje. Uklanja se posle produkcije. */
export default function PreracunPoena({ onDone }: { onDone: () => void }) {
  const t = useTranslations("admin");
  const { dijalog, potvrdi } = useDijalog();
  const [ishod, setIshod] = useState<PreracunIshod | null>(null);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState("");
  const br = (n: number) => n.toLocaleString("sr-RS");

  async function pozovi(razlika?: number) {
    setRadi(true);
    setGreska("");
    try {
      const res = await fetch("/api/admin/preracun-poena", razlika === undefined ? undefined : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razlika }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 409) {
        setIshod(data);
        setGreska(t("preracun_zastareo"));
      } else if (!res.ok || !data) {
        setGreska(data?.error ?? t("preracun_greska"));
      } else {
        setIshod(data);
        if (data.sprovedeno) onDone();
      }
    } catch {
      setGreska(t("preracun_greska"));
    } finally {
      setRadi(false);
    }
  }

  async function sprovedi() {
    if (!ishod) return;
    const da = await potvrdi({
      naslov: t("preracun_potvrda_naslov"),
      poruka: t("preracun_potvrda_tekst", { iznos: br(ishod.razlika), ljudi: br(ishod.ljudi) }),
      dugme: t("preracun_sprovedi"),
    });
    if (da) await pozovi(ishod.razlika);
  }

  const redovi: [string, number][] = ishod
    ? [
        [t("preracun_potvrde"), ishod.potvrde],
        [t("preracun_oglasi"), ishod.prviOglasi],
        [t("preracun_hrana"), ishod.domacaHrana],
        [t("preracun_ponistenja"), ishod.ponistenja],
        [t("preracun_na_cekanju"), ishod.naCekanju],
        [t("preracun_ljudi"), ishod.ljudi],
        [t("preracun_ugaseni"), ishod.ugaseniBezIzmene],
        [t("preracun_razlika"), ishod.razlika],
        [t("preracun_pre"), ishod.opticajPre],
        [t("preracun_posle"), ishod.opticajPosle],
      ]
    : [];
  const imaPosla = !!ishod && !ishod.sprovedeno && ishod.prepreke.length === 0 && (ishod.razlika !== 0 || ishod.naCekanju > 0);

  return (
    <div className={`${klaseKartice()} space-y-3`}>
      {dijalog}
      <NaslovSekcije nivo={3}>{t("preracun_naslov")}</NaslovSekcije>
      <p className="text-sm text-kolo-text">{t("preracun_opis")}</p>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      {ishod?.sprovedeno && <Obavestenje vrsta="uspeh">{t("preracun_gotovo")}</Obavestenje>}
      {ishod && ishod.prepreke.length > 0 && (
        <Obavestenje vrsta="greska">{ishod.prepreke.join(" ")}</Obavestenje>
      )}
      {ishod && (
        <dl className="text-sm text-kolo-text divide-y divide-kolo-border">
          {redovi.map(([naziv, broj]) => (
            <div key={naziv} className="flex justify-between gap-4 py-1.5">
              <dt>{naziv}</dt>
              <dd className="font-semibold tabular-nums">{br(broj)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => pozovi()} disabled={radi} className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" })}>
          {radi ? t("dashboard_provjerava") : t("preracun_pregled")}
        </button>
        {imaPosla && (
          <button onClick={sprovedi} disabled={radi} className={klaseDugmeta({ velicina: "md" })}>
            {t("preracun_sprovedi")}
          </button>
        )}
      </div>
    </div>
  );
}
