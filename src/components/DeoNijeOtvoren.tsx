"use client";

import { useTranslations } from "next-intl";
import Obavestenje from "@/components/ui/Obavestenje";

/**
 * Napomena licu koje živi u državi kojoj je sistem otvoren samo delom (Pravilnik o KOLO
 * sistemu čl. 53 st. 4), kad otvori stranicu dela koji mu nije otvoren. Okvir aplikacije
 * je ispisuje iznad sadržaja (`AppShell`), po spisku koji vraća `/api/me`.
 *
 * 🔴 Ovo je samo objašnjenje: radnju odbija server (`proveriDeoSistema`). Tekst ne
 * obećava rok otvaranja — deo se otvara novom odlukom (brana `drzava-izvor.test.ts`).
 */
export default function DeoNijeOtvoren() {
  const t = useTranslations("drzava");
  return (
    <Obavestenje className="mb-4 max-w-uska" naslov={t("nije_otvoreno_bih")}>
      <p>{t("sta_je_otvoreno")}</p>
    </Obavestenje>
  );
}
