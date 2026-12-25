"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import Obavestenje from "@/components/ui/Obavestenje";

export type OdgovorSaGreskama = { error?: string; polja?: Record<string, string> };

/**
 * Greška uz dugme obrasca (odluka vlasnika 24.12.2026, br. 11): kad server vrati greške po
 * poljima, svaka stoji uz svoje polje, a ovde piše samo „Fali: …“; strana se pomera na prvu.
 * Greška koja nije vezana za polje prikazuje se cela.
 */
export default function FaliUzDugme({ odgovor }: { odgovor: OdgovorSaGreskama | null }) {
  const t = useTranslations("postaniPokrovitelj");
  const ovde = useRef<HTMLDivElement>(null);
  const polja = Object.keys(odgovor?.polja ?? {});
  useEffect(() => {
    if (!odgovor?.polja) return;
    const prva = ovde.current?.closest("form")?.querySelector('[role="alert"]');
    prva?.parentElement?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [odgovor]);
  if (!odgovor) return null;
  // `mesto0`, `adresa1`… su mesta predaje: naziv polja je isti za svako.
  const nazivi = [...new Set(polja.map((k) => t(`fali_${k.replace(/\d+$/, "")}`)))];
  return (
    <div ref={ovde}>
      {nazivi.length > 0
        ? <p className="text-sm font-medium text-kolo-danger">{t("upis_fali", { spisak: nazivi.join(", ") })}</p>
        : <Obavestenje vrsta="greska">{odgovor.error ?? t("forma_greska_slanja")}</Obavestenje>}
    </div>
  );
}
