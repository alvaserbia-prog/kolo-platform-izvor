"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";

type Razmena = { id: string; pseudonim: string };

/**
 * „Razmenili ste" — na stranici Poznanstva (ruta `/verifikacija`), sidro `#razmene`
 * (Pravilnik o dokazu stvarnosti čl. 5 st. 1 t. 1 i st. 5; set 5.2.3).
 *
 * `pocetni` stiže sa stranom, da se kartica ne pojavi naknadno. Član Kola vidi goste Kola sa kojima je razmenio. Prazan spisak se ne crta.
 *
 * 🔴 Razmena nikoga ne potvrđuje: svaka osoba se označava posebno, uz izjavu da se
 * član Kola sa njom sreo pri razmeni. Svaka označena osoba je posebna potvrda gosta
 * Kola — ulazi u dnevni tempo i u nadzor, bez POEN-a.
 */
export default function SpisakRazmena({ pocetni }: { pocetni: Razmena[] | null }) {
  const t = useTranslations("verifikacija");
  const [lista, setLista] = useState<Razmena[] | null>(pocetni);
  const [znam, setZnam] = useState<Record<string, boolean>>({});
  const [radi, setRadi] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<{ tekst: string; greska: boolean } | null>(null);

  const ucitaj = useCallback(async () => {
    try {
      const res = await fetch("/api/verifikacija/razmene", { cache: "no-store" });
      if (!res.ok) throw new Error();
      setLista((await res.json()).razmene ?? []);
    } catch {
      setLista((pre) => pre ?? []);
    }
  }, []);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  async function potvrdi(p: Razmena) {
    setPoruka(null);
    if (!znam[p.id]) {
      setPoruka({ tekst: t("razmene_fali_izjava"), greska: true });
      return;
    }
    setRadi(p.id);
    try {
      const res = await fetch("/api/verifikacija/razmene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: p.id, izjavaSusreta: true }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? t("razmene_greska"));
      setPoruka({ tekst: t("razmene_uspeh", { pseudonim: p.pseudonim }), greska: false });
      await ucitaj();
    } catch (e) {
      setPoruka({ tekst: e instanceof Error ? e.message : t("razmene_greska"), greska: true });
    } finally {
      setRadi(null);
    }
  }

  if (!lista || lista.length === 0) return poruka ? <Obavestenje vrsta={poruka.greska ? "greska" : "uspeh"}>{poruka.tekst}</Obavestenje> : null;

  return (
    <Kartica as="section" id="razmene" padding="lg" className="scroll-mt-20">
      <NaslovSekcije opis={t("razmene_opis")}>{t("razmene_naslov")}</NaslovSekcije>
      <ul className="mt-3 space-y-3">
        {lista.map((p) => (
          <li key={p.id} className="rounded-kontrola bg-kolo-bg p-4">
            <p className="text-sm text-kolo-text">
              <span className="font-semibold">@{p.pseudonim}</span>
            </p>
            <label className="mt-2 flex items-start gap-2 text-sm text-kolo-text">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={!!znam[p.id]}
                onChange={(e) => setZnam((z) => ({ ...z, [p.id]: e.target.checked }))}
              />
              <span>{t("razmene_izjava", { pseudonim: p.pseudonim })}</span>
            </label>
            <Dugme disabled={radi !== null} onClick={() => potvrdi(p)} className="mt-3">
              {t("razmene_dugme")}
            </Dugme>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-kolo-muted">{t("razmene_napomena")}</p>
      {poruka && (
        <Obavestenje vrsta={poruka.greska ? "greska" : "uspeh"} className="mt-2">{poruka.tekst}</Obavestenje>
      )}
    </Kartica>
  );
}
