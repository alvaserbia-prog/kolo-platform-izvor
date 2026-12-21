"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import { klaseKartice } from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { useDijalog } from "@/components/ui/Dijalog";

type Prijava = {
  userId: string; pseudonim: string; imePrezime: string; telefon: string; mesto: string;
  cimeSeBavi: string; doprinos: string; zasto: string; createdAt: string;
};

/**
 * Prijave za Tim Kola (139): ime, telefon, mesto i odgovori. Vidi ih samo administratorski
 * tim (Politika čl. 30 st. 6). „Nije prihvaćena" briše prijavu sa svim podacima.
 */
export default function TimPrijaveSpisak() {
  const t = useTranslations("admin");
  const { dijalog, potvrdi } = useDijalog();
  const [prijave, setPrijave] = useState<Prijava[] | null>(null);
  const ucitaj = useCallback(async () => {
    const r = await fetch("/api/admin/tim-kola/prijave").catch(() => null);
    setPrijave(r?.ok ? await r.json() : []);
  }, []);
  useEffect(() => { void ucitaj(); }, [ucitaj]);

  async function ukloni(p: Prijava) {
    if (!(await potvrdi({ poruka: t("tim_prijava_ukloni_potvrda", { ko: p.pseudonim }), opasno: true, dugme: t("tim_prijava_ukloni") }))) return;
    await fetch(`/api/admin/tim-kola/prijave?userId=${encodeURIComponent(p.userId)}`, { method: "DELETE" }).catch(() => null);
    void ucitaj();
  }

  return (
    <section className="space-y-3">
      {dijalog}
      <NaslovSekcije nivo={3}>{t("tim_prijave_naslov")}</NaslovSekcije>
      {prijave === null ? null : prijave.length === 0 ? (
        <p className="text-sm text-kolo-muted">{t("tim_prijave_nema")}</p>
      ) : (
        prijave.map((p) => (
          <div key={p.userId} className={`${klaseKartice({ padding: "md" })} space-y-2 text-sm`}>
            <p className="font-semibold text-kolo-text">
              {p.imePrezime} · {p.telefon} · {p.mesto} <span className="font-normal text-kolo-muted">({p.pseudonim})</span>
            </p>
            <p><span className="text-kolo-muted">{t("tim_prijava_cime")}</span> {p.cimeSeBavi}</p>
            <p><span className="text-kolo-muted">{t("tim_prijava_doprinos")}</span> {p.doprinos}</p>
            <p><span className="text-kolo-muted">{t("tim_prijava_zasto")}</span> {p.zasto}</p>
            <Dugme varijanta="tiho" velicina="sm" onClick={() => ukloni(p)}>{t("tim_prijava_ukloni")}</Dugme>
          </div>
        ))
      )}
    </section>
  );
}
