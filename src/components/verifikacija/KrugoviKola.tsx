"use client";

import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { klaseDugmeta } from "@/components/ui/Dugme";
import PokaziKodDugme from "./PokaziKodDugme";
import { StanjeNaSpisku } from "./ZelimDaMeNekoNazove";

/**
 * Krugovi Kola u zelenom zaglavlju stranice Potvrde (odluka vlasnika 29.11.2026).
 *
 * Gornji deo koncentričnih elipsi (kupola): spolja korisnici (ceo okvir), pa članovi
 * bez potvrde, članovi Kola, a u sredini, uz donju ivicu, čuvari Kola. Zlatni okvir
 * je uvek isti; tvoje mesto pokazuje samo zlatna strelica „Ti si ovde", levo od
 * teksta tvog kruga. Svi natpisi su tačno na sredini — strelica se prilagođava
 * prostoru, tekst se ne pomera. Klik na krug u polju ispod pokazuje kako se u njega
 * ulazi i šta se u njemu otvara.
 *
 * 🔴 Krugovi su krugovi poverenja, ne rang (Pravilnik čl. 30 st. 2: pripadnost Kolu
 * nema stepene): bez POEN-a uz korake, bez reči „nivo", „vrh", „napredovanje".
 * Naziv sopstvenog statusa i dalje imenuje samo `OznakaStatusa`; ovde stoje nazivi
 * krugova (grupa), a položaj se dobija iz gotovog statusa (`statusUcesnika`).
 */

export type KodKruga = "korisnik" | "bez_potvrde" | "clan" | "cuvar";

export type Krug = {
  kod: KodKruga;
  naziv: string;
  opis: string;
  /** „Ko je to": šta taj krug znači (odluka vlasnika 29.11.2026). */
  ko: string;
  ulaz: string;
  otvara: string;
};

/** Dugme sledećeg koraka: veza na stranicu, ili „Pokaži svoj kod" koji otvara kod u prozoru. */
export type Dugme = { tekst: string; href: string } | { tekst: string; pokaziKod: { zaClanaBezPotvrde: boolean } };

const SLOJEVI = ["fill-white/5", "fill-white/10", "fill-white/15", "fill-white/25"];

type Mere = {
  W: number;
  H: number;
  spust: number;
  RX: [number, number, number, number];
  RY: [number, number, number, number];
  fn: number;
  fs: number;
};

/** Telefon: kupola preko cele širine. Laptop: šira, niža, krupnija slova. */
const TELEFON: Mere = { W: 340, H: 226, spust: 30, RX: [0, 300, 230, 160], RY: [0, 200, 139, 81], fn: 15.5, fs: 12.5 };
const LAPTOP: Mere = { W: 960, H: 264, spust: 30, RX: [0, 620, 460, 300], RY: [0, 224, 158, 96], fn: 18, fs: 14 };

function Kupola({
  krugovi,
  tvoj,
  izabran,
  onIzaberi,
  mere,
  tiSiOvde,
  oznaka,
}: {
  krugovi: Krug[];
  tvoj: KodKruga;
  izabran: KodKruga | null;
  onIzaberi: (k: KodKruga) => void;
  mere: Mere;
  tiSiOvde: string;
  oznaka: string;
}) {
  const { W, H, spust, RX, RY, fn, fs } = mere;
  const cx = W / 2;
  const cy = H + spust;
  const idOkvira = `kupola-okvir-${W}`;

  const lukY = (i: number, x: number): number | null => {
    const dx = (x - cx) / RX[i];
    if (Math.abs(dx) >= 1) return null;
    return cy - RY[i] * Math.sqrt(1 - dx * dx);
  };
  const pojas = (i: number, x: number): [number, number] => {
    const vrh = i === 0 ? 0 : (lukY(i, x) ?? H);
    const dno = i === 3 ? H : (lukY(i + 1, x) ?? H);
    return [vrh, dno];
  };
  /**
   * Obris celog prstena i unutar okvira: gornja ivica je luk prstena (kod spoljnog
   * kruga vrh okvira), donja je luk sledećeg prstena (kod jezgra dno okvira), a
   * bočne ivice su delovi okvira između njih. Uvučeno za `uvlaka`, da se obris vidi
   * i uz zlatni okvir.
   */
  const putanjaPrstena = (i: number): string => {
    const uvlaka = 4;
    const x0 = Math.max(uvlaka, i === 0 ? 0 : cx - RX[i] + 0.01);
    const x1 = Math.min(W - uvlaka, i === 0 ? W : cx + RX[i] - 0.01);
    const kroz = (y: number) => Math.min(H - uvlaka, Math.max(uvlaka, y));
    const gore = (x: number) => (i === 0 ? uvlaka : kroz(lukY(i, x) ?? H));
    const dole = (x: number) => (i === 3 ? H - uvlaka : kroz(lukY(i + 1, x) ?? H));
    const koraka = 96;
    const tacke: string[] = [];
    for (let k = 0; k <= koraka; k++) {
      const x = x0 + ((x1 - x0) * k) / koraka;
      tacke.push(`${x.toFixed(1)},${gore(x).toFixed(1)}`);
    }
    for (let k = koraka; k >= 0; k--) {
      const x = x0 + ((x1 - x0) * k) / koraka;
      tacke.push(`${x.toFixed(1)},${dole(x).toFixed(1)}`);
    }
    return `M ${tacke.join(" L ")} Z`;
  };
  const iIzabran = izabran ? krugovi.findIndex((k) => k.kod === izabran) : -1;
  const yImena = (i: number) => {
    const [vrh, dno] = pojas(i, cx);
    return (vrh + dno) / 2 - 0.4 * fn - fs / 4;
  };

  // Strelica: levo od teksta tvog kruga, centrirana između imena i opisa.
  const iTvoj = krugovi.findIndex((k) => k.kod === tvoj);
  const sirinaTeksta = (i: number) =>
    Math.max(krugovi[i].naziv.length * fn * 0.52, krugovi[i].opis.length * fs * 0.5);
  let sir = fs * 6.4;
  let vis = fs * 1.75;
  let strel = vis * 0.45;
  const razmak = 8;
  const ivica = 6;
  const slobodno = cx - sirinaTeksta(iTvoj) / 2 - ivica - razmak;
  if (strel + sir > slobodno) {
    const k = slobodno / (strel + sir);
    sir *= k;
    vis *= k;
    strel *= k;
  }
  const yStr = yImena(iTvoj) + (fn * 1.3) / 2;
  const vrhStrelice = cx - sirinaTeksta(iTvoj) / 2 - razmak;
  const xd = vrhStrelice - strel - sir;

  const klik = (k: KodKruga) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": krugovi.find((x) => x.kod === k)?.naziv,
    onClick: () => onIzaberi(k),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onIzaberi(k);
      }
    },
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" overflow="hidden" role="group" aria-label={oznaka}>
      <defs>
        <clipPath id={idOkvira}>
          <rect x="0" y="0" width={W} height={H} rx="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${idOkvira})`}>
        <rect x="0" y="0" width={W} height={H} {...klik(krugovi[0].kod)} className={`${SLOJEVI[0]} cursor-pointer outline-none`} />
        {[1, 2, 3].map((i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={RX[i]} ry={RY[i]} {...klik(krugovi[i].kod)} className={`${SLOJEVI[i]} cursor-pointer outline-none`} />
        ))}
        {[1, 2, 3].map((i) => (
          <ellipse key={`o${i}`} cx={cx} cy={cy} rx={RX[i]} ry={RY[i]} fill="none" pointerEvents="none" className="stroke-white/35" strokeWidth={1.2} />
        ))}
        {/* Izabran krug: ističe se ceo prsten — spoljni luk, unutrašnji luk i bočne
            ivice — uz blago posvetljenje (odluka vlasnika 29.11.2026). */}
        {iIzabran >= 0 && (
          <path d={putanjaPrstena(iIzabran)} pointerEvents="none" className="fill-white/10 stroke-white" strokeWidth={2.5} strokeLinejoin="round" />
        )}
      </g>
      {/* Zlatni okvir je uvek isti; tvoje mesto pokazuje samo strelica. */}
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="12" fill="none" pointerEvents="none" className="stroke-kolo-gold-400" strokeWidth={3.5} />
      <g pointerEvents="none">
        {krugovi.map((k, i) => {
          const y = yImena(i);
          return (
            <g key={k.kod}>
              <text x={cx} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-white" fontSize={fn} fontWeight={700}>
                {k.naziv}
              </text>
              <text x={cx} y={y + fn * 1.3} textAnchor="middle" dominantBaseline="middle" className="fill-white/75" fontSize={fs}>
                {k.opis}
              </text>
            </g>
          );
        })}
        <rect x={xd} y={yStr - vis / 2} width={sir} height={vis} rx={vis / 2} className="fill-kolo-gold-400" />
        <polygon
          points={`${xd + sir - 1},${yStr - vis / 2} ${vrhStrelice},${yStr} ${xd + sir - 1},${yStr + vis / 2}`}
          className="fill-kolo-gold-400"
        />
        <text
          x={xd + sir / 2}
          y={yStr + 0.5}
          textAnchor="middle"
          dominantBaseline="middle"
          className="fill-kolo-green-900"
          fontSize={Math.min(fs * 0.78, sir / 8.2)}
          fontWeight={800}
          letterSpacing="0.3"
        >
          {tiSiOvde}
        </text>
      </g>
    </svg>
  );
}

export default function KrugoviKola({
  krugovi,
  tvoj,
  sledece,
  tekstovi,
  obaveze,
}: {
  /** Od spoljnog ka centru: korisnik, bez_potvrde, clan, cuvar. */
  krugovi: Krug[];
  tvoj: KodKruga;
  /** Šta je sledeći korak za tvoj krug; `null` kad nema ničeg novog (čuvar). */
  sledece: {
    tekst: string;
    dugmad: Dugme[];
    /** Već na spisku za poziv: umesto rečenice o sledećem koraku stoji do kada će ga zvati. */
    naSpisku?: { od: string; radiPotvrde: boolean; upisnikZrna: boolean } | null;
  } | null;
  tekstovi: {
    oznaka: string;
    tiSiOvde: string;
    savet: string;
  };
  /** Obavezne rečenice uz tvoj status (član bez potvrde) — stoje u polju tvog kruga. */
  obaveze?: ReactNode;
}) {
  // Tvoj krug je otvoren od početka, sa sledećim korakom na kraju opisa; klik na drugi
  // krug pokazuje njega, a klik na tvoj krug vraća na tvoj (odluka vlasnika 29.11.2026).
  const [izabran, setIzabran] = useState<KodKruga>(tvoj);
  // Kad se status promeni (npr. korisnika uvedu dok mu je kod otvoren), polje se vraća
  // na novi tvoj krug — inače bi ostalo na starom.
  useEffect(() => setIzabran(tvoj), [tvoj]);
  const krug = krugovi.find((k) => k.kod === izabran) ?? krugovi.find((k) => k.kod === tvoj);
  const svoj = izabran === tvoj;

  return (
    <div className="space-y-4">
      <div>
        <div className="md:hidden">
          <Kupola krugovi={krugovi} tvoj={tvoj} izabran={izabran} onIzaberi={setIzabran} mere={TELEFON} tiSiOvde={tekstovi.tiSiOvde} oznaka={tekstovi.oznaka} />
        </div>
        <div className="hidden md:block">
          <Kupola krugovi={krugovi} tvoj={tvoj} izabran={izabran} onIzaberi={setIzabran} mere={LAPTOP} tiSiOvde={tekstovi.tiSiOvde} oznaka={tekstovi.oznaka} />
        </div>
        <p className="mt-2 text-center text-xs text-white/65">{tekstovi.savet}</p>
      </div>

      <div className="rounded-kontrola bg-white/10 p-4" aria-live="polite">
        {krug && (
          // Krug u boksu (odluka vlasnika 29.11.2026): veći naslov, ispod stavovi bez
          // oznaka, sve centrirano, u širini koja se čita (`max-w-prose`). Za tvoj krug se
          // „kako se ulazi" ne ponavlja — u njemu si. Naslov ide kako je napisan, ne velikim
          // slovima: „ČLAN KOLA" bi glasilo „član KOLA".
          <div className="mx-auto max-w-prose text-center">
            <p className="text-xl font-bold text-white">{krug.naziv}</p>
            {/* Za tvoj krug se ne ponavlja „ko je to" (piše već u crtežu) ni „kako se ulazi". */}
            {!svoj && <p className="mt-2 text-sm leading-relaxed text-white/90">{krug.ko}</p>}
            {!svoj && <p className="mt-2 text-sm leading-relaxed text-white/90">{krug.ulaz}</p>}
            <p className="mt-2 text-sm leading-relaxed text-white/90">{krug.otvara}</p>
            {svoj && obaveze && <div className="mt-3 border-t border-white/15 pt-3">{obaveze}</div>}
            {/* Sledeći korak je poslednji stav opisa tvog kruga, sa dugmadima — bez
                zasebnog polja „Šta još možeš" (odluka vlasnika 29.11.2026). Veze „nazad
                na svoj krug" nema: tvoj krug se vraća klikom na njega. */}
            {svoj &&
              sledece && (
                <>
                  {sledece.naSpisku ? (
                    <StanjeNaSpisku
                      od={sledece.naSpisku.od}
                      radiPotvrde={sledece.naSpisku.radiPotvrde}
                      upisnikZrna={sledece.naSpisku.upisnikZrna}
                      className="mt-2 text-sm leading-relaxed text-white"
                    />
                  ) : (
                    <p className="mt-2 text-sm leading-relaxed text-white">{sledece.tekst}</p>
                  )}
                  {sledece.dugmad.length > 0 && (
                    // Na telefonu dugmad su pune širine, jedno ispod drugog.
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
                      {sledece.dugmad.map((d) =>
                        "pokaziKod" in d ? (
                          <PokaziKodDugme key="kod" tekst={d.tekst} zaClanaBezPotvrde={d.pokaziKod.zaClanaBezPotvrde} className="w-full sm:w-auto" />
                        ) : (
                          <Link key={d.href} href={d.href} className={`${klaseDugmeta({ varijanta: "sekundarno" })} w-full sm:w-auto`}>
                            {d.tekst}
                          </Link>
                        ),
                      )}
                    </div>
                  )}
                </>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
