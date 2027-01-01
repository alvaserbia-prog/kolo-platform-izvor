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
import PreracunPoena from "./PreracunPoena";
import type { DashboardData, ZivoStanje } from "./admin-tipovi";

/** Pregled, deo „Stanje sistema“: živi brojevi i provera ravnoteže, ostalo sklopljeno. */
export default function DashboardTab({ data, zivo, onRefresh }: {
  data: DashboardData;
  zivo?: ZivoStanje;
  onRefresh: () => void;
}) {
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

  const br = (n: number) => n.toLocaleString(intlTag(locale));

  return (
    <section className="space-y-3">
      <NaslovSekcije
        radnja={
          <button onClick={onRefresh} className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" })}>
            {t("dashboard_osvjezi")}
          </button>
        }
      >
        {t("dashboard_sistem_naslov")}
      </NaslovSekcije>
      <div className={`grid grid-cols-2 gap-3 ${zivo ? "md:grid-cols-5" : ""}`}>
        {zivo && (
          <>
            <StatKartica oznaka={t("pregled_s_nalozi")} vrednost={br(zivo.nalozi)} />
            <StatKartica
              oznaka={t("pregled_s_ponude")}
              vrednost={br(zivo.ponude)}
              podnaslov={t("pregled_s_ponudjaci", { broj: zivo.ponudjaci })}
            />
            <StatKartica
              oznaka={t("pregled_s_razmene")}
              vrednost={br(zivo.razmene)}
              podnaslov={t("pregled_s_razmene_vaucerom", { broj: zivo.razmeneVaucerom })}
            />
          </>
        )}
        <StatKartica oznaka={t("dashboard_opticaj")} vrednost={br(data.finansije.opticaj)} />
        <StatKartica oznaka={t("dashboard_zrno_kod_korisnika")} vrednost={br(data.zrno.kodKorisnika)} />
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

      <PreracunPoena onDone={onRefresh} />

      <details className={klaseKartice()}>
        <summary className="cursor-pointer text-sm font-semibold text-kolo-text">{t("pregled_jos_brojeva")}</summary>
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          {([
            [t("dashboard_korisnici_ukupno"), data.korisnici.ukupno],
            [t("dashboard_registrovani"), data.korisnici.registrovani],
            [t("dashboard_aktivni"), data.korisnici.aktivni],
            [t("dashboard_brisani"), data.korisnici.brisani],
            [t("dashboard_suspendovani"), data.korisnici.suspendovani],
            [t("dashboard_ukupno_transakcija"), data.ukupnoTransakcija],
            [t("dashboard_zrno_u_protokolu"), data.zrno.uProtokolu],
            [t("dashboard_ukupno_zrna"), data.zrno.ukupno],
          ] as [string, number][]).map(([labela, broj]) => (
            <StatKartica key={labela} oznaka={labela} vrednost={br(broj)} />
          ))}
        </div>
      </details>
    </section>
  );
}
