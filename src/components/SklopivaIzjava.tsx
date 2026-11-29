"use client";

import { useState } from "react";

/**
 * Izjava, odnosno pristanak sklopljen u jedan red: kućica se štiklira odmah, a pun
 * tekst se otvara vezom „Prikaži ceo tekst" odmah ispod rečenice. Tekst je isti onaj koji server snima uz pristanak
 * (`vauceri.pristanak_prikaz`) — ovde se samo sklapa, ne skraćuje.
 * Koriste je Vaučeri i prijava gazdinstva (odluka vlasnika 28.11.2026).
 */
export default function SklopivaIzjava({
  naslov,
  tekst,
  primer,
  oznaceno,
  onOznaci,
  otvoriLabela,
}: {
  naslov: string;
  tekst: string;
  /** Šta će tačno pisati uz pseudonim — otvara se strelicom, zajedno sa punim tekstom (odluka vlasnika 28.11.2026). */
  primer?: string;
  oznaceno: boolean;
  onOznaci: (v: boolean) => void;
  otvoriLabela: string;
}) {
  const [otvoreno, setOtvoreno] = useState(false);
  return (
    <div className="text-sm text-kolo-text">
      <label className="flex items-start gap-2.5">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0"
          checked={oznaceno}
          onChange={(e) => onOznaci(e.target.checked)}
        />
        <span>{naslov}</span>
      </label>
      {/* Veza rečima, odmah ispod rečenice — strelica sama, desno, nije se primećivala
          (pregled 29.11.2026, odluka vlasnika). */}
      <button
        type="button"
        onClick={() => setOtvoreno((o) => !o)}
        aria-expanded={otvoreno}
        className="ml-7 mt-1 inline-flex min-h-8 items-center gap-1 text-xs font-medium text-kolo-green-700 hover:underline"
      >
        {otvoriLabela}
        <span aria-hidden className={`inline-block transition-transform ${otvoreno ? "rotate-180" : ""}`}>▾</span>
      </button>
      {otvoreno && primer && <p className="ml-7 mt-1.5 rounded-kontrola bg-kolo-bg px-3 py-2 text-xs leading-relaxed text-kolo-text">{primer}</p>}
      {otvoreno && <p className="ml-7 mt-1 text-xs leading-relaxed text-kolo-muted">{tekst}</p>}
    </div>
  );
}
