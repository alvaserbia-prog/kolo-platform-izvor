"use client";

/**
 * Slika na tuđem profilu (redizajn 09.12.2026, odluka vlasnika): klik otvara sliku
 * uvećanu preko ekrana. Zatvara se dugmetom „Zatvori", dodirom van slike ili tasterom
 * Escape (`<dialog>` to daje sam, uz fokus u prozoru). Bez fotografije stoje inicijali i
 * ništa se ne otvara.
 */
import { useRef } from "react";
import { useTranslations } from "next-intl";

export default function SlikaProfila({
  src,
  pseudonim,
  className = "",
}: {
  src: string | null;
  pseudonim: string;
  className?: string;
}) {
  const t = useTranslations("profil");
  const tc = useTranslations("common");
  const prozor = useRef<HTMLDialogElement>(null);

  if (!src) {
    return (
      <div
        aria-hidden
        className={`rounded-full bg-kolo-green-100 flex items-center justify-center border-2 border-kolo-border ${className}`}
      >
        <span className="text-2xl md:text-4xl font-bold text-kolo-green-700">{pseudonim.slice(0, 2).toUpperCase()}</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => prozor.current?.showModal()}
        aria-label={t("slika_uvecaj")}
        className={`overflow-hidden rounded-full border-2 border-kolo-border cursor-zoom-in focus-visible:outline-2 focus-visible:outline-kolo-green-700 ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={pseudonim} className="size-full object-cover" />
      </button>
      <dialog
        ref={prozor}
        onClick={(e) => {
          // Dodir na pozadinu (sam <dialog>, ne slika ni dugme) zatvara prozor.
          if (e.target === e.currentTarget) prozor.current?.close();
        }}
        className="m-auto max-w-none bg-transparent p-0 backdrop:bg-black/80"
      >
        <div className="flex flex-col items-center gap-3 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={pseudonim}
            className="w-[min(88vw,32rem)] max-h-[78vh] rounded-kartica object-contain bg-kolo-surface"
          />
          <button
            type="button"
            onClick={() => prozor.current?.close()}
            className="min-h-11 rounded-kontrola bg-kolo-surface px-6 text-sm font-semibold text-kolo-text"
          >
            {tc("zatvori")}
          </button>
        </div>
      </dialog>
    </>
  );
}
