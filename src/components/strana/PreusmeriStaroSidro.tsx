"use client";

import { useEffect } from "react";

/**
 * Stare veze sa sidrima (`/kako-funkcionise#kako-radi` i dr.) iz mejlova, obaveštenja,
 * Pitanja i sa mreža moraju da rade (CLAUDE.md pravilo 12). Sidro server ne vidi, pa
 * pregledač preusmerava na stranu na koju je deo prešao (novi koncept sajta,
 * 18.12.2026, A1–A4).
 */
export default function PreusmeriStaroSidro({ mapa }: { mapa: Record<string, string> }) {
  useEffect(() => {
    const sidro = window.location.hash.slice(1);
    const cilj = mapa[sidro];
    if (cilj) window.location.replace(cilj);
  }, [mapa]);
  return null;
}
