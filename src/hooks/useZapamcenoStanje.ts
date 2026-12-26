"use client";

import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { jePovratak } from "@/lib/povratak";

/**
 * Pamćenje otvorenog i dokle je spisak učitan („Pokaži još"), da „nazad" vrati isti ekran
 * (zahtev vlasnika 26.12.2026). Filteri i tabovi i dalje žive u adresi (`useStanjeUAdresi`);
 * ovde ide ono što u adresu ne staje.
 *
 * 🔴 Vraća se SAMO pri povratku: ko na isti ekran dođe običnom vezom, dobija ga od početka.
 * Živi samo u memoriji kartice, ne u skladištu pregledača, jer spisak ume da nosi zapise
 * korisnika koji ne smeju da ostanu na uređaju posle odjave.
 */
const zapamceno = new Map<string, unknown>();

// Pre prvog iscrtavanja, da se skraćen spisak ne vidi; na serveru efekata nema.
const usePreIscrtavanja = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Za ekran sa više povezanih vrednosti: `vrednost` se pamti, a `vrati` je vraća u stanje. */
export function usePamcenjePovratka<T>(kljuc: string, vrednost: T, vrati: (zapamcena: T) => void) {
  const vratiRef = useRef(vrati);
  usePreIscrtavanja(() => {
    if (jePovratak() && zapamceno.has(kljuc)) vratiRef.current(zapamceno.get(kljuc) as T);
    else zapamceno.delete(kljuc);
  }, [kljuc]);

  // Prvi prolaz nosi početnu vrednost, ne izbor korisnika.
  const prvi = useRef(true);
  useEffect(() => {
    if (prvi.current) prvi.current = false;
    else zapamceno.set(kljuc, vrednost);
  }, [kljuc, vrednost]);
}

/** `useState` koji preživi povratak na ekran. */
export function useZapamcenoStanje<T>(kljuc: string, pocetno: T): [T, Dispatch<SetStateAction<T>>] {
  const [vrednost, postavi] = useState<T>(pocetno);
  usePamcenjePovratka(kljuc, vrednost, (v) => postavi(() => v));
  return [vrednost, postavi];
}
