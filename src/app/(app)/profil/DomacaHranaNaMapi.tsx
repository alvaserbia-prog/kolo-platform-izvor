"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { klaseKartice } from "@/components/ui/Kartica";
import DomacaHranaMesto from "./DomacaHranaMesto";

/**
 * Mesto proizvođača na mapi. Ko već vodi gazdinstvo na mapi dobija pitanje i njegovo mesto
 * preuzima jednim dodirom (odluka vlasnika 31.12.2026); dodir ne šalje mesto ni adresu, čita ih server.
 */
export default function DomacaHranaNaMapi({
  ponuda,
  pocetno,
  sacuvano,
}: {
  ponuda: { mesto: string; adresa: string | null } | null;
  pocetno: { mesto: string; adresa: string; tacka: { lat: number; lng: number } | null };
  sacuvano: boolean;
}) {
  const t = useTranslations("domaca_hrana");
  const tg = useTranslations("gazdinstva");
  const router = useRouter();
  const [drugo, setDrugo] = useState(false);
  const [radi, setRadi] = useState(false);
  const [preuzeto, setPreuzeto] = useState(false);
  const [greska, setGreska] = useState("");
  const pita = ponuda !== null && !drugo;

  async function preuzmi() {
    if (radi) return;
    setRadi(true);
    setGreska("");
    try {
      const res = await fetch("/api/domaca-hrana", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saGazdinstva: true }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setGreska(d.error ?? tg("greska"));
        return;
      }
      setPreuzeto(true);
      router.refresh();
    } catch {
      setGreska(tg("greska"));
    } finally {
      setRadi(false);
    }
  }

  return (
    <>
      <NaslovSekcije opis={sacuvano || pita ? undefined : t("upisi_mesto")}>{t("mapa_naslov")}</NaslovSekcije>
      {preuzeto && <Obavestenje vrsta="info">{t("sacuvano")}</Obavestenje>}
      {pita ? (
        !preuzeto && (
          <div className={`space-y-4 ${klaseKartice()}`}>
            <p className="text-sm text-kolo-text">
              {t("isto_mesto_pitanje", { mesto: ponuda.adresa ? `${ponuda.adresa}, ${ponuda.mesto}` : ponuda.mesto })}
            </p>
            {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
            <div className="flex flex-wrap gap-3">
              <Dugme onClick={() => void preuzmi()} disabled={radi}>{t("isto_mesto_da")}</Dugme>
              <Dugme varijanta="sekundarno" onClick={() => setDrugo(true)} disabled={radi}>{t("isto_mesto_drugo")}</Dugme>
            </div>
          </div>
        )
      ) : (
        <DomacaHranaMesto pocetno={pocetno} sacuvano={sacuvano} />
      )}
    </>
  );
}
