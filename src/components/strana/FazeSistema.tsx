import { getTranslations } from "next-intl/server";
import { PRAG_PRVE_ZADRUGE } from "@/lib/zadruga-pravila";

/**
 * Crtež šest koraka razvoja sistema („Gde smo sada"), sa oznakom „tu smo" na drugom
 * koraku. Na računaru vodoravno (opis na prelazak mišem), na telefonu uspravno.
 * Do novog koncepta sajta (18.12.2026) bio je deo poglavlja „Ko stoji iza" na
 * „Kako funkcioniše"; sada stoji na „O nama".
 */
export default async function FazeSistema() {
  const t = await getTranslations("oNama");
  const faze = [1, 2, 3, 4, 5, 6].map((n) => ({
    r1: t(`faza${n}`),
    r2: t(`faza${n}b`),
    // Prag prve zadruge čita se iz pravila (pravilo 10).
    opis: n === 2 ? t("faza2_opis_prag", { prag: PRAG_PRVE_ZADRUGE }) : t(`faza${n}_opis`),
    prelaz: t(`faza${n}_prelaz`),
    aktivan: n === 2,
  }));

  return (
    <div className="relative">
      {/* Mobilni — vertikalni redosled */}
      <div className="md:hidden relative">
        <div className="absolute w-0.5 bg-kolo-border" style={{ top: "0.5rem", bottom: "0.5rem", left: "6px" }} />
        <div className="flex flex-col gap-3">
          {faze.map((faza) => (
            <div key={faza.r1 + faza.r2} className="relative flex items-start gap-3">
              <div className={`w-3.5 h-3.5 rounded-full border-2 relative z-10 shrink-0 mt-1 ${faza.aktivan ? "bg-kolo-green-700 border-kolo-green-700" : "bg-kolo-surface border-kolo-border"}`} />
              <div className="min-w-0">
                <p className={`text-sm leading-tight ${faza.aktivan ? "text-kolo-green-700 font-semibold" : "text-kolo-muted"}`}>
                  {faza.r1} {faza.r2}
                  {faza.aktivan && (
                    <span className="ml-2 text-[11px] font-bold text-kolo-green-700">{t("faza_tu_smo_mobilni")}</span>
                  )}
                </p>
                <p className="text-xs text-kolo-muted leading-relaxed mt-0.5">{faza.opis}</p>
                <p className="text-xs text-kolo-muted leading-relaxed mt-1">
                  <span className="font-semibold text-kolo-text">{t("faza_prelaz_oznaka")}</span> {faza.prelaz}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Desktop — horizontalni redosled */}
      <div className="hidden md:block relative pt-5">
        <div className="absolute h-0.5 bg-kolo-border" style={{ top: "calc(1.25rem + 6px)", left: "8.33%", right: "8.33%" }} />
        <div className="relative grid grid-cols-6">
          {faze.map((faza, i) => (
            <div key={faza.r1 + faza.r2} className="group relative flex flex-col items-center gap-1.5 px-1 cursor-help">
              {faza.aktivan && (
                <span className="absolute -top-5 text-[11px] font-bold text-kolo-green-700 whitespace-nowrap">
                  {t("faza_tu_smo_desktop")}
                </span>
              )}
              <div className={`w-3.5 h-3.5 rounded-full border-2 relative z-10 ${faza.aktivan ? "bg-kolo-green-700 border-kolo-green-700" : "bg-kolo-surface border-kolo-border"}`} />
              <p className={`text-[11px] leading-tight text-center ${faza.aktivan ? "text-kolo-green-700 font-semibold" : "text-kolo-muted"}`}>
                {faza.r1}<br />{faza.r2}
              </p>
              <span className={`pointer-events-none absolute top-full mt-2 ${i === 0 ? "left-0" : i === faze.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"} hidden group-hover:block w-56 z-50 rounded-xl bg-kolo-text text-white text-xs leading-relaxed font-normal text-left p-3 shadow-xl`}>
                {faza.opis}
                <span className="block mt-2">
                  <span className="font-semibold">{t("faza_prelaz_oznaka")}</span> {faza.prelaz}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
