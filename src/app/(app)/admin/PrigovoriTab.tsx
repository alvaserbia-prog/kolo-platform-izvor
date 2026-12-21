"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import type { PrigovorItem } from "./admin-tipovi";

// ── Prigovori tab ────────────────────────────────────────────────────────────

const prigovorTipLabel = (t: ReturnType<typeof useTranslations<"admin">>): Record<string, string> => ({
  RAZMENA: t("prigovori_tip_razmena"),
  NABAVKA: t("prigovori_tip_nabavka"),
  VAUCER: t("prigovori_tip_vaucer"),
  VERIFIKACIJA: t("prigovori_tip_verifikacija"),
  SUSPENZIJA: t("prigovori_tip_suspenzija"),
  PROGRAM: t("prigovori_tip_program"),
  OGLAS: t("prigovori_tip_oglas"),
  PODACI: t("prigovori_tip_podaci"),
  POTVRDA: t("prigovori_tip_potvrda"),
  RODITELJSTVO: t("prigovori_tip_roditeljstvo"),
  GAZDINSTVO: t("prigovori_tip_gazdinstvo"),
  VISESTRUKI_NALOG: t("prigovori_tip_visestruki"),
  OSTALO: t("prigovori_tip_ostalo"),
});

export default function PrigovoriTab({ prigovori, onDone }: { prigovori: PrigovorItem[]; onDone: () => void }) {
  const t = useTranslations("admin");
  if (prigovori.length === 0) {
    return <div className={klaseKartice({ padding: "nema" })}><PraznoStanje naslov={t("prigovori_nema")} /></div>;
  }
  return (
    <div className="space-y-3">
      {prigovori.map((p) => <PrigovorKartica key={p.id} p={p} onDone={onDone} />)}
    </div>
  );
}

function PrigovorKartica({ p, onDone }: { p: PrigovorItem; onDone: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [odgovor, setOdgovor] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<{ text: string; ok: boolean } | null>(null);

  // `ispravi` uz usvojen prigovor na deo iz nabavke otklanja poništenje zapisa
  // (nabavke čl. 35). Prigovor na PREPIS se ovde NE rešava dugmetom —
  // o njemu se odlučuje u tabu Razmene, koji zatvara i prigovor uz sebe.
  async function posalji(status: "RESENO" | "ODBIJENO" | "U_OBRADI", ispravi = false) {
    setLoading(ispravi ? "ISPRAVKA" : status);
    const res = await fetch(`/api/admin/prigovori/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, odgovor: odgovor.trim(), ispravi }),
    });
    const data = await res.json();
    setLoading(null);
    if (res.ok) {
      setPoruka({ text: t("prigovori_poslato_msg"), ok: true });
      setTimeout(onDone, 1200);
    } else {
      setPoruka({ text: data.error ?? t("greska_generalna"), ok: false });
    }
  }

  return (
    <div className={`${klaseKartice()} space-y-3`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-kolo-info-light text-kolo-info">{prigovorTipLabel(t)[p.tipOdluke] ?? p.tipOdluke}</span>
          {p.status === "U_OBRADI" && <span className="text-xs px-2 py-0.5 rounded bg-kolo-gold-100 text-kolo-gold-700">{t("prigovori_status_u_obradi")}</span>}
        </div>
        <p className="font-semibold text-kolo-text text-sm">{p.pseudonim}</p>
        <p className="text-sm text-kolo-muted mt-1 whitespace-pre-wrap">{p.opis}</p>
        <p className="text-xs text-kolo-muted mt-1">{new Date(p.createdAt).toLocaleDateString(intlTag(locale), { day: "numeric", month: "long", year: "numeric" })}</p>
      </div>
      <textarea value={odgovor} onChange={(e) => setOdgovor(e.target.value)} rows={2}
        placeholder={t("prigovori_odgovor_placeholder")} aria-label={t("prigovori_odgovor_placeholder")}
        className={KLASE_UNOSA + " resize-none"} />
      {!poruka && p.tipOdluke === "NABAVKA" && p.predmetId && (
        <button onClick={() => posalji("RESENO", true)} disabled={loading !== null || odgovor.trim().length < 10}
          className={klaseDugmeta({ punaSirina: true })}>
          {loading === "ISPRAVKA" ? "..." : t("prigovori_ispravi")}
        </button>
      )}
      {!poruka && (
        <div className="flex gap-2">
          <button onClick={() => posalji("RESENO")} disabled={loading !== null}
            className={klaseDugmeta() + " flex-1"}>
            {loading === "RESENO" ? "..." : t("prigovori_resi")}
          </button>
          <button onClick={() => posalji("ODBIJENO")} disabled={loading !== null}
            className={klaseDugmeta({ varijanta: "opasno", velicina: "md" }) + " flex-1"}>
            {loading === "ODBIJENO" ? "..." : t("krug_odbij")}
          </button>
          {p.status !== "U_OBRADI" && (
            <button onClick={() => posalji("U_OBRADI")} disabled={loading !== null}
              className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}>
              {loading === "U_OBRADI" ? "..." : t("prigovori_u_obradu")}
            </button>
          )}
        </div>
      )}
      {poruka && <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.text}</Obavestenje>}
    </div>
  );
}
