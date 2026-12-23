"use client";

import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { IZNOS_DOMACA_HRANA, MIN_OGLASA_DOMACE_HRANE } from "@/lib/domaca-hrana-pravila";

/**
 * Kućica „domaća hrana” na oglasu (odluka vlasnika 23.12.2026), u obrascu za nov oglas i u
 * izmeni. 🔴 Uslov (tri oglasa i pregled Fondacije) stoji u istoj rečenici kao broj POENA.
 */
export default function KucicaDomacaHrana({
  oznaceno,
  onOznaci,
  saDoprinosom,
}: {
  oznaceno: boolean;
  onOznaci: (v: boolean) => void;
  /** Doprinos još nije dobijen, pa se pominje. */
  saDoprinosom: boolean;
}) {
  const t = useTranslations("pijaca");
  const locale = useLocale();
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-kontrola border border-kolo-border bg-kolo-surface px-4 py-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={oznaceno} onChange={(e) => onOznaci(e.target.checked)} />
      <span>
        <span className="block font-semibold text-kolo-text">{t("domaca_hrana_kucica")}</span>
        {saDoprinosom && (
          <span className="mt-0.5 block text-kolo-muted">
            {t("domaca_hrana_doprinos", { broj: MIN_OGLASA_DOMACE_HRANE, iznos: IZNOS_DOMACA_HRANA.toLocaleString(intlTag(locale)) })}
          </span>
        )}
      </span>
    </label>
  );
}
