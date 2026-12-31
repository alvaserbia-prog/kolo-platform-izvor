"use client";

/**
 * Preporuka člana na profilu (dokaz stvarnosti čl. 20; tekst i autor od seta 5.3.5,
 * odluka vlasnika 09.12.2026).
 *
 * `PreporukaRed`: broj preporuka i dugme „Preporuči" u boksu profila. Klik otvara oblačić
 * sa poljem za tekst (opciono, najviše `PREPORUKA_TEKST_MAX` znakova). Ko je preporuku već
 * dao, istim oblačićem menja tekst ili je povlači.
 * `PreporukeSpisak`: spisak preporuka sa pseudonimom autora i tekstom, ispod boksa — server
 * ga šalje samo onome ko vidi pun profil i vlasniku profila; kandidat Kola vidi samo broj.
 * Stanje drži stranica (oba dela pokazuju isto posle davanja ili povlačenja). „Ne verujem" ne postoji (odluka
 * vlasnika). Odluku da li sme donosi server.
 */
import { useZapamcenoStanje } from "@/hooks/useZapamcenoStanje";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Pseudonim from "@/components/Pseudonim";
import { fmtDatum } from "@/lib/format";
import { profilHref } from "@/lib/profil-link";
import { PREPORUKA_TEKST_MAX } from "@/lib/preporuka-pravila";

type Preporuka = {
  autor: { id: string; pseudonim: string; avatar: string | null };
  tekst: string | null;
  datum: string;
  izmenjenAt: string | null;
};

export type StanjePreporuka = {
  broj: number;
  moja: boolean;
  mojTekst: string | null;
  smem: boolean;
  spisak: Preporuka[] | null;
};

/** Koliko se preporuka vidi pre „Prikaži sve" (pregled stručnjaka 10.12.2026: dve). */
const PRVIH = 2;

export default function PreporukaRed({
  adresa,
  stanje,
  onPromena,
}: {
  adresa: string;
  stanje: StanjePreporuka;
  onPromena: (s: StanjePreporuka) => void;
}) {
  const t = useTranslations("profil");
  const tc = useTranslations("common");
  const [otvoren, setOtvoren] = useState(false);
  const [tekst, setTekst] = useState("");
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const poljeRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  useEffect(() => {
    if (otvoren) poljeRef.current?.focus();
  }, [otvoren]);

  function otvori() {
    setTekst(stanje.mojTekst ?? "");
    setGreska(null);
    setOtvoren(true);
  }

  async function posalji(metod: "POST" | "DELETE") {
    setRadi(true);
    setGreska(null);
    try {
      const res = await fetch(`/api/preporuke/${encodeURIComponent(adresa)}`, {
        method: metod,
        headers: metod === "POST" ? { "Content-Type": "application/json" } : undefined,
        body: metod === "POST" ? JSON.stringify({ tekst }) : undefined,
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        setGreska(d?.error ?? t("preporuka_greska"));
        return;
      }
      onPromena(d as StanjePreporuka);
      setOtvoren(false);
    } finally {
      setRadi(false);
    }
  }

  const duzina = [...tekst].length;

  return (
    <div className="text-sm">
      {/* Zaglavlje bloka preporuka: naslov sa brojem i dugme „Preporuči". */}
      <div className="flex justify-between items-center gap-2 min-h-9">
        <h2 className="text-base font-semibold text-kolo-text">
          {t("preporuke")} <span className="font-normal text-kolo-muted">({stanje.broj})</span>
        </h2>
        <span className="flex items-center gap-2">
          {(stanje.smem || stanje.moja) && !otvoren && (
            <Dugme
              onClick={otvori}
              velicina="sm"
              varijanta={stanje.moja ? "sekundarno" : "primarno"}
              aria-expanded={otvoren}
              aria-controls={`${id}-oblacic`}
            >
              {stanje.moja ? t("preporuka_izmeni") : t("preporuka_daj")}
            </Dugme>
          )}
        </span>
      </div>

      {/* Oblačić: repić gore desno pokazuje na dugme iz kog je otvoren. */}
      {otvoren && (
        <div
          id={`${id}-oblacic`}
          role="group"
          aria-label={t("preporuka_tekst_oznaka")}
          className="relative mt-3 rounded-kartica border border-kolo-border bg-kolo-green-50 p-3 shadow-plutajuce"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOtvoren(false);
          }}
        >
          <span
            aria-hidden
            className="absolute -top-2 right-6 size-4 rotate-45 border-l border-t border-kolo-border bg-kolo-green-50"
          />
          <label htmlFor={`${id}-tekst`} className="sr-only">
            {t("preporuka_tekst_oznaka")}
          </label>
          <textarea
            id={`${id}-tekst`}
            ref={poljeRef}
            value={tekst}
            onChange={(e) => setTekst(e.target.value)}
            maxLength={PREPORUKA_TEKST_MAX}
            rows={3}
            placeholder={t("preporuka_tekst_placeholder")}
            aria-describedby={`${id}-pomoc`}
            className={`${KLASE_UNOSA} resize-none`}
          />
          <div id={`${id}-pomoc`} className="mt-1 flex justify-between gap-2 text-xs text-kolo-muted">
            <span>{t("preporuka_vidljivost")}</span>
            <span aria-live="polite">{duzina}/{PREPORUKA_TEKST_MAX}</span>
          </div>
          {greska && (
            <p role="alert" className="mt-2 text-xs text-kolo-danger">
              {greska}
            </p>
          )}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {stanje.moja && (
              <Dugme onClick={() => posalji("DELETE")} disabled={radi} velicina="sm" varijanta="sekundarno">
                {t("preporuka_povuci")}
              </Dugme>
            )}
            <Dugme onClick={() => setOtvoren(false)} disabled={radi} velicina="sm" varijanta="sekundarno">
              {tc("odustani")}
            </Dugme>
            <Dugme onClick={() => posalji("POST")} disabled={radi} velicina="sm" varijanta="primarno">
              {stanje.moja ? tc("sacuvaj") : tc("posalji")}
            </Dugme>
          </div>
        </div>
      )}
    </div>
  );
}

/** Spisak preporuka sa autorom i tekstom (ispod boksa profila). Prazan spisak se ne crta. */
export function PreporukeSpisak({ stanje, className = "" }: { stanje: StanjePreporuka; className?: string }) {
  const t = useTranslations("profil");
  const locale = useLocale();
  // Drugi profil ima druge preporuke, pa i svoj ključ.
  const [sve, setSve] = useZapamcenoStanje(`preporuke:${stanje.spisak?.map((p) => p.autor.id).join() ?? ""}`, false);
  // Preporuke sa tekstom idu pre onih bez teksta; unutar obe grupe ostaje redosled po datumu.
  const spisak = [...(stanje.spisak ?? [])].sort((a, b) => Number(!a.tekst) - Number(!b.tekst));
  if (spisak.length === 0) return null;
  const vidljive = sve ? spisak : spisak.slice(0, PRVIH);

  return (
    <section className={className} aria-label={t("preporuke")}>
      <ul className="space-y-3">
        {vidljive.map((p) => (
          <li key={p.autor.id} className="flex gap-2.5">
            {p.autor.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.autor.avatar} alt="" className="size-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span
                aria-hidden
                className="size-8 shrink-0 rounded-full bg-kolo-green-100 flex items-center justify-center text-xs font-bold text-kolo-green-700"
              >
                {p.autor.pseudonim.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 text-sm">
              <p className="text-xs text-kolo-muted">
                <Link href={profilHref(p.autor)} className="font-semibold text-kolo-green-700 hover:underline">
                  <Pseudonim>{p.autor.pseudonim}</Pseudonim>
                </Link>
                {" · "}
                {fmtDatum(p.datum, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Belgrade" })}
                {p.izmenjenAt && ` · ${t("preporuka_izmenjena")}`}
              </p>
              {p.tekst && <p className="mt-0.5 text-kolo-text break-words">{p.tekst}</p>}
            </div>
          </li>
        ))}
      </ul>
      {!sve && spisak.length > PRVIH && (
        <button
          type="button"
          onClick={() => setSve(true)}
          className="mt-2 min-h-9 text-sm font-semibold text-kolo-green-700 hover:underline"
        >
          {t("preporuka_prikazi_sve", { n: stanje.broj })}
        </button>
      )}
    </section>
  );
}
