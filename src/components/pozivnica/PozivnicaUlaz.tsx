"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { zabeleziBrojPozivnice, zapamtiKodPozivnice } from "@/lib/pozivnica-klijent";

/**
 * Neprijavljen posetilac linka pozivnice: kod ide u kolačić, pa na otvaranje naloga, gde
 * iznad obrasca stoji ko ga poziva (stavka 461).
 */
export default function PozivnicaUlaz({ kod }: { kod: string }) {
  const t = useTranslations("common");
  const router = useRouter();
  const brojano = useRef(false);
  useEffect(() => {
    if (!brojano.current) {
      brojano.current = true;
      zabeleziBrojPozivnice({ sta: "otvoreno", kod });
    }
    zapamtiKodPozivnice(kod);
    router.replace(`/registracija?pozivnica=${encodeURIComponent(kod)}`);
  }, [kod, router]);
  return <p className="text-sm text-kolo-muted">{t("ucitavanje")}</p>;
}
