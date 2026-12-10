"use client";

/**
 * „Pozovi" uz broj telefona na tuđem profilu (odluka vlasnika 10.12.2026): dodir otvara
 * izbor — prvo telefon, pa Viber, pa WhatsApp. Na telefonu izbor izlazi sa dna ekrana,
 * na računaru stoji na sredini. Dugme postoji samo kad je server poslao broj (vlasnik
 * profila ga je otvorio, posmatrač vidi pun profil); klikovi se ne beleže.
 */
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { vezePoziva } from "@/lib/telefon-pravila";
import { klaseDugmeta } from "@/components/ui/Dugme";

export default function PozoviMeni({ telefon }: { telefon: string }) {
  const t = useTranslations("profil");
  const tc = useTranslations("common");
  const prozor = useRef<HTMLDialogElement>(null);
  const veze = vezePoziva(telefon);
  if (!veze) return null;

  const stavka =
    "flex min-h-14 w-full items-center gap-3 rounded-kontrola px-4 text-base font-semibold text-kolo-text hover:bg-kolo-bg";

  return (
    <>
      {/* Dugme je sam broj sa ikonicom telefona (pregled specijaliste 10.12.2026): jedna meta
          umesto broja i odvojenog „Pozovi", pa ništa ne štrči. */}
      <button
        type="button"
        onClick={() => prozor.current?.showModal()}
        aria-label={`${t("pozovi")} ${telefon}`}
        className="inline-flex w-full items-center justify-center gap-2 min-h-11 px-3 rounded-kontrola border border-kolo-green-200 bg-kolo-green-50 text-sm font-semibold text-kolo-green-800 hover:bg-kolo-green-100"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 fill-current">
          <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
        </svg>
        <span className="truncate">{telefon}</span>
      </button>
      <dialog
        ref={prozor}
        onClick={(e) => {
          if (e.target === e.currentTarget) prozor.current?.close();
        }}
        aria-label={t("pozovi")}
        className="mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-kolo-surface p-3 backdrop:bg-black/50 sm:m-auto sm:max-w-sm sm:rounded-kartica"
      >
        <p className="px-4 pt-2 pb-1 text-sm text-kolo-muted">{telefon}</p>
        <a href={veze.telefon} className={stavka} onClick={() => prozor.current?.close()}>
          <span aria-hidden="true">📞</span>
          {t("pozovi_telefon")}
        </a>
        <a href={veze.viber} className={stavka} onClick={() => prozor.current?.close()}>
          <span aria-hidden="true">💬</span>
          Viber
        </a>
        <a href={veze.whatsapp} target="_blank" rel="noopener noreferrer" className={stavka} onClick={() => prozor.current?.close()}>
          <span aria-hidden="true">💬</span>
          WhatsApp
        </a>
        <p className="px-4 pb-2 text-xs text-kolo-muted">{t("pozovi_napomena")}</p>
        <button
          type="button"
          onClick={() => prozor.current?.close()}
          className={klaseDugmeta({ varijanta: "sekundarno", punaSirina: true }) + " mt-1"}
        >
          {tc("odustani")}
        </button>
      </dialog>
    </>
  );
}
