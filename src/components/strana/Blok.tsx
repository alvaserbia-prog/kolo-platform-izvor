import type { ReactNode } from "react";

/**
 * Zajednički delovi strana novog koncepta sajta (18.12.2026): isti stil naslova
 * bloka i uvodne rečenice na početnoj i na ostalim javnim stranama.
 */

/** Okvir kartice iz dizajn sistema. */
export const KARTICA = "border border-kolo-border bg-kolo-surface rounded-kartica shadow-kartica";

/** Tiha veza u zelenoj boji. */
export const VEZA =
  "inline-flex min-h-9 items-center text-sm font-semibold text-kolo-green-700 hover:text-kolo-green-900 transition-colors";

/** Razmak između blokova strane (isti na svim stranama). */
export const RAZMAK_BLOKOVA = "flex flex-col gap-[52px] md:gap-[72px]";

/** Blok: naslov, uvod i sadržaj, sa istim razmakom. */
export const BLOK = "flex flex-col gap-5 md:gap-7";

/** Naslov bloka: jedan stil za sve blokove, u sredini. */
export function NaslovBloka({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-[22px] md:text-[26px] leading-tight font-bold text-kolo-green-900 tracking-tight text-center">
      {children}
    </h2>
  );
}

/** Uvodna rečenica bloka: na telefonu levo, na računaru u sredini. */
export function UvodBloka({ children }: { children: ReactNode }) {
  return (
    <p className="text-[17px] md:text-lg text-kolo-text leading-relaxed max-w-[680px] mx-auto text-left md:text-center">
      {children}
    </p>
  );
}

/** Naslov kartice. */
export function NaslovKartice({ children }: { children: ReactNode }) {
  return <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{children}</h3>;
}

/** Tekst u kartici: taman, najmanje 16 px. */
export function TekstKartice({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-base text-kolo-text leading-normal ${className}`.trim()}>{children}</p>;
}

/** Zaglavlje strane: zeleni blok sa naslovom i, po potrebi, jednom rečenicom. */
export function ZaglavljeStrane({ naslov, opis }: { naslov: string; opis?: string }) {
  return (
    <section className="bg-kolo-green-900 rounded-kartica px-6 md:px-12 py-10 md:py-12 text-white">
      <h1 className="text-3xl md:text-[44px] font-bold leading-tight tracking-tight">{naslov}</h1>
      {opis && <p className="text-white/90 text-lg md:text-xl leading-relaxed mt-4 max-w-2xl">{opis}</p>}
    </section>
  );
}
