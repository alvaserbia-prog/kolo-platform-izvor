"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MAX_MESTA_PREDAJE } from "@/lib/mesta-pravila";
import MestoIAdresa, { PRAZNO_MESTO, type MestoUnos } from "./MestoIAdresa";
import Dugme from "@/components/ui/Dugme";

/**
 * Mesta predaje, odnosno pružanja (donacije čl. 28 st. 2 t. 4). Prvo mesto polazi od adrese iz
 * upisa i stoji u jednom redu sa „promeni“; dodatno mesto ima ista polja kao upis, sa tačkom koja
 * se traži sama (odluka vlasnika 24.12.2026).
 */
export default function MestaPredajePolja({
  mesta,
  onChange,
  greske = {},
}: {
  mesta: MestoUnos[];
  onChange: (m: MestoUnos[]) => void;
  /** Ključevi `mesto0`, `adresa0`, `mesto1`… */
  greske?: Record<string, string>;
}) {
  const t = useTranslations("postaniPokrovitelj");
  const [menjaPrvo, setMenjaPrvo] = useState(!mesta[0]?.mesto || !mesta[0]?.adresa);
  const zatvoreno = !menjaPrvo && !greske.mesto0 && !greske.adresa0;

  return (
    <div className="space-y-4">
      {mesta.map((m, i) =>
        i === 0 && zatvoreno ? (
          <p key={0} className="text-sm text-kolo-text">
            {t("dobra_predaja", { adresa: m.adresa, mesto: m.mesto })} ·{" "}
            <button type="button" onClick={() => setMenjaPrvo(true)} className="min-h-9 font-medium text-kolo-green-700 underline">{t("promeni")}</button>
          </p>
        ) : (
          <div key={i} className={`space-y-2 ${i > 0 ? "border-t border-kolo-border pt-4" : ""}`}>
            <MestoIAdresa
              vrednost={m}
              onChange={(novo) => onChange(mesta.map((x, j) => (j === i ? novo : x)))}
              oznakaAdrese={t("dobra_adresa_label")}
              greske={{ mesto: greske[`mesto${i}`], adresa: greske[`adresa${i}`] }}
            />
            {i > 0 && (
              <Dugme varijanta="tiho" velicina="sm" onClick={() => onChange(mesta.filter((_, j) => j !== i))}>
                {t("dobra_ukloni_mesto")}
              </Dugme>
            )}
          </div>
        ),
      )}
      {mesta.length < MAX_MESTA_PREDAJE && (
        <Dugme varijanta="sekundarno" velicina="sm" onClick={() => onChange([...mesta, PRAZNO_MESTO])}>
          {t("dobra_dodaj_mesto")}
        </Dugme>
      )}
    </div>
  );
}
