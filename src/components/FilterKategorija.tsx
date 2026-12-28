"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { SpisakKategorija } from "@/components/IzborKategorije";
import Dugme from "@/components/ui/Dugme";
import Filter, { klaseFiltera } from "@/components/ui/Filter";
import Fioka from "@/components/ui/Fioka";
import { kategorijaKljuc } from "@/lib/kategorije";

/**
 * Filter kategorija na Pijaci (odluka vlasnika 28.12.2026, umesto čipova koji su zauzimali
 * ekran): dugme otvara fioku sa istim spiskom kao pri objavi oglasa, sa višestrukim izborom.
 * Izbor važi odmah; dugme na dnu zatvara fioku i kaže koliko ima oglasa, odnosno vaučera.
 */
export default function FilterKategorija({
  izabrane,
  onChange,
  brojevi,
  ukupno,
  vauceri = false,
  pracene = [],
}: {
  izabrane: string[];
  onChange: (next: string[]) => void;
  /** Broj po kategoriji u otvorenom tabu; `null` dok se ne zna. */
  brojevi: Record<string, number> | null;
  /** 🔴 Koliko će biti prikazano, samo kad je broj tačan; inače `null`, pa dugme nema broj. */
  ukupno: number | null;
  vauceri?: boolean;
  /** Kategorije koje korisnik prati; bez njih nema dugmeta „Samo praćene". */
  pracene?: string[];
}) {
  const t = useTranslations("pijaca");
  const [otvoreno, setOtvoreno] = useState(false);
  const dugme = useRef<HTMLButtonElement>(null);
  const zatvori = useCallback(() => {
    setOtvoreno(false);
    dugme.current?.focus();
  }, []);

  // „Samo praćene" je uključeno kad je izbor identičan skupu praćenih kategorija.
  const samoPracene =
    pracene.length > 0 && izabrane.length === pracene.length && pracene.every((k) => izabrane.includes(k));

  return (
    <>
      <button
        ref={dugme}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOtvoreno(true)}
        className={klaseFiltera(izabrane.length > 0)}
      >
        {t("kategorije_dugme")}{izabrane.length > 0 ? ` (${izabrane.length})` : ""}
      </button>
      {otvoreno && (
        <Fioka naslov={t("kategorije_dugme")} onZatvori={zatvori}>
          {pracene.length > 0 && (
            <Filter ukljucen={samoPracene} onClick={() => onChange(samoPracene ? [] : [...pracene])}>
              {t("samo_pracene")}
            </Filter>
          )}
          <SpisakKategorija
            izabrane={izabrane}
            brojevi={brojevi}
            onIzbor={(slug) =>
              onChange(izabrane.includes(slug) ? izabrane.filter((s) => s !== slug) : [...izabrane, slug])
            }
          />
          <div className="sticky -bottom-5 -mx-5 -mb-5 border-t border-kolo-border bg-kolo-surface px-5 py-3">
            <Dugme onClick={zatvori} className="w-full">
              {ukupno === null
                ? t("kategorije_prikazi")
                : t(vauceri ? "kategorije_prikazi_vaucere" : "kategorije_prikazi_oglase", { n: ukupno })}
            </Dugme>
          </div>
        </Fioka>
      )}
    </>
  );
}

/** Izabrane kategorije ispod pretrage; dodir na oznaku skida kategoriju. */
export function IzabraneKategorije({ izabrane, onChange }: { izabrane: string[]; onChange: (next: string[]) => void }) {
  const t = useTranslations("pijaca");
  if (izabrane.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {izabrane.map((slug) => {
        const naziv = t(`kategorija_${kategorijaKljuc(slug)}`);
        return (
          <button
            key={slug}
            type="button"
            aria-label={`${t("ukloni")}: ${naziv}`}
            onClick={() => onChange(izabrane.filter((s) => s !== slug))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-kontrola bg-kolo-green-100 px-3 text-sm font-medium text-kolo-green-900"
          >
            {naziv}
            <span aria-hidden="true" className="text-lg leading-none">×</span>
          </button>
        );
      })}
    </div>
  );
}
