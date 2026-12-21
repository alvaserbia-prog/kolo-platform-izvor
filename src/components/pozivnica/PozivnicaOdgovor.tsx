"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";

/**
 * Pitanje pozvanom (stavka 462): „Pozivnica od @…", sa „Poznajemo se" i „Ne poznajem ovu
 * osobu". Stoji kao prvi ekran vodiča, na vrhu strane „Uđi u Kolo" dok pozvani nije
 * odgovorio i na strani linka kad ga otvori prijavljen kandidat Kola.
 *
 * „Poznajemo se" je pristanak pozvanog (dokaz stvarnosti čl. 15 st. 4): tek tada pozivalac
 * dobija obaveštenje i vidi nadimak i mesto. „Ne poznajem" briše pozivnicu; pozivalac ne
 * saznaje ništa.
 */
export default function PozivnicaOdgovor({
  pseudonim,
  odgovoreno = false,
  naslovKao = "h2",
  onOdgovor,
}: {
  pseudonim: string;
  /** Pozvani je već rekao „Poznajemo se" — prikazuje se potvrda, bez dugmadi. */
  odgovoreno?: boolean;
  naslovKao?: "h1" | "h2";
  onOdgovor?: (odgovor: "POZNAJEMO_SE" | "NE_POZNAJEM") => void;
}) {
  const t = useTranslations("pozivnica");
  const [stanje, setStanje] = useState<"pitanje" | "zapisano">(odgovoreno ? "zapisano" : "pitanje");
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const Naslov = naslovKao;

  async function odgovori(odgovor: "POZNAJEMO_SE" | "NE_POZNAJEM") {
    setGreska(null);
    setRadi(true);
    try {
      const res = await fetch("/api/pozivnica/odgovor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ odgovor }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? t("greska"));
      if (odgovor === "POZNAJEMO_SE") setStanje("zapisano");
      onOdgovor?.(odgovor);
    } catch (e) {
      setGreska(e instanceof Error ? e.message : t("greska"));
    } finally {
      setRadi(false);
    }
  }

  return (
    <div>
      <Naslov className={naslovKao === "h1" ? "kolo-naslov" : "text-base font-semibold text-kolo-text"}>
        {t("vodic_naslov", { pseudonim })}
      </Naslov>
      <p className="mt-3 text-sm leading-relaxed text-kolo-text">{t("vodic_tekst", { pseudonim })}</p>
      {stanje === "pitanje" ? (
        <>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Dugme disabled={radi} onClick={() => odgovori("POZNAJEMO_SE")} className="w-full sm:w-auto">
              {t("vodic_poznajemo")}
            </Dugme>
            <Dugme varijanta="sekundarno" disabled={radi} onClick={() => odgovori("NE_POZNAJEM")} className="w-full sm:w-auto">
              {t("vodic_ne")}
            </Dugme>
          </div>
          <p className="mt-2 text-xs text-kolo-muted">{t("vodic_napomena", { pseudonim })}</p>
        </>
      ) : (
        <Obavestenje vrsta="uspeh" className="mt-4">{t("vodic_zapisano", { pseudonim })}</Obavestenje>
      )}
      {greska && <Obavestenje vrsta="greska" className="mt-3">{greska}</Obavestenje>}
    </div>
  );
}
