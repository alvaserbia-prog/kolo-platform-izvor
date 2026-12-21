"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { klaseDugmeta } from "@/components/ui/Dugme";
import PozivnicaOdgovor from "@/components/pozivnica/PozivnicaOdgovor";

/**
 * Prijavljen kandidat Kola otvorio je link pozivnice (stavka 464): pitanje iz 462, a posle
 * „Poznajemo se" dalje na prvi oglas; posle „Ne poznajem" na Početnu.
 */
export default function PozivnicaLinkPrijavljen({ pseudonim, odgovoreno }: { pseudonim: string; odgovoreno: boolean }) {
  const t = useTranslations("dobrodosli");
  const router = useRouter();
  const [zapisano, setZapisano] = useState(odgovoreno);
  return (
    <>
      <PozivnicaOdgovor
        pseudonim={pseudonim}
        odgovoreno={odgovoreno}
        naslovKao="h1"
        onOdgovor={(o) => (o === "POZNAJEMO_SE" ? setZapisano(true) : router.push("/pocetna"))}
      />
      {zapisano && (
        <Link href="/pijaca/novi-oglas" className={`${klaseDugmeta()} mt-4`}>
          {t("vodic1_cta")}
        </Link>
      )}
    </>
  );
}
