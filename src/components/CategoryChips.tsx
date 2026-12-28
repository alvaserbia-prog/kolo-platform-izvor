"use client";

import { useTranslations } from "next-intl";
import { KATEGORIJE_PO_GRUPAMA, kategorijaKljuc, type Kategorija } from "@/lib/kategorije";
import Filter from "@/components/ui/Filter";

// Čipovi praćenih kategorija u profilu — višestruki izbor, u dve grupe sa malim natpisima
// („Stvari", „Usluge"), „Ostalo" na kraju. Na Pijaci se filtrira kroz `FilterKategorija`, a
// oglas bira kategoriju kroz `IzborKategorije`.

interface Props {
  selected: string[];
  onChange: (next: string[]) => void;
}

export default function CategoryChips({ selected, onChange }: Props) {
  const t = useTranslations("pijaca");

  function toggle(slug: string) {
    onChange(
      selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug]
    );
  }

  function cip(slug: Kategorija) {
    return (
      <Filter key={slug} ukljucen={selected.includes(slug)} onClick={() => toggle(slug)}>
        {t(`kategorija_${kategorijaKljuc(slug)}`)}
      </Filter>
    );
  }

  return (
    <div className="space-y-3">
      {KATEGORIJE_PO_GRUPAMA.map(({ grupa, kategorije }) => {
        const natpis = grupa ? t(`kategorije_grupa_${grupa}`) : undefined;
        return (
          <div key={grupa ?? "bez-grupe"} role="group" aria-label={natpis}>
            {natpis && <p aria-hidden="true" className="mb-1.5 text-xs font-medium text-kolo-muted">{natpis}</p>}
            <div className="flex flex-wrap gap-2">{kategorije.map(cip)}</div>
          </div>
        );
      })}
    </div>
  );
}
