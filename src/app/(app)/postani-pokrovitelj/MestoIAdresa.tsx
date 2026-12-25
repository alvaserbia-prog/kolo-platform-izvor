"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import LokacijaSearch from "@/components/LokacijaSearch";
import { nadjiAdresu } from "@/lib/geokodiranje";
import { koordinateZaMesto } from "@/lib/udaljenost";
import type { TackaMesta } from "@/lib/mesta-pravila";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";

const MapaGazdinstava = dynamic(() => import("@/components/MapaGazdinstava"), { ssr: false });

export type MestoUnos = { mesto: string; adresa: string; tacka: TackaMesta | null };
export const PRAZNO_MESTO: MestoUnos = { mesto: "", adresa: "", tacka: null };

/**
 * Tačka po adresi; kad adresa nije nađena, središte mesta. Spor servis za adrese ne sme da
 * zadrži slanje. Isti red važi pri kucanju i pri slanju (`saTackom`).
 */
type Ishod = { tacka: TackaMesta | null; nadjena: boolean };
/** Poslednji upit: slanje posle izlaska iz polja koristi isti odgovor, bez drugog upita servisu. */
let poslednji: { kljuc: string; ishod: Promise<Ishod> } | null = null;

function traziTacku(m: MestoUnos): Promise<Ishod> {
  const kljuc = `${m.mesto}|${m.adresa.trim()}`;
  if (poslednji?.kljuc !== kljuc) poslednji = { kljuc, ishod: pitajServis(m) };
  return poslednji.ishod;
}

async function pitajServis(m: MestoUnos): Promise<Ishod> {
  if (!m.mesto.trim() || !m.adresa.trim()) return { tacka: null, nadjena: true };
  const nadjena = await Promise.race([
    nadjiAdresu(m.adresa, m.mesto).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 6000)),
  ]);
  if (nadjena) return { tacka: nadjena, nadjena: true };
  const k = koordinateZaMesto(m.mesto);
  return { tacka: k ? { lat: k[0], lng: k[1] } : null, nadjena: false };
}

/** Mesto sa tačkom, spremno za slanje: bez tačke se traži po adresi. */
export async function saTackom(m: MestoUnos): Promise<MestoUnos> {
  return m.tacka ? m : { ...m, tacka: (await traziTacku(m)).tacka };
}

/**
 * Mesto i adresa sa tačkom na mapi — upis, izmena podataka i mesto predaje (odluke vlasnika
 * 24.12.2026). Tačka se traži sama kad se polje napusti, mapa se pojavi tek sa njom, a tačka se
 * pomera prevlačenjem ili klikom. Dugmeta „Pronađi na mapi“ nema.
 */
export default function MestoIAdresa({
  vrednost,
  onChange,
  oznakaAdrese,
  greske = {},
}: {
  vrednost: MestoUnos;
  onChange: (m: MestoUnos) => void;
  oznakaAdrese: string;
  greske?: { mesto?: string; adresa?: string };
}) {
  const t = useTranslations("postaniPokrovitelj");
  const tg = useTranslations("gazdinstva");
  const [centar, setCentar] = useState<[number, number] | null>(vrednost.tacka ? [vrednost.tacka.lat, vrednost.tacka.lng] : null);
  const [nijeNadjena, setNijeNadjena] = useState(false);
  // Odgovor na raniju adresu se odbacuje kad se u međuvremenu promeni.
  const redni = useRef(0);

  function promeni(izmena: Partial<MestoUnos>): MestoUnos {
    redni.current++;
    const novo = { ...vrednost, tacka: null, ...izmena };
    setNijeNadjena(false);
    onChange(novo);
    return novo;
  }

  async function postavi(m: MestoUnos) {
    if (m.tacka || !m.mesto.trim() || !m.adresa.trim()) return;
    const moj = ++redni.current;
    const { tacka, nadjena } = await traziTacku(m);
    if (moj !== redni.current) return;
    setNijeNadjena(!nadjena);
    if (!tacka) return;
    setCentar([tacka.lat, tacka.lng]);
    onChange({ ...m, tacka });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Polje oznaka={t("upis_mapa_mesto_label")} greska={greske.mesto}>
          <LokacijaSearch value={vrednost.mesto} onChange={(mesto) => void postavi(promeni({ mesto }))} />
        </Polje>
        <Polje oznaka={oznakaAdrese} greska={greske.adresa ?? (nijeNadjena ? tg("adresa_nije_nadjena") : undefined)}>
          <input
            value={vrednost.adresa}
            onChange={(e) => promeni({ adresa: e.target.value })}
            onBlur={() => void postavi(vrednost)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              void postavi(vrednost);
            }}
            className={KLASE_UNOSA}
            autoComplete="off"
          />
        </Polje>
      </div>
      {vrednost.tacka && (
        <div className="space-y-1">
          <p className="text-sm text-kolo-muted">{t("upis_tacka_napomena")}</p>
          <MapaGazdinstava
            izbor={vrednost.tacka}
            onIzbor={(tacka) => { redni.current++; setNijeNadjena(false); onChange({ ...vrednost, tacka }); }}
            centar={centar}
            zumCentra={17}
            visina={280}
          />
        </div>
      )}
    </div>
  );
}
