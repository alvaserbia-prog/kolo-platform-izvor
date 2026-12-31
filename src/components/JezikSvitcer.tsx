"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";

// Jezik/pismo se bira preko cookie-a (NEXT_LOCALE) + osvežavanja — bez URL prefiksa
// (projekat koristi ravno stablo ruta; request.ts чita cookie i učitava prevode,
// a ćirilica se izvodi transliteracijom iz "sr").
// Redosled: domaći jezici prvo, engleski poslednji (odluka vlasnika) — engleski
// je međunarodni rezervni izbor, ne jedan od jezika regiona.
const jezici = [
  { kod: "sr", ikona: "/flags/rs.svg", naziv: "Srpski — latinica", kratko: "SR" },
  { kod: "sr-Cyrl", ikona: "/flags/rs-grb.svg", naziv: "Српски — ћирилица", kratko: "СР" },
  { kod: "ru", ikona: "/flags/ru.svg", naziv: "Русский", kratko: "RU" },
  { kod: "hr", ikona: "/flags/hr.svg", naziv: "Hrvatski", kratko: "HR" },
  { kod: "hu", ikona: "/flags/hu.svg", naziv: "Magyar", kratko: "HU" },
  { kod: "bs", ikona: "/flags/ba.svg", naziv: "Bosanski", kratko: "BS" },
  { kod: "sk", ikona: "/flags/sk.svg", naziv: "Slovenčina", kratko: "SK" },
  { kod: "mk", ikona: "/flags/mk.svg", naziv: "Македонски", kratko: "MK" },
  { kod: "sl", ikona: "/flags/si.svg", naziv: "Slovenščina", kratko: "SL" },
  { kod: "cs", ikona: "/flags/cz.svg", naziv: "Čeština", kratko: "CS" },
  { kod: "el", ikona: "/flags/gr.svg", naziv: "Ελληνικά", kratko: "EL" },
  { kod: "de", ikona: "/flags/de.svg", naziv: "Deutsch", kratko: "DE" },
  { kod: "it", ikona: "/flags/it.svg", naziv: "Italiano", kratko: "IT" },
  { kod: "es", ikona: "/flags/es.svg", naziv: "Español", kratko: "ES" },
  { kod: "fr", ikona: "/flags/fr.svg", naziv: "Français", kratko: "FR" },
  { kod: "en", ikona: "/flags/gb.svg", naziv: "English", kratko: "EN" },
];

function promeniJezik(kod: string) {
  document.cookie = `NEXT_LOCALE=${kod}; path=/; max-age=31536000; SameSite=Lax`;
  // Prijavljenom korisniku trajno upiši izbor (notifikacije/email); gostu no-op.
  fetch("/api/profil/jezik", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jezik: kod }),
  }).catch(() => {});
  window.location.reload();
}

type Props = {
  className?: string;
  /** "tamna" = na zelenoj podlozi (app header, sidebar), "svetla" = na beloj (javni header). */
  tema?: "tamna" | "svetla";
  /** Panel se otvara nagore — za mesta gde switcher stoji na dnu (mobilni meni, drawer). */
  nagore?: boolean;
  /** Sa koje ivice dugmeta se spisak širi. "desno" kad switcher stoji uz desnu ivicu
   *  uskog okvira (mobilni drawer od 256px) — inače bi spisak izašao van njega. */
  poravnaj?: "levo" | "desno";
};

/**
 * Padajući izbor jezika. NIJE red zastavica: red je rastao sa svakim novim
 * jezikom (6 jezika ≈ 205px) i lomio zaglavlje — javni header na 1140px nema
 * toliko mesta pored logotipa, 6 linkova navigacije i dva dugmeta, pa se sadržaj
 * prelamao u dva reda. Dugme ovde ima STALNU širinu (~70px) bez obzira na broj
 * jezika, a spisak se otvara preko sadržaja.
 *
 * 🔴 Spisak nema klizač: svi jezici se vide odjednom (odluka vlasnika 24.12.2026).
 * Zato ide u dve kolone, a po otvaranju se pomera vodoravno da stane u ekran
 * telefona (u bočnom meniju dugme nije uz levu ivicu).
 *
 * `data-no-cyr`: nazivi jezika i skraćenice se NE transliterišu u ćirilicu kada
 * je aktivan locale "sr-Cyrl" (inače bi „Hrvatski" postao „Хрватски"); vidi
 * CirilicaProvider.
 */
export default function JezikSvitcer({
  className = "",
  tema = "tamna",
  nagore = false,
  poravnaj = "levo",
}: Props) {
  const trenutni = useLocale();
  const [otvoren, setOtvoren] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const spisak = useRef<HTMLDivElement>(null);

  const aktivan = jezici.find((j) => j.kod === trenutni) ?? jezici[0];

  useEffect(() => {
    if (!otvoren) return;
    function naKlik(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOtvoren(false);
    }
    function naEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOtvoren(false);
    }
    document.addEventListener("mousedown", naKlik);
    document.addEventListener("keydown", naEsc);
    return () => {
      document.removeEventListener("mousedown", naKlik);
      document.removeEventListener("keydown", naEsc);
    };
  }, [otvoren]);

  useLayoutEffect(() => {
    const el = spisak.current;
    if (!otvoren || !el) return;
    const RUB = 8;
    const { left, right } = el.getBoundingClientRect();
    const sirina = document.documentElement.clientWidth;
    const pomak = Math.max(RUB - left, Math.min(0, sirina - RUB - right));
    if (pomak) el.style.transform = `translateX(${pomak}px)`;
  }, [otvoren]);

  const svetla = tema === "svetla";

  return (
    <div className={`relative ${className}`} ref={ref} data-no-cyr>
      <button
        type="button"
        onClick={() => setOtvoren((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={otvoren}
        aria-label={aktivan.naziv}
        title={aktivan.naziv}
        suppressHydrationWarning
        className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 transition-colors ${
          svetla
            ? "border border-kolo-border hover:bg-kolo-bg text-kolo-text"
            : "border border-white/25 hover:bg-white/10 text-white/90"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={aktivan.ikona}
          alt=""
          width={24}
          height={18}
          className="block h-[18px] w-6 shrink-0 rounded-[3px] object-cover"
        />
        <span className="text-[11px] font-semibold tracking-wide leading-none">
          {aktivan.kratko}
        </span>
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 opacity-70 transition-transform ${otvoren ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {otvoren && (
        <div
          ref={spisak}
          role="listbox"
          style={{ gridTemplateRows: `repeat(${Math.ceil(jezici.length / 2)}, auto)` }}
          className={`absolute z-[70] grid w-max max-w-[calc(100vw-1rem)] grid-flow-col rounded-xl border border-kolo-border bg-white py-1 shadow-xl ${
            poravnaj === "desno" ? "right-0" : "left-0"
          } ${nagore ? "bottom-full mb-2" : "top-full mt-2"}`}
        >
          {jezici.map((j) => {
            const izabran = j.kod === trenutni;
            return (
              <button
                key={j.kod}
                type="button"
                role="option"
                aria-selected={izabran}
                onClick={() => promeniJezik(j.kod)}
                className={`flex w-full items-center gap-1.5 px-2 py-2 text-left text-[13px] min-[375px]:gap-2.5 min-[375px]:px-3 min-[375px]:text-sm transition-colors hover:bg-kolo-bg ${
                  izabran ? "bg-kolo-bg font-semibold text-kolo-green-700" : "text-kolo-text"
                }`}
              >
                {/* Kutija je fiksna 24×18 da sve zastavice budu jednake i kad neka
                    bude nacrtana u drugom odnosu stranica. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={j.ikona}
                  alt=""
                  width={24}
                  height={18}
                  className="block h-[18px] w-6 shrink-0 rounded-[3px] object-cover"
                />
                <span className="whitespace-nowrap">{j.naziv}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
