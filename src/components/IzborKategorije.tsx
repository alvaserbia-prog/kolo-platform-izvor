"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { KATEGORIJE_PO_GRUPAMA, kategorijaEmoji, kategorijaKljuc, kljucPrimera } from "@/lib/kategorije";
import Fioka from "@/components/ui/Fioka";
import { KLASE_UNOSA } from "@/components/ui/Polje";

/** Primeri uz kategoriju, za red ispod polja; „Ostalo" i neizabrana kategorija ih nemaju. */
export function usePrimeriKategorije(): (slug: string) => string | undefined {
  const t = useTranslations("pijaca");
  return (slug) => {
    const kljuc = kljucPrimera(slug);
    return kljuc ? t(kljuc) : undefined;
  };
}

/**
 * Izbor jedne kategorije oglasa (odluka vlasnika 27.12.2026): polje na dodir otvara fioku
 * sa spiskom u dve grupe, i uz svaku kategoriju stoje primeri. Jedan dodir bira i zatvara.
 * Koriste ga objava i izmena oglasa; `id` i `aria-*` mu daje `Polje`.
 */
export default function IzborKategorije({
  value,
  onChange,
  ...polje
}: {
  value: string;
  onChange: (slug: string) => void;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}) {
  const t = useTranslations("pijaca");
  const primeri = usePrimeriKategorije();
  const [otvoreno, setOtvoreno] = useState(false);
  const dugme = useRef<HTMLButtonElement>(null);
  const zatvori = useCallback(() => {
    setOtvoreno(false);
    dugme.current?.focus();
  }, []);

  const naziv = value ? t(`kategorija_${kategorijaKljuc(value)}`) : t("kategorija_izaberi");

  return (
    <>
      <button
        {...polje}
        ref={dugme}
        type="button"
        aria-haspopup="dialog"
        // Oznaka polja bi inače zamenila sadržaj dugmeta, pa se izabrano ne bi čulo.
        aria-label={`${t("kategorija_label")} ${naziv}`}
        onClick={() => setOtvoreno(true)}
        className={`${KLASE_UNOSA.replace(" text-kolo-text", "")} flex items-center justify-between gap-2 text-left max-md:text-base ${
          value ? "text-kolo-text" : "text-kolo-muted"
        }`}
      >
        <span className="min-w-0">
          {value && <span aria-hidden="true">{kategorijaEmoji(value)} </span>}
          {naziv}
        </span>
        <svg aria-hidden="true" className="size-4 shrink-0 text-kolo-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {otvoreno && (
        <Fioka naslov={t("kategorija_izaberi")} onZatvori={zatvori}>
          {KATEGORIJE_PO_GRUPAMA.map(({ grupa, kategorije }) => {
            const natpis = grupa ? t(`kategorije_grupa_${grupa}`) : undefined;
            return (
              <div key={grupa ?? "bez-grupe"} role="group" aria-label={natpis}>
                {natpis && <h3 className="mb-1 text-sm font-semibold text-kolo-muted">{natpis}</h3>}
                {kategorije.map((slug) => {
                  const izabrana = slug === value;
                  return (
                    <button
                      key={slug}
                      type="button"
                      aria-pressed={izabrana}
                      onClick={() => {
                        onChange(slug);
                        zatvori();
                      }}
                      className={`flex min-h-11 w-full items-start gap-3 rounded-kontrola px-2 py-2 text-left hover:bg-kolo-bg ${
                        izabrana ? "bg-kolo-bg" : ""
                      }`}
                    >
                      <span aria-hidden="true" className="text-xl leading-6">{kategorijaEmoji(slug)}</span>
                      <span className="min-w-0">
                        <span className="block font-medium leading-6 text-kolo-text">
                          {t(`kategorija_${kategorijaKljuc(slug)}`)}
                        </span>
                        {primeri(slug) && <span className="block text-sm text-kolo-muted">{primeri(slug)}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </Fioka>
      )}
    </>
  );
}
