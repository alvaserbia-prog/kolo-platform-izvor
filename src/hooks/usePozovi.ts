"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMe } from "@/hooks/useMe";
import { zabeleziBrojPozivnice } from "@/lib/pozivnica-klijent";

export type IshodPozivanja = "podeljeno" | "odustao" | "kopirano" | "greska";

/**
 * „Pozovi u Kolo" (odluka vlasnika 22.12.2026): dodir odmah otvara deljenje telefona
 * sa gotovom porukom i linkom pozivnice; gde pregledač to ne ume, poruka i link se
 * kopiraju. Sajt ne zna ko je pozvao ni kome je poslato (stavka 446); uvećava se samo
 * dnevni zbir pritisaka na dugme (odluka vlasnika 23.12.2026).
 *
 * Kod stiže unapred iz `useMe`: `navigator.share` radi samo neposredno posle dodira,
 * pa se pri dodiru ništa ne sme čekati sa servera.
 */
export function usePozovi() {
  const t = useTranslations("pozivnica");
  const { data: me } = useMe();
  const kod = me?.kodPozivnice ?? null;
  const [ishod, setIshod] = useState<IshodPozivanja | null>(null);

  async function pozovi(): Promise<IshodPozivanja | null> {
    if (!kod) return null;
    setIshod(null);
    // Bez `await`: deljenje mora da krene neposredno posle dodira.
    zabeleziBrojPozivnice({ sta: "pritisnuto" });
    const tekst = `${t("poruka")}\n${window.location.origin}/pozivnica/${kod}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: tekst });
        return "podeljeno";
      } catch (e) {
        // Čovek je zatvorio prozor za deljenje — ništa se ne dešava.
        if (e instanceof DOMException && e.name === "AbortError") return "odustao";
      }
    }
    let krajnji: IshodPozivanja = "kopirano";
    try {
      await navigator.clipboard.writeText(tekst);
    } catch {
      krajnji = "greska";
    }
    setIshod(krajnji);
    return krajnji;
  }

  return {
    /** Samo onaj ko je u Kolu ima kod; drugima se dugme ne prikazuje. */
    kod,
    pozovi,
    /** Poruka za ekran posle kopiranja; `null` kad nema šta da se kaže. */
    obavestenje:
      ishod === "kopirano"
        ? { vrsta: "uspeh" as const, tekst: t("kopirano") }
        : ishod === "greska"
          ? { vrsta: "greska" as const, tekst: t("greska") }
          : null,
  };
}
