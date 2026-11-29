"use client";

import Segmenti from "@/components/ui/Segmenti";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import type { CenaTip } from "@/lib/cena-oglas";

// Izbor varijante cene (FIKSNA / RASPON / DOGOVOR) + odgovarajuća polja unosa.
// Stanje drži roditeljska forma; komponenta je čisto kontrolisana (controlled).
// `t` je next-intl prevodilac iz namespace-a "pijaca".
//
// 🔴 Polja su tekstualna sa `inputMode="numeric"`, NE brojčana (number): polje za
// broj je „1.500" predavalo kao 1,5, pa je oglas izlazio sa iznosom od jednog POEN-a.
// Tekst proverava i svodi na ceo broj `parsirajCenu` (tačka i razmak su razdvajači
// hiljada), a na telefonu se i dalje otvara tastatura sa ciframa.
export default function CenaUnos({
  cenaTip,
  setCenaTip,
  price,
  setPrice,
  cenaDo,
  setCenaDo,
  t,
  oznaka,
  greska,
  greskaPolje,
  idPolja,
  jedinica,
}: {
  cenaTip: CenaTip;
  setCenaTip: (v: CenaTip) => void;
  price: string;
  setPrice: (v: string) => void;
  cenaDo: string;
  setCenaDo: (v: string) => void;
  t: (key: string) => string;
  /** Oznaka iznad izbora (podrazumevano `cena_tip_label`). */
  oznaka?: string;
  /** Poruka greške ispod polja (već prevedena). */
  greska?: string;
  /** Koje polje greška obeležava; bez njega se obeležava prvo. */
  greskaPolje?: "price" | "cenaDo";
  /** Id prvog polja iznosa (gornji iznos raspona dobija `${idPolja}-do`), da forma može da ga fokusira. */
  idPolja?: string;
  /** Jedinica u desnom kraju polja za tačan iznos (npr. „POENA"); natpis, ne primer broja. */
  jedinica?: string;
}) {
  const tipovi: { val: CenaTip; label: string }[] = [
    { val: "FIKSNA", label: t("cena_tip_fiksna") },
    { val: "RASPON", label: t("cena_tip_raspon") },
    { val: "DOGOVOR", label: t("cena_tip_dogovor") },
  ];
  const naslov = oznaka ?? t("cena_tip_label");

  const inputCls = `${KLASE_UNOSA} tabular-nums aria-[invalid=true]:border-kolo-danger`;
  const greskaId = greska && idPolja ? `${idPolja}-greska` : undefined;
  const losDo = !!greska && greskaPolje === "cenaDo";
  const losOd = !!greska && !losDo;

  // Zajedničko za sva polja iznosa.
  const brojcano = {
    type: "text",
    inputMode: "numeric",
    autoComplete: "off",
    maxLength: 16,
  } as const;

  return (
    <div>
      <p className="block text-sm font-semibold text-kolo-muted mb-2">{naslov}</p>

      {/* Izbor varijante cene. Primer iznosa se u polje ne upisuje (odluka
          vlasnika 22.10.2026): „500" u praznom polju čitao se kao već zadata cena. */}
      <div className="mb-3">
        <Segmenti
          oznaka={naslov}
          vrednost={cenaTip}
          onPromena={setCenaTip}
          opcije={tipovi.map(({ val, label }) => ({ vrednost: val, oznaka: label }))}
          punaSirina
        />
      </div>

      {/* Polja zavise od izabrane varijante */}
      {cenaTip === "FIKSNA" && (
        <div className="relative">
          <input
            {...brojcano}
            id={idPolja}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-label={jedinica ? `${t("cena_tip_fiksna")} (${jedinica})` : t("cena_tip_fiksna")}
            aria-invalid={losOd || undefined}
            aria-describedby={greskaId}
            className={jedinica ? `${inputCls} pr-20` : inputCls}
          />
          {jedinica && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-kolo-muted">
              {jedinica}
            </span>
          )}
        </div>
      )}

      {cenaTip === "RASPON" && (
        <div className="flex items-center gap-2">
          <input
            {...brojcano}
            id={idPolja}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={t("cena_od")}
            aria-label={t("cena_od")}
            aria-invalid={losOd || undefined}
            aria-describedby={greskaId}
            className={inputCls}
          />
          <span className="text-kolo-muted">—</span>
          <input
            {...brojcano}
            id={idPolja ? `${idPolja}-do` : undefined}
            value={cenaDo}
            onChange={(e) => setCenaDo(e.target.value)}
            placeholder={t("cena_do")}
            aria-label={t("cena_do")}
            aria-invalid={losDo || undefined}
            aria-describedby={greskaId}
            className={inputCls}
          />
        </div>
      )}

      {cenaTip === "DOGOVOR" && (
        <p className="text-sm text-kolo-muted bg-kolo-bg rounded-xl px-4 py-3">{t("cena_dogovor_hint")}</p>
      )}

      {greska && cenaTip !== "DOGOVOR" && (
        <p id={greskaId} role="alert" className="mt-1 text-sm text-kolo-danger">{greska}</p>
      )}

      {/* Orijentir za iznos — bez broja: odnos izvodi učesnik, Fondacija ga ne
          objavljuje (Uslovi čl. 21). Skraćen na dve rečenice odlukom vlasnika
          29.11.2026; duži tekst ostaje u FAQ-u „Kako da odredim cenu u POENIMA?". */}
      {cenaTip !== "DOGOVOR" && (
        <p className="mt-2 text-xs text-kolo-muted leading-relaxed">{t("cena_iznos_hint")}</p>
      )}
    </div>
  );
}
