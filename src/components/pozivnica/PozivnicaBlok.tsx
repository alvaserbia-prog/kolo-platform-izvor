"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";

// QR se crta tek kad ga čovek otvori (isti paket kao „Moj kod").
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

/**
 * Blok „Pozivnica" na strani Poznanstva (stavka 453), iznad „Poznajemo se".
 *
 * Čovek šalje sam, sa svog telefona (stavka 446): „Pošalji pozivnicu" otvara deljenje
 * telefona sa gotovom porukom (454) i linkom u novom redu; gde pregledač to ne ume,
 * link se kopira. Sajt u ovom delu ne beleži ništa — ne zna kome je link poslat.
 */
export default function PozivnicaBlok({ kod, id = "pozivnica" }: { kod: string; id?: string }) {
  const t = useTranslations("pozivnica");
  const [kopirano, setKopirano] = useState(false);
  const [qr, setQr] = useState(false);
  const [greska, setGreska] = useState(false);

  const link = () => `${window.location.origin}/pozivnica/${kod}`;

  async function kopiraj() {
    setGreska(false);
    try {
      await navigator.clipboard.writeText(link());
      setKopirano(true);
    } catch {
      setGreska(true);
    }
  }

  async function posalji() {
    const url = link();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ text: `${t("poruka")}\n${url}` });
        return;
      } catch (e) {
        // Čovek je odustao od deljenja — ništa se ne dešava.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    await kopiraj();
  }

  return (
    <Kartica as="section" id={id} padding="lg" className="scroll-mt-20">
      <NaslovSekcije>{t("blok_naslov")}</NaslovSekcije>
      <p className="mt-2 text-sm text-kolo-text">{t("blok_tekst")}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Dugme onClick={posalji} className="w-full sm:w-auto">{t("dugme_posalji")}</Dugme>
        <Dugme varijanta="sekundarno" onClick={kopiraj} className="w-full sm:w-auto">{t("dugme_kopiraj")}</Dugme>
        <Dugme varijanta="sekundarno" onClick={() => setQr((v) => !v)} className="w-full sm:w-auto">{t("dugme_qr")}</Dugme>
      </div>
      {kopirano && <Obavestenje vrsta="uspeh" className="mt-3">{t("kopirano")}</Obavestenje>}
      {greska && <Obavestenje vrsta="greska" className="mt-3">{t("greska")}</Obavestenje>}
      {qr && (
        <div className="mt-4 flex flex-col items-center gap-2">
          <div className="rounded-kontrola bg-white p-3">
            <QRCodeSVG value={link()} size={200} />
          </div>
          <p className="text-center text-sm text-kolo-muted">{t("qr_napomena")}</p>
        </div>
      )}
    </Kartica>
  );
}
