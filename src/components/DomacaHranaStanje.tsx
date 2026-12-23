"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { IZNOS_DOMACA_HRANA, MIN_OGLASA_DOMACE_HRANE } from "@/lib/domaca-hrana-pravila";
import Obavestenje from "@/components/ui/Obavestenje";

/** „Imaš 1 od 3 oglasa domaće hrane” — ista rečenica posle objave i u „Mojim oglasima”. */
export function useRecenicaDomaceHrane() {
  const t = useTranslations("domaca_hrana");
  const iznos = IZNOS_DOMACA_HRANA.toLocaleString(intlTag(useLocale()));
  return (n: number) => {
    if (n === 0) return t("ne_racuna_se");
    if (n >= MIN_OGLASA_DOMACE_HRANE) return t("imas_sve", { broj: MIN_OGLASA_DOMACE_HRANE, iznos });
    return t("imas", { n, broj: MIN_OGLASA_DOMACE_HRANE, jos: MIN_OGLASA_DOMACE_HRANE - n, iznos });
  };
}

export type StanjeDomaceHrane = { status: string | null; razlog: string | null; imaMesto: boolean; n: number };

export default function DomacaHranaStanje({ stanje }: { stanje: StanjeDomaceHrane }) {
  const t = useTranslations("domaca_hrana");
  const recenica = useRecenicaDomaceHrane();
  const razlog = stanje.razlog ?? "";
  if (stanje.status === "ODOBREN")
    return (
      <Obavestenje vrsta="uspeh">
        {t("odobreno")}{" "}
        {!stanje.imaMesto && (
          <Link href="/profil#domaca-hrana" className="font-semibold text-kolo-green-700 hover:underline">{t("na_mapu")}</Link>
        )}
      </Obavestenje>
    );
  if (stanje.status === "PONISTEN") return <Obavestenje vrsta="upozorenje">{t("ponisteno", { razlog })}</Obavestenje>;
  if (stanje.status === "VRACEN") return <Obavestenje vrsta="upozorenje">{t("vraceno", { razlog })}</Obavestenje>;
  return <Obavestenje vrsta="info">{stanje.status === "NA_PREGLEDU" ? t("na_pregledu") : recenica(stanje.n)}</Obavestenje>;
}
