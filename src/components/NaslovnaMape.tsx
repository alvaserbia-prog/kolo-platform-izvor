"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import Segmenti from "@/components/ui/Segmenti";
import MapaZajednicka from "@/app/gazdinstva/MapaZajednicka";
import type { MestoNaMapi } from "@/lib/mapa-korisnika-pravila";
import type { TackaMape } from "@/lib/mapa-pravila";

const MapaKorisnika = dynamic(() => import("@/components/MapaKorisnika"), { ssr: false });

type Prikaz = "KORISNICI" | "GAZDINSTVA";

/**
 * Mape Kola na naslovnoj (odluka vlasnika 30.11.2026): „Korisnici" — broj korisnika po
 * mestu (isti zbir kao na `/sistem` → Lokacije, bez dece), i „Firme i gazdinstva" —
 * ista mapa kao `/mapa`. Na mapi korisnika je samo zbir po mestu, bez podatka po licu.
 */
/** Tekstovi stižu sa servera: namespace `landing` se ne šalje pregledaču (`SERVER_ONLY_NS` u `layout.tsx`). */
export type TekstNaslovnihMapa = {
  oznaka: string;
  korisnici: string;
  firme: string;
  korisniciOpis: string;
  firmeOpis: string;
};

export default function NaslovnaMape({
  mesta,
  tacke,
  tekst,
}: {
  mesta: MestoNaMapi[];
  tacke: TackaMape[];
  tekst: TekstNaslovnihMapa;
}) {
  const ts = useTranslations("sistem");
  const [prikaz, setPrikaz] = useState<Prikaz>(mesta.length > 0 ? "KORISNICI" : "GAZDINSTVA");
  const tekstovi = useMemo(
    () => ({ korisnika: (n: number) => ts("lok_mapa_korisnika", { n }), uvecaj: ts("lok_mapa_uvecaj") }),
    [ts],
  );
  return (
    <div className="space-y-3">
      {/* Na telefonu dugmad zauzimaju ceo red, na računaru najviše 28rem. */}
      <div className="sm:max-w-md">
      <Segmenti
        punaSirina
        oznaka={tekst.oznaka}
        opcije={[
          { vrednost: "KORISNICI" as Prikaz, oznaka: tekst.korisnici },
          { vrednost: "GAZDINSTVA" as Prikaz, oznaka: tekst.firme },
        ]}
        vrednost={prikaz}
        onPromena={setPrikaz}
      />
      </div>
      {prikaz === "KORISNICI" ? (
        <>
          <p className="text-sm text-kolo-muted">{tekst.korisniciOpis}</p>
          <MapaKorisnika mesta={mesta} tekstovi={tekstovi} />
        </>
      ) : (
        <>
          <p className="text-sm text-kolo-muted">{tekst.firmeOpis}</p>
          <MapaZajednicka tacke={tacke} prijavljen={false} />
        </>
      )}
    </div>
  );
}
