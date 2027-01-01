"use client";

import { useTranslations } from "next-intl";
import Obavestenje from "@/components/ui/Obavestenje";
import type { Drzava } from "@/lib/drzava-pravila";

/**
 * Napomena licu koje živi u državi kojoj je sistem otvoren samo delom (Pravilnik o KOLO
 * sistemu čl. 53 st. 4), kad otvori stranicu dela koji mu nije otvoren. Okvir aplikacije
 * je ispisuje iznad sadržaja (`AppShell`), po spisku koji vraća `/api/me`.
 *
 * 🔴 Ovo je samo objašnjenje: radnju odbija server (`proveriDeoSistema`). Tekst ne
 * obećava rok otvaranja — deo se otvara kad za tu državu postoji infrastruktura (brana `drzava-izvor.test.ts`).
 */
export default function DeoNijeOtvoren({ drzava }: { drzava?: Drzava }) {
  const t = useTranslations("drzava");
  // Crna Gora, Hrvatska i Slovenija: naslov „van Srbije”, a otvoreno im je isto što i BiH.
  const vanSrbije = drzava !== undefined && drzava !== "BA" && drzava !== "RS";
  return (
    <Obavestenje className="mb-4 max-w-uska" naslov={t(vanSrbije ? "nije_otvoreno_ostale" : "nije_otvoreno_bih")}>
      <p>{t(drzava === "OSTALE" ? "sta_je_otvoreno_ostale" : "sta_je_otvoreno")}</p>
    </Obavestenje>
  );
}
