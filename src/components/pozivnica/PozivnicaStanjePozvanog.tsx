"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import PozivnicaOdgovor from "@/components/pozivnica/PozivnicaOdgovor";
import type { StanjePozvanog } from "@/lib/pozivnica-pravila";

/**
 * Stanje pozivnice na vrhu strane „Uđi u Kolo" (stavka 463), u zelenom zaglavlju
 * kandidata Kola. Postojeća dugmad („Pokaži svoj kod", „Želim da me neko nazove") strana
 * crta ispod, kao i svima:
 *  - CEKA_ODGOVOR — pitanje iz 462;
 *  - CEKA_POZIVAOCA — „Čekaš da @… označi da se poznajete…" i „Ukloni pozivnicu";
 *  - NEVAZI — „Pozivnica više ne važi…", dok je čovek ne zatvori.
 */
export default function PozivnicaStanjePozvanog({ stanje }: { stanje: StanjePozvanog }) {
  const t = useTranslations("pozivnica");
  const router = useRouter();
  const [radi, setRadi] = useState(false);

  async function posalji(url: string, method: "POST" | "DELETE") {
    setRadi(true);
    try {
      await fetch(url, { method });
      router.refresh();
    } finally {
      setRadi(false);
    }
  }

  if (stanje.stanje === "NEMA") return null;
  if (stanje.stanje === "CEKA_ODGOVOR") {
    return (
      <div className="rounded-kontrola bg-white/10 p-4 text-white [&_p]:text-white/90 [&_h2]:text-white">
        <PozivnicaOdgovor pseudonim={stanje.pseudonim} onOdgovor={() => router.refresh()} />
      </div>
    );
  }
  if (stanje.stanje === "CEKA_POZIVAOCA") {
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium text-white">{t("ceka_udji", { pseudonim: stanje.pseudonim })}</p>
        <button
          type="button"
          disabled={radi}
          onClick={() => posalji("/api/pozivnica", "DELETE")}
          className="text-xs text-white/80 underline hover:text-white"
        >
          {t("ukloni")}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm font-medium text-white">{t("ne_vazi")}</p>
      <Dugme varijanta="tiho" velicina="sm" disabled={radi} onClick={() => posalji("/api/pozivnica/nevazi", "POST")} className="text-white">
        {t("zatvori")}
      </Dugme>
    </div>
  );
}
