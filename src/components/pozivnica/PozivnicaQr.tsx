"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

// QR se crta tek kad ga čovek otvori (isti paket kao „Moj kod").
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

/**
 * QR linka pozivnice na strani Poznanstva, kao mali link (odluka vlasnika 22.12.2026):
 * za čoveka koji stoji pored tebe. Poziva se iz menija i sa Početne (`usePozovi`).
 * Sidro `#pozivnica` ostaje zbog starih linkova.
 */
export default function PozivnicaQr({ kod }: { kod: string }) {
  const t = useTranslations("pozivnica");
  const [otvoren, setOtvoren] = useState(false);

  return (
    <div id="pozivnica" className="scroll-mt-20">
      <button
        type="button"
        onClick={() => setOtvoren((v) => !v)}
        aria-expanded={otvoren}
        className="min-h-11 text-sm font-medium text-kolo-green-700 underline underline-offset-2"
      >
        {t("dugme_qr")}
      </button>
      {otvoren && (
        <div className="mt-2 flex flex-col items-center gap-2">
          <div className="rounded-kontrola bg-white p-3">
            <QRCodeSVG value={`${window.location.origin}/pozivnica/${kod}`} size={200} />
          </div>
          <p className="text-center text-sm text-kolo-muted">{t("qr_napomena")}</p>
        </div>
      )}
    </div>
  );
}
