"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { MestoNaMapi } from "@/lib/mapa-korisnika-pravila";

const MapaKorisnika = dynamic(() => import("@/components/MapaKorisnika"), { ssr: false });

/**
 * Mapa „Gde smo sada" na naslovnoj (novi koncept, 18.12.2026): samo broj korisnika po
 * mestu, bez prebacivanja na firme i gazdinstva (ta mapa je na stranici Mapa). Na
 * telefonu niža. Na mapi je samo zbir po mestu, bez podatka po licu.
 */
export default function MapaNaslovne({ mesta }: { mesta: MestoNaMapi[] }) {
  const ts = useTranslations("sistem");
  const [siroko, setSiroko] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setSiroko(mq.matches);
    const promena = (e: MediaQueryListEvent) => setSiroko(e.matches);
    mq.addEventListener("change", promena);
    return () => mq.removeEventListener("change", promena);
  }, []);
  const tekstovi = useMemo(
    () => ({ korisnika: (n: number) => ts("lok_mapa_korisnika", { n }), uvecaj: ts("lok_mapa_uvecaj") }),
    [ts],
  );
  return (
    <MapaKorisnika key={siroko ? "s" : "u"} mesta={mesta} tekstovi={tekstovi} visina={siroko ? 400 : 260} />
  );
}
