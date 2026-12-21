"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import OznakaStatusa from "@/components/OznakaStatusa";
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";
import { klaseDugmeta } from "@/components/ui/Dugme";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import StatKartica from "@/components/ui/StatKartica";
import type { DashboardData } from "./admin-tipovi";

export default function DashboardTab({ data, onRefresh }: { data: DashboardData; onRefresh: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [zeroSum, setZeroSum] = useState<{ zbir: number; ok: boolean } | null>(null);
  const [loadingZS, setLoadingZS] = useState(false);

  async function provjeriZeroSum() {
    setLoadingZS(true);
    const res = await fetch("/api/admin/zero-sum");
    if (res.ok) setZeroSum(await res.json());
    setLoadingZS(false);
  }

  return (
    <div className="space-y-5">
      {/* Stanje sistema */}
      <NaslovSekcije varijanta="oznaka">{t("dashboard_sistem_naslov")}</NaslovSekcije>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {([
          [t("dashboard_korisnici_ukupno"), data.korisnici.ukupno],
          [t("dashboard_registrovani"), data.korisnici.registrovani],
          [t("dashboard_aktivni"), data.korisnici.aktivni],
          [t("dashboard_brisani"), data.korisnici.brisani],
          [t("dashboard_suspendovani"), data.korisnici.suspendovani],
        ] as [string, number][]).map(([labela, broj]) => (
          <StatKartica key={labela} oznaka={labela} vrednost={broj.toLocaleString(intlTag(locale))} />
        ))}
      </div>
      {/* Učesnici po statusu (set 4.8.2): naziv statusa crta samo `OznakaStatusa`.
          Osnivači su početni čuvari Kola, pa su u kartici čuvara (broj osnivača u
          podnaslovu); u podacima ostaju dva zasebna statusa. */}
      {data.statusi && (
        <>
          <NaslovSekcije varijanta="oznaka">{t("dashboard_status_naslov")}</NaslovSekcije>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {([
              ["KORISNIK", data.statusi.korisnici],
              ["CLAN_BEZ_POTVRDE", data.statusi.bezPotvrde],
              ["CLAN_KOLA", data.statusi.clanoviKola],
            ] as [StatusUcesnika, number][]).map(([s, broj]) => (
              <StatKartica key={s} oznaka={<OznakaStatusa status={s} />} vrednost={broj.toLocaleString(intlTag(locale))} />
            ))}
            <StatKartica
              oznaka={<OznakaStatusa status="CUVAR_KOLA" />}
              vrednost={(data.statusi.cuvari + data.statusi.osnivaci).toLocaleString(intlTag(locale))}
              podnaslov={t("dashboard_status_cuvari_osnivaci", { broj: data.statusi.osnivaci.toLocaleString(intlTag(locale)) })}
            />
          </div>
        </>
      )}

      {/* Finansije */}
      <div className="grid grid-cols-2 gap-3">
        <StatKartica oznaka={t("dashboard_opticaj")} vrednost={data.finansije.opticaj.toLocaleString(intlTag(locale))} />
        <StatKartica oznaka={t("dashboard_ukupno_transakcija")} vrednost={data.ukupnoTransakcija.toLocaleString(intlTag(locale))} />
      </div>

      {/* ZRNO */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatKartica oznaka={t("dashboard_zrno_kod_korisnika")} vrednost={data.zrno.kodKorisnika.toLocaleString(intlTag(locale))} />
        <StatKartica oznaka={t("dashboard_zrno_u_protokolu")} vrednost={data.zrno.uProtokolu.toLocaleString(intlTag(locale))} />
        <div className="col-span-2 md:col-span-1">
          <StatKartica oznaka={t("dashboard_ukupno_zrna")} vrednost={data.zrno.ukupno.toLocaleString(intlTag(locale))} />
        </div>
      </div>

      {/* Zero-sum provjera */}
      <div className={`${klaseKartice({ padding: "nema" })} px-5 py-4 flex items-center justify-between gap-4`}>
        <div>
          <NaslovSekcije nivo={3}>{t("dashboard_zero_sum_naslov")}</NaslovSekcije>
          {zeroSum && (
            <p className={`text-sm mt-0.5 ${zeroSum.ok ? "text-kolo-green-700" : "text-kolo-danger"}`}>
              {t("dashboard_zero_sum_zbir", { zbir: zeroSum.zbir.toLocaleString(intlTag(locale)), status: zeroSum.ok ? "✓ OK" : "✗ GREŠKA" })}
            </p>
          )}
        </div>
        <button onClick={provjeriZeroSum} disabled={loadingZS}
          className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" }) + " shrink-0"}>
          {loadingZS ? t("dashboard_provjerava") : t("dashboard_provjeri")}
        </button>
      </div>

      <button onClick={onRefresh}
        className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" }) + " w-full"}>
        {t("dashboard_osvjezi")}
      </button>
    </div>
  );
}
