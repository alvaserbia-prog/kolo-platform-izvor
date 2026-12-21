"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { klaseDugmeta, type DugmeVelicina } from "@/components/ui/Dugme";
import Fioka from "@/components/ui/Fioka";
import MojQrKod from "./MojQrKod";

/**
 * „Pokaži svoj kod" iz zaglavlja Potvrda: kod se otvara odmah, u prozoru, umesto
 * da dugme spušta niz stranicu do kartice „Moj kod" (odluka vlasnika 29.11.2026).
 * Kartica na stranici ostaje — kod radi na oba mesta.
 */
export default function PokaziKodDugme({
  tekst,
  zaClanaBezPotvrde = false,
  className = "",
  velicina,
}: {
  tekst: string;
  zaClanaBezPotvrde?: boolean;
  className?: string;
  velicina?: DugmeVelicina;
}) {
  const t = useTranslations("verifikacija");
  const [otvoreno, setOtvoreno] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOtvoreno(true)} className={`${klaseDugmeta({ varijanta: "sekundarno", velicina })} ${className}`.trim()}>
        {tekst}
      </button>
      {otvoreno && (
        <Fioka naslov={t("qr_naslov")} onZatvori={() => setOtvoreno(false)} sirina="sm">
          <MojQrKod uProzoru zaClanaBezPotvrde={zaClanaBezPotvrde} onZatvori={() => setOtvoreno(false)} />
        </Fioka>
      )}
    </>
  );
}
