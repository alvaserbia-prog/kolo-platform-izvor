"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";

/** Potvrda da hranu iz već objavljenog oglasa korisnik sam proizvodi: jedan dodir, bez izmene oglasa. */
export default function PotvrdiOglas({ oglasId }: { oglasId: string }) {
  const t = useTranslations("domaca_hrana");
  const router = useRouter();
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState("");

  async function potvrdi() {
    setRadi(true);
    setGreska("");
    try {
      const res = await fetch("/api/domaca-hrana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oglasId }),
      });
      if (res.ok) return router.refresh();
      setGreska((await res.json().catch(() => ({}))).error ?? t("potvrda_greska"));
    } catch {
      setGreska(t("potvrda_greska"));
    } finally {
      setRadi(false);
    }
  }

  return (
    <span className="flex flex-col items-start gap-1">
      <Dugme velicina="sm" varijanta="sekundarno" disabled={radi} onClick={() => void potvrdi()}>{t("potvrdi_oglas")}</Dugme>
      {greska && <span role="alert" className="text-xs text-kolo-danger">{greska}</span>}
    </span>
  );
}
