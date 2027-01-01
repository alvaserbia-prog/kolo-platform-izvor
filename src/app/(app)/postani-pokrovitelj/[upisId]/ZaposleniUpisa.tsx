"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { intlTag } from "@/lib/format";
import { dnevniTempo, MAKS_POTVRDA } from "@/lib/potvrde-dnevno-pravila";
import Pseudonim from "@/components/Pseudonim";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import { useDijalog } from "@/components/ui/Dijalog";

type Radnik = { id: string; pseudonim: string; dodatAt: string; potvrdjeno: number };

/**
 * Radnici koji očitavaju vaučere (donacije čl. 32 st. 3; odluka vlasnika 31.12.2026).
 *
 * Radnik je u Kolu. Ako nije, isti obrazac traži njegov kod: to je obična potvrda (dokaz
 * stvarnosti čl. 15), sa istom izjavom i istim prikazom dnevnog tempa (čl. 21 st. 2) kao na
 * strani „Poznanstva“. 🔴 Nadimci ovde su nadimci radnika, nikad imaoca vaučera.
 */
export default function ZaposleniUpisa({ upisId }: { upisId: string }) {
  const t = useTranslations("vauceri");
  const tp = useTranslations("verifikacija");
  const locale = useLocale();
  const [radnici, setRadnici] = useState<Radnik[]>([]);
  const [unos, setUnos] = useState("");
  /** Radnik koji nije u Kolu i broj potvrda koje je korisnik dao u poslednja 24 časa. */
  const [zaPotvrdu, setZaPotvrdu] = useState<{ pseudonim: string; potvrdaUProzoru: number } | null>(null);
  const [kod, setKod] = useState("");
  const [znam, setZnam] = useState(false);
  const [radi, setRadi] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<{ tekst: string; ok: boolean } | null>(null);
  const { dijalog, potvrdi } = useDijalog();
  const tempo = zaPotvrdu ? dnevniTempo(zaPotvrdu.potvrdaUProzoru) : null;

  const ucitaj = useCallback(async () => {
    const r = await fetch(`/api/vauceri/zaposleni?upisId=${encodeURIComponent(upisId)}`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setRadnici((await r.json()).zaposleni ?? []);
  }, [upisId]);
  useEffect(() => { void ucitaj(); }, [ucitaj]);

  const datum = (d: string) =>
    new Date(d).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "2-digit", year: "numeric" });

  function promeniUnos(v: string) {
    setUnos(v);
    setZaPotvrdu(null);
    setKod("");
    setZnam(false);
  }

  async function dodaj(e: React.FormEvent) {
    e.preventDefault();
    if (!unos.trim() || radi) return;
    setRadi("dodaj");
    setPoruka(null);
    const r = await fetch("/api/vauceri/zaposleni", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upisId, pseudonim: unos.trim(), ...(zaPotvrdu ? { kod, potvrdaPoznavanja: znam } : {}) }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(null);
    if (!r?.ok) {
      setPoruka({ tekst: d?.error ?? t("greska"), ok: false });
      return;
    }
    if (d.nijeUKolu) {
      setZaPotvrdu({ pseudonim: d.pseudonim, potvrdaUProzoru: d.potvrdaUProzoru });
      return;
    }
    promeniUnos("");
    const redni = d.upozorenjeDnevno;
    setPoruka({
      tekst: [t("radnik_dodat"), ...(typeof redni === "number" ? [tp("vn_upozorenje_posle", { redni, maks: MAKS_POTVRDA })] : [])].join(" "),
      ok: true,
    });
    await ucitaj();
  }

  async function ukloni(z: Radnik) {
    if (!(await potvrdi({ poruka: t("radnik_ukloni_pitanje", { nadimak: z.pseudonim }), opasno: true, dugme: t("radnik_ukloni") }))) return;
    setRadi(z.id);
    setPoruka(null);
    const r = await fetch(`/api/vauceri/zaposleni/${z.id}`, { method: "DELETE" }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(null);
    setPoruka(r?.ok ? { tekst: t("radnik_uklonjen"), ok: true } : { tekst: d?.error ?? t("greska"), ok: false });
    await ucitaj();
  }

  return (
    <Kartica as="section" className="space-y-3">
      {dijalog}
      <NaslovSekcije>{t("radnici_naslov")}</NaslovSekcije>
      {poruka && <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.tekst}</Obavestenje>}
      <form onSubmit={dodaj} className="space-y-3">
        <div className="flex gap-2">
          <input
            value={unos}
            onChange={(e) => promeniUnos(e.target.value)}
            placeholder={t("radnik_nadimak")}
            aria-label={t("radnik_nadimak")}
            className={`${KLASE_UNOSA} min-w-0 flex-1`}
          />
          {!zaPotvrdu && (
            <Dugme type="submit" className="min-h-11 shrink-0" disabled={radi === "dodaj" || !unos.trim()}>
              {t("radnik_dodaj")}
            </Dugme>
          )}
        </div>
        {zaPotvrdu && (
          <div className="space-y-3 rounded-kontrola bg-kolo-bg p-4">
            <p className="text-sm text-kolo-text">{t("radnik_nije_u_kolu", { nadimak: zaPotvrdu.pseudonim })}</p>
            {tempo?.upozorenje && (
              <p className="text-sm text-kolo-gold-700">{tp("vn_upozorenje_dnevno", { redni: tempo.sledeca, maks: MAKS_POTVRDA })}</p>
            )}
            <input
              value={kod}
              onChange={(e) => setKod(e.target.value)}
              inputMode="numeric"
              placeholder={t("radnik_kod")}
              aria-label={t("radnik_kod")}
              className={`${KLASE_UNOSA} font-mono tracking-wider`}
            />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={znam} onChange={(e) => setZnam(e.target.checked)} className="mt-0.5" />
              <span>{tp("vn_potvrda")}</span>
            </label>
            <Dugme type="submit" disabled={radi === "dodaj" || !znam || kod.replace(/\s/g, "").length < 6}>
              {t("radnik_potvrdi_i_dodaj")}
            </Dugme>
          </div>
        )}
      </form>
      {radnici.length > 0 && (
        <ul className="divide-y divide-kolo-border rounded-kontrola border border-kolo-border">
          {radnici.map((z) => (
            <li key={z.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <p className="min-w-0 text-sm text-kolo-muted">
                <span className="font-medium text-kolo-text"><Pseudonim>{z.pseudonim}</Pseudonim></span>
                {" · "}
                {t("radnik_stanje", { datum: datum(z.dodatAt), broj: z.potvrdjeno })}
              </p>
              <Dugme varijanta="opasno" velicina="sm" className="shrink-0" onClick={() => ukloni(z)} disabled={radi === z.id}>
                {t("radnik_ukloni")}
              </Dugme>
            </li>
          ))}
        </ul>
      )}
    </Kartica>
  );
}
