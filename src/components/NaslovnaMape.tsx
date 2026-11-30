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
export default function NaslovnaMape({ mesta, tacke }: { mesta: MestoNaMapi[]; tacke: TackaMape[] }) {
  const t = useTranslations("landing");
  const ts = useTranslations("sistem");
  const [prikaz, setPrikaz] = useState<Prikaz>(mesta.length > 0 ? "KORISNICI" : "GAZDINSTVA");
  const tekstovi = useMemo(
    () => ({ korisnika: (n: number) => ts("lok_mapa_korisnika", { n }), uvecaj: ts("lok_mapa_uvecaj") }),
    [ts],
  );
  return (
    <div className="space-y-3">
      <Segmenti
        oznaka={t("mape_oznaka")}
        opcije={[
          { vrednost: "KORISNICI" as Prikaz, oznaka: t("mape_gde_smo") },
          { vrednost: "GAZDINSTVA" as Prikaz, oznaka: t("mape_gazdinstva_firme") },
        ]}
        vrednost={prikaz}
        onPromena={setPrikaz}
      />
      {prikaz === "KORISNICI" ? (
        <>
          <p className="text-sm text-kolo-muted">{t("mape_gde_smo_opis")}</p>
          <MapaKorisnika mesta={mesta} tekstovi={tekstovi} />
        </>
      ) : (
        <>
          <p className="text-sm text-kolo-muted">{t("mape_gazdinstva_opis")}</p>
          <MapaZajednicka tacke={tacke} prijavljen={false} />
        </>
      )}
    </div>
  );
}
