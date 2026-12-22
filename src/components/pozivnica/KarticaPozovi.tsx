"use client";

import { useTranslations } from "next-intl";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import { usePozovi } from "@/hooks/usePozovi";

/**
 * Kartica „Pozivnica" na Početnoj za one koji su u Kolu (odluka vlasnika 22.12.2026):
 * isto dugme kao u meniju, sa jednom rečenicom. Na telefonu je meni sakriven, pa je
 * ovo drugo mesto sa kog se poziva.
 */
export default function KarticaPozovi() {
  const t = useTranslations("pozivnica");
  const { kod, pozovi, obavestenje } = usePozovi();

  return (
    <Kartica as="section" padding="lg">
      <NaslovSekcije>{t("blok_naslov")}</NaslovSekcije>
      <p className="mt-2 text-sm text-kolo-text">{t("blok_tekst")}</p>
      <Dugme onClick={() => void pozovi()} disabled={!kod} className="mt-4 w-full sm:w-auto">
        {t("dugme_posalji")}
      </Dugme>
      {obavestenje && (
        <Obavestenje vrsta={obavestenje.vrsta} className="mt-3">
          {obavestenje.tekst}
        </Obavestenje>
      )}
    </Kartica>
  );
}
