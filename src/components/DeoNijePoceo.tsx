"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import Obavestenje from "@/components/ui/Obavestenje";
import { PRAG_FAZE_2_POEN } from "@/lib/faza-sistema-pravila";
import { fmtBroj } from "@/lib/format";
import { PUT_KOLA_HREF, UKLJUCUJE_SE_NA_PRAGU, type DeoKojiNijePoceo } from "@/lib/pocetak-delova-pravila";

/**
 * Strana dela koji još nije počeo (Z1): jedna rečenica i veza „Put Kola →“. Okvir aplikacije
 * je ispisuje umesto sadržaja strane (`AppShell`). 🔴 Ovo je samo prikaz: radnju odbija server
 * (`proveriDaJeDeoPoceo`).
 */
export default function DeoNijePoceo({ deo }: { deo: DeoKojiNijePoceo }) {
  const t = useTranslations("pocetak");
  const locale = useLocale();
  const naPragu = UKLJUCUJE_SE_NA_PRAGU.includes(deo);
  return (
    <Obavestenje className="max-w-uska" naslov={t(`naslov_${deo}`)}>
      {naPragu && <p>{t("ukljucuje_se", { prag: fmtBroj(PRAG_FAZE_2_POEN, locale) })}</p>}
      <p className="mt-2">
        <Link href={PUT_KOLA_HREF} className="font-semibold text-kolo-green-700 hover:underline">
          {t("put_kola")}
        </Link>
      </p>
    </Obavestenje>
  );
}
