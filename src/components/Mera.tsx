"use client";

import { createContext, useContext, useState, type InputHTMLAttributes } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Fioka from "@/components/ui/Fioka";
import Obavestenje from "@/components/ui/Obavestenje";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import {
  MERE, POENA_U_MERI, ZNAK_MERE, brojUMeri, poenUzPrikaz, prikazPoena, procitajUMeri, type Mera,
} from "@/lib/mera-pravila";

/**
 * Mera u kojoj prijavljeni gleda POENE (`mera-pravila.ts`). Vrednost daje koreni raspored; dok je
 * prekidač isključen, `mera` je uvek POEN i `ukljucena` je `false`.
 */
const Kontekst = createContext<{ mera: Mera; ukljucena: boolean }>({ mera: "POEN", ukljucena: false });

export function MeraProvider({ mera, ukljucena, children }: { mera: Mera; ukljucena: boolean; children: React.ReactNode }) {
  return <Kontekst.Provider value={{ mera, ukljucena }}>{children}</Kontekst.Provider>;
}

/** 🔴 Svaki iznos POENA koji čovek vidi van admin panela ide kroz ovu kuku ili `dajPoen` (server). */
export function usePoen() {
  const { mera, ukljucena } = useContext(Kontekst);
  const locale = useLocale();
  return {
    mera,
    ukljucena,
    poen: (n: number) => prikazPoena(n, mera, locale),
    poenN: (n: number) => poenUzPrikaz(n, mera, locale),
    /** Broj u POENIMA, za zbirove celog sistema. */
    osnovno: (n: number) => poenUzPrikaz(n, "POEN", locale),
  };
}

/** Znak mere kao mala žuta oznaka, ista na svakoj podlozi (odluka vlasnika 01.01.2027). */
export function ZnakMere({ mera }: { mera: Mera }) {
  const znak = ZNAK_MERE[mera];
  return znak ? <Znak>{znak}</Znak> : null;
}

function Znak({ children }: { children: string }) {
  return (
    <span className="inline-flex h-[1.5em] min-w-[1.9em] items-center justify-center rounded-full bg-kolo-gold-400 px-[0.42em] align-[0.08em] text-[0.8em] font-bold leading-none text-kolo-green-900">
      {children}
    </span>
  );
}

/**
 * Tekst u kome znak mere postaje žuta oznaka: „140 KM POENA“. Znak se prepoznaje po tvrdom razmaku koji
 * ispred njega stavlja samo `prikazPoena`, pa cena u markama ili evrima ostaje običan tekst.
 */
export function SaZnakom({ children }: { children: string }) {
  const delovi = children.split(/\u00a0(KM|€)(?![\p{L}\d])/u);
  if (delovi.length === 1) return children;
  return delovi.map((d, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{"\u00a0"}<Znak>{d}</Znak></span> : d));
}

/** Iznos zapisa u spisku: u meri „100 KM POENA“, a kad se gleda POEN samo broj, kao i pre. */
export function IznosZapisa({ n }: { n: number }) {
  const { mera, poen, poenN } = usePoen();
  const tc = useTranslations("common");
  return mera === "POEN" ? poen(n) : <SaZnakom>{tc("poen_n", poenN(n))}</SaZnakom>;
}

/** Izbor mere: otvara se dodirom na jedinicu uz stanje, ne menja odmah. */
export function IzborMere({ stanje, onZatvori }: { stanje: number; onZatvori: () => void }) {
  const { mera } = usePoen();
  const locale = useLocale();
  const router = useRouter();
  const tc = useTranslations("common");
  const [salje, setSalje] = useState<Mera | null>(null);
  const [greska, setGreska] = useState(false);

  async function izaberi(m: Mera) {
    if (m === mera) return onZatvori();
    setSalje(m);
    setGreska(false);
    try {
      const res = await fetch("/api/mera", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mera: m }),
      });
      if (!res.ok) throw new Error();
      window.dispatchEvent(new Event("balans-updated"));
      router.refresh();
      onZatvori();
    } catch {
      setGreska(true);
      setSalje(null);
    }
  }

  return (
    <Fioka naslov={tc("mera_naslov")} onZatvori={onZatvori} sirina="sm">
      {greska && <Obavestenje vrsta="greska">{tc("mera_greska")}</Obavestenje>}
      <div role="radiogroup" aria-label={tc("mera_naslov")} className="space-y-2">
        {MERE.map((m) => {
          const izabrana = (salje ?? mera) === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={izabrana}
              disabled={salje !== null}
              onClick={() => izaberi(m)}
              className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-kontrola border px-4 py-2.5 text-sm font-semibold ${
                izabrana ? "border-kolo-green-600 bg-kolo-green-50" : "border-kolo-border bg-kolo-surface hover:bg-kolo-bg"
              }`}
            >
              <span className="flex items-center gap-2 text-kolo-text">
                <ZnakMere mera={m} />
                {tc("poen_jedinica", { n: 2 })}
              </span>
              <span className="tabular-nums text-kolo-green-700"><SaZnakom>{tc("poen_n", poenUzPrikaz(stanje, m, locale))}</SaZnakom></span>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-kolo-muted">{tc("mera_opis", { km: POENA_U_MERI.KM, evro: POENA_U_MERI.EUR })}</p>
    </Fioka>
  );
}

/**
 * Polje za iznos POENA. Roditelj uvek drži POENE kao tekst („6000“), a čovek kuca u svojoj meri. Kad gleda POEN, ovo je obično polje: tekst ide
 * roditelju kakav jeste i roditelj ga proverava kao i pre.
 *
 * Neispravan unos u meri predaje se kao tekst koji provera roditelja odbija.
 */
export function UnosPoena({
  vrednost, onPromena, className = KLASE_UNOSA, ...ostalo
}: {
  vrednost: string;
  onPromena: (poena: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const { mera } = usePoen();
  const locale = useLocale();
  const uTekst = (v: string) => (/^\d+$/.test(v) ? brojUMeri(Number(v), mera, locale) : "");
  // Tekst koji čovek kuca i vrednost koju smo iz njega predali. Kad se vrednost promeni spolja
  // (brisanje filtera, oglas koji se otvara za izmenu, druga mera), tekst se izvodi iz nje.
  const [unos, setUnos] = useState({ tekst: uTekst(vrednost), predato: vrednost, mera });
  // Neispravan unos roditelj sme da odbaci kao prazan (filter); otkucano tada ostaje u polju.
  const vazi = unos.mera === mera && (unos.predato === vrednost || (unos.predato === "?" && vrednost === ""));

  if (mera === "POEN") {
    return (
      <input type="text" inputMode="numeric" autoComplete="off" maxLength={16} {...ostalo} className={className} value={vrednost} onChange={(e) => onPromena(e.target.value)} />
    );
  }

  return (
      <span className="relative block w-full">
        <input
          type="text"
          autoComplete="off"
          maxLength={16}
          {...ostalo}
          inputMode="decimal"
          className={`${className} pr-14`}
          value={vazi ? unos.tekst : uTekst(vrednost)}
          onChange={(e) => {
            const tekst = e.target.value;
            const poena = procitajUMeri(tekst, mera);
            const predato = !tekst.trim() ? "" : poena === null ? "?" : String(poena);
            setUnos({ tekst, predato, mera });
            onPromena(predato);
          }}
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
          <ZnakMere mera={mera} />
        </span>
      </span>
  );
}
