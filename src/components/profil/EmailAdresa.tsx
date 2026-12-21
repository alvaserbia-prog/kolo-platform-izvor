"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import { KLASE_UNOSA } from "@/components/ui/Polje";

/**
 * Imejl adresa u profilu (Z3; odluka vlasnika 20.12.2026): da li je potvrđena, „Pošalji vezu
 * ponovo" i izmena adrese. Obaveštenja imejlom idu samo na potvrđenu adresu.
 */
export default function EmailAdresa() {
  const t = useTranslations("profil");
  const [stanje, setStanje] = useState<{ email: string | null; potvrdjena: boolean } | null>(null);
  const [menja, setMenja] = useState(false);
  const [nova, setNova] = useState("");
  const [poruka, setPoruka] = useState<{ vrsta: "uspeh" | "greska"; tekst: string } | null>(null);
  const [radi, setRadi] = useState(false);

  const ucitaj = () =>
    fetch("/api/profil/email").then((r) => (r.ok ? r.json() : null)).then(setStanje).catch(() => setStanje(null));
  useEffect(() => { void ucitaj(); }, []);

  async function posalji(metod: "POST" | "PATCH") {
    setRadi(true);
    setPoruka(null);
    const r = await fetch("/api/profil/email", {
      method: metod,
      headers: { "Content-Type": "application/json" },
      body: metod === "PATCH" ? JSON.stringify({ email: nova }) : undefined,
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(false);
    if (!r?.ok) {
      setPoruka({ vrsta: "greska", tekst: d?.error ?? t("email_adresa_greska") });
      return;
    }
    setPoruka({ vrsta: "uspeh", tekst: t("email_veza_poslata") });
    setMenja(false);
    setNova("");
    void ucitaj();
  }

  if (!stanje?.email) return null;
  return (
    <div className="mb-4 space-y-2 border-b border-kolo-border pb-4">
      <p className="text-sm text-kolo-text">
        <span className="font-semibold">{stanje.email}</span>{" "}
        <span className={stanje.potvrdjena ? "text-kolo-green-700" : "text-kolo-muted"}>
          · {stanje.potvrdjena ? t("email_potvrdjena") : t("email_nepotvrdjena")}
        </span>
      </p>
      {!stanje.potvrdjena && <p className="text-xs text-kolo-muted">{t("email_nepotvrdjena_opis")}</p>}
      <div className="flex flex-wrap gap-2">
        {!stanje.potvrdjena && (
          <Dugme varijanta="sekundarno" velicina="sm" disabled={radi} onClick={() => posalji("POST")}>
            {t("email_posalji_ponovo")}
          </Dugme>
        )}
        <Dugme varijanta="tiho" velicina="sm" onClick={() => setMenja((m) => !m)}>{t("email_izmeni")}</Dugme>
      </div>
      {menja && (
        <form
          onSubmit={(e) => { e.preventDefault(); void posalji("PATCH"); }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="email"
            className={KLASE_UNOSA}
            value={nova}
            onChange={(e) => setNova(e.target.value)}
            placeholder={t("email_nova_adresa")}
            aria-label={t("email_nova_adresa")}
            required
          />
          <Dugme type="submit" velicina="sm" disabled={radi}>{t("email_sacuvaj_adresu")}</Dugme>
        </form>
      )}
      {poruka && <Obavestenje vrsta={poruka.vrsta}>{poruka.tekst}</Obavestenje>}
    </div>
  );
}
