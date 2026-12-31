"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import { MAKS_POTVRDA } from "@/lib/potvrde-dnevno-pravila";

type Red = { pozvaniId: string; pseudonim: string; mesto: string | null; datum: string };
type Uspeh = { pseudonim: string; vrsta: string | null; upozorenje: number | null; verifikacijaId: string };

/**
 * „Stigli preko tvoje pozivnice" na strani Poznanstva (stavka 456, sidro
 * `#pozivnica-stigli`). Prikazuje se samo kad ima nekoga: oni koji su otvorili nalog
 * preko pozivnice i rekli „Poznajemo se". `pocetni` stiže sa stranom, da se kartica ne pojavi naknadno.
 *
 * 🔴 Ništa automatski: upis traži izjavu uz kućicu (isti tekst kao uz kod) i ide kroz
 * isti servis verifikacije — vrsta po statusu, dnevni tempo, nadzor, POEN po čl. 19.
 * Kod se ne unosi i način se ne bira (uvek lično).
 */
export default function StigliPrekoPozivnice({ uvodjenje, pocetni }: { uvodjenje: boolean; pocetni: Red[] | null }) {
  const t = useTranslations("pozivnica");
  const tv = useTranslations("verifikacija");
  const tc = useTranslations("common");
  const router = useRouter();
  const [lista, setLista] = useState<Red[] | null>(pocetni);
  const [znam, setZnam] = useState<Record<string, boolean>>({});
  const [radi, setRadi] = useState<string | null>(null);
  const [greska, setGreska] = useState<string | null>(null);
  const [sklonjeno, setSklonjeno] = useState(false);
  const [uspeh, setUspeh] = useState<Uspeh | null>(null);
  const [oznaka, setOznaka] = useState("");
  const [oznakaSacuvana, setOznakaSacuvana] = useState(false);

  const ucitaj = useCallback(async () => {
    try {
      const res = await fetch("/api/pozivnica/stigli", { cache: "no-store" });
      if (!res.ok) throw new Error();
      setLista((await res.json()).stigli ?? []);
    } catch {
      setLista((pre) => pre ?? []);
    }
  }, []);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  async function odgovori(r: Red, odgovor: "POZNAJEMO_SE" | "NE_POZNAJEM") {
    setGreska(null);
    setSklonjeno(false);
    if (odgovor === "POZNAJEMO_SE" && !znam[r.pozvaniId]) {
      setGreska(tv("vn_potvrdi_obavezno"));
      return;
    }
    setRadi(r.pozvaniId);
    try {
      const res = await fetch("/api/pozivnica/stigli", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pozvaniId: r.pozvaniId, odgovor, potvrdaPoznavanja: odgovor === "POZNAJEMO_SE" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? t("greska"));
      if (odgovor === "NE_POZNAJEM") {
        setSklonjeno(true);
      } else {
        setUspeh({
          pseudonim: data.verifikovaniPseudonim ?? r.pseudonim,
          vrsta: typeof data.vrsta === "string" ? data.vrsta : null,
          upozorenje: typeof data.upozorenjeDnevno === "number" ? data.upozorenjeDnevno : null,
          verifikacijaId: data.verifikacijaId,
        });
        router.refresh();
      }
      await ucitaj();
    } catch (e) {
      setGreska(e instanceof Error ? e.message : t("greska"));
    } finally {
      setRadi(null);
    }
  }

  async function sacuvajOznaku() {
    if (!uspeh) return;
    const res = await fetch("/api/verifikacija/oznaka", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verifikacijaId: uspeh.verifikacijaId, oznaka }),
    }).catch(() => null);
    if (res?.ok) setOznakaSacuvana(true);
    else setGreska(t("greska"));
  }

  const imaRedova = !!lista && lista.length > 0;
  if (!imaRedova && !uspeh && !sklonjeno) return null;

  return (
    <Kartica as="section" id="pozivnica-stigli" padding="lg" className="scroll-mt-20">
      <NaslovSekcije opis={imaRedova ? t("stigli_tekst") : undefined}>{t("stigli_naslov")}</NaslovSekcije>

      {uspeh && (
        <Obavestenje vrsta="uspeh" className="mt-3">
          <span className="font-semibold">@{uspeh.pseudonim}</span>{" "}
          {uspeh.vrsta === "UVODJENJE" ? tv("vn_uspeh_opis_uvodjenje") : tv("vn_uspeh_opis")}
          {uspeh.upozorenje !== null && (
            <span className="mt-2 block">{tv(uvodjenje ? "vn_upozorenje_posle_uvodjenje" : "vn_upozorenje_posle", { redni: uspeh.upozorenje, maks: MAKS_POTVRDA })}</span>
          )}
        </Obavestenje>
      )}
      {uspeh && !oznakaSacuvana && (
        <div className="mt-3">
          <label htmlFor="pozivnica-oznaka" className="mb-1 block text-sm font-medium text-kolo-text">{tv("vn_label_oznaka")}</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="pozivnica-oznaka"
              type="text"
              value={oznaka}
              onChange={(e) => setOznaka(e.target.value)}
              maxLength={80}
              placeholder={tv("vn_ph_oznaka")}
              className={KLASE_UNOSA}
            />
            <Dugme varijanta="sekundarno" onClick={sacuvajOznaku} disabled={!oznaka.trim()}>{tc("sacuvaj")}</Dugme>
          </div>
          <p className="mt-1 text-xs text-kolo-muted">{tv("vn_oznaka_napomena")}</p>
        </div>
      )}
      {sklonjeno && <Obavestenje vrsta="info" className="mt-3">{t("stigli_sklonjeno")}</Obavestenje>}

      {imaRedova && (
        <ul className="mt-3 space-y-3">
          {lista!.map((r) => (
            <li key={r.pozvaniId} className="rounded-kontrola bg-kolo-bg p-4">
              <p className="text-sm text-kolo-text">
                <span className="font-semibold">@{r.pseudonim}</span>
                {r.mesto && <span className="text-kolo-muted"> · {r.mesto}</span>}
                <span className="text-kolo-muted"> · {new Date(r.datum).toLocaleDateString("sr-RS")}</span>
              </p>
              <label className="mt-2 flex items-start gap-2 text-sm text-kolo-text">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={!!znam[r.pozvaniId]}
                  onChange={(e) => setZnam((z) => ({ ...z, [r.pozvaniId]: e.target.checked }))}
                />
                <span>{uvodjenje ? tv("vn_potvrda_uvodjenje") : tv("vn_potvrda")}</span>
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <Dugme disabled={radi !== null} onClick={() => odgovori(r, "POZNAJEMO_SE")}>
                  {uvodjenje ? t("stigli_dugme_uvedi") : t("stigli_dugme_poznajemo")}
                </Dugme>
                <Dugme varijanta="sekundarno" disabled={radi !== null} onClick={() => odgovori(r, "NE_POZNAJEM")}>
                  {t("stigli_dugme_ne")}
                </Dugme>
              </div>
            </li>
          ))}
        </ul>
      )}
      {greska && <Obavestenje vrsta="greska" className="mt-3">{greska}</Obavestenje>}
    </Kartica>
  );
}
