"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { jePovratak } from "@/lib/povratak";

// Pamćenje mesta na strani za povratak (back/forward). Na računaru sadržaj skroluje u
// <div overflow-y-auto> iz `AppShell`-a, a na telefonu i na javnim stranama skroluje ceo
// prozor; pamte se oba. Pregledač poziciju prozora vraća odmah, dok je spisak još kratak,
// pa ni tada ne pogodi mesto. Čuva se po adresi, a vraća ISKLJUČIVO pri povratku.
//
// Uz mesto se pamti i koji su sklopivi delovi (<details>) bili otvoreni.
type Mesto = { y: number; otvoreni: number[] };

/** Koliko se najduže čeka da spisak stigne sa servera i dobije punu visinu. */
const ROK_MS = 4000;

const kljuc = () => `skrol:${location.pathname}${location.search}`;

function procitaj(): Mesto | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(kljuc()) ?? "null") as Mesto | null;
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

/** Element koji se na ovoj širini ekrana zaista skroluje. */
function skroler(el: HTMLElement | null): HTMLElement {
  if (el && getComputedStyle(el).overflowY === "auto") return el;
  return document.documentElement;
}

export function useSkrolPamcenje<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Mesto na koje treba vratiti. Dok čeka, ništa se ne upisuje: adresa je već nova, a na
  // ekranu je još stara strana, pa bi njen skrol prepisao zapamćeno mesto.
  const ciljRef = useRef<Mesto | null>(null);
  const cekaRef = useRef(false);
  const prviRef = useRef(true);

  useEffect(() => {
    const el = ref.current;
    let rok: ReturnType<typeof setTimeout> | undefined;

    const sacuvaj = () => {
      if (cekaRef.current) return;
      try {
        const otvoreni = [...document.querySelectorAll("details")].flatMap((d, i) => (d.open ? [i] : []));
        sessionStorage.setItem(kljuc(), JSON.stringify({ y: skroler(el).scrollTop, otvoreni }));
      } catch {
        // sessionStorage nedostupan (privatni mod i sl.) — bez pamćenja.
      }
    };
    const naPop = () => {
      ciljRef.current = procitaj();
      cekaRef.current = true;
      // Povratak koji ne menja stranu (npr. `#deo`) ne pokreće vraćanje ispod.
      clearTimeout(rok);
      rok = setTimeout(() => { cekaRef.current = false; }, ROK_MS + 1000);
    };

    el?.addEventListener("scroll", sacuvaj, { passive: true });
    window.addEventListener("scroll", sacuvaj, { passive: true });
    // Klik na vezu: filter je mogao da promeni adresu posle poslednjeg skrola.
    window.addEventListener("click", sacuvaj, true);
    window.addEventListener("popstate", naPop);
    return () => {
      clearTimeout(rok);
      el?.removeEventListener("scroll", sacuvaj);
      window.removeEventListener("scroll", sacuvaj);
      window.removeEventListener("click", sacuvaj, true);
      window.removeEventListener("popstate", naPop);
    };
  }, []);

  useEffect(() => {
    // Povratak u drugi deo sajta (sa profila na Pijacu) montira nov okvir, koji
    // `popstate` nije ni čuo.
    if (prviRef.current && jePovratak()) {
      ciljRef.current = procitaj();
      cekaRef.current = true;
    }
    prviRef.current = false;
    if (!cekaRef.current) return;

    const cilj = ciljRef.current;
    ciljRef.current = null;
    if (!cilj || (!cilj.y && cilj.otvoreni.length === 0)) {
      cekaRef.current = false;
      return;
    }

    // Next posle nove stranice sam skroluje na vrh, a spiskovi koji stižu sa servera
    // dobijaju punu visinu tek kasnije, pa se mesto nameće dok ne „legne" ili ne istekne
    // rok. Čim korisnik sam skroluje, prestaje se — ne otima mu se ekran.
    const s = skroler(ref.current);
    const kraj = performance.now() + ROK_MS;
    const zaOtvaranje = new Set(cilj.otvoreni);
    let stabilnih = 0;
    let raf = 0;
    const zavrsi = () => {
      cancelAnimationFrame(raf);
      cekaRef.current = false;
    };
    const vrati = () => {
      if (zaOtvaranje.size > 0) {
        const svi = document.querySelectorAll("details");
        for (const i of zaOtvaranje) {
          if (!svi[i]) continue;
          svi[i].open = true;
          zaOtvaranje.delete(i);
        }
      }
      s.scrollTop = cilj.y;
      stabilnih = Math.abs(s.scrollTop - cilj.y) < 2 ? stabilnih + 1 : 0;
      if ((stabilnih < 8 || zaOtvaranje.size > 0) && performance.now() < kraj) raf = requestAnimationFrame(vrati);
      else zavrsi();
    };
    raf = requestAnimationFrame(vrati);
    window.addEventListener("wheel", zavrsi, { passive: true });
    window.addEventListener("touchstart", zavrsi, { passive: true });
    window.addEventListener("keydown", zavrsi);
    return () => {
      zavrsi();
      window.removeEventListener("wheel", zavrsi);
      window.removeEventListener("touchstart", zavrsi);
      window.removeEventListener("keydown", zavrsi);
    };
  }, [pathname, searchParams]);

  return ref;
}
