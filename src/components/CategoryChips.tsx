"use client";

import { useTranslations } from "next-intl";
import { KATEGORIJE_PO_GRUPAMA, kategorijaKljuc, type Kategorija } from "@/lib/kategorije";
import Filter from "@/components/ui/Filter";

// Čipovi kategorija Pijace — višestruki izbor (filter na Pijaci, praćene
// kategorije u profilu). Svih 16 kategorija je stalno vidljivo, u dve grupe
// sa malim natpisima („Stvari", „Usluge"), „Ostalo" na kraju; čip je zajednički `Filter` (40 px, ista težina fonta kao ostali
// filteri na Pijaci — pregled izgleda 02.11.2026).
// Forma za objavu oglasa NE koristi čipove — tamo se bira tačno jedna
// kategorija, kroz `IzborKategorije`.
// `counts` (samo filter): prikazuje broj u čipu; kategorija sa 0 oglasa je
// prigušena, ali i dalje klikabilna.

export interface LeadingChip {
  label: string;
  active: boolean;
  onClick: () => void;
}

interface Props {
  selected: string[];
  onChange: (next: string[]) => void;
  counts?: Record<string, number>;
  // Poseban čip ispred kategorija (npr. „Samo praćene" na Pijaci).
  leadingChip?: LeadingChip;
}

export default function CategoryChips({ selected, onChange, counts, leadingChip }: Props) {
  const t = useTranslations("pijaca");

  function toggle(slug: string) {
    onChange(
      selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug]
    );
  }

  function cip(slug: Kategorija) {
    const aktivna = selected.includes(slug);
    const broj = counts?.[slug] ?? 0;
    const prigusena = counts !== undefined && broj === 0 && !aktivna;
    return (
      <Filter
        key={slug}
        ukljucen={aktivna}
        onClick={() => toggle(slug)}
        className={prigusena ? "opacity-50" : ""}
      >
        {t(`kategorija_${kategorijaKljuc(slug)}`)}
        {counts !== undefined && <span className="font-normal opacity-80">({broj})</span>}
      </Filter>
    );
  }

  return (
    <div className="space-y-3">
      {leadingChip && (
        <Filter ukljucen={leadingChip.active} onClick={leadingChip.onClick}>
          {leadingChip.label}
        </Filter>
      )}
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
