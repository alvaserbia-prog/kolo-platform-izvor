"use client";

/**
 * Potvrde — POEN po potvrdi koji čeka trag stvarnog učešća (dokaz stvarnosti čl. 19),
 * i potvrda gosta Kola odlukom Fondacije (čl. 5 st. 1 t. 4, set 4.8.2).
 *
 * 🔴 Postupak Fondacije za potvrdu postojanja deteta (`PotvrdeDetetaFondacija`) je
 * ukinut setom 4.8.2 — postojanje deteta potvrđuje član Kola (deca čl. 13).
 *
 * Dva odeljka, namerno razdvojena jer su to dve različite odluke:
 *  1. SPISAK POTVRDA KOJE ČEKAJU PRVI DOPRINOS — samo pregled. 🔴 Ručni upis po oceni
 *     Fondacije (bivši dokaz stvarnosti čl. 19 st. 7) je UKINUT setom 5.1.2: zabeleženi
 *     doprinos upisuje se samo kad je uslov iz čl. 19 st. 2 ispunjen. Ne vraćati dugme
 *     ni rutu (brana `upis-po-oceni-ukinut-izvor.test.ts`).
 *  🔴 Tri jednokratne prelazne radnje (usklađivanje zatečenih potvrda, uklanjanje
 *     parova iz istorije, uklanjanje POEN-a za nadzor) sprovedene su 19.09, 20.09. i
 *     19.10.2026. i izašle su iz panela 20.12.2026 (stavke 381 i 392). Servisi u
 *     `protokol/` ostaju kao zapis postupka i obrazac (pravilo 1).
 *
 * Podaci se učitavaju lenjo, iz taba.
 */

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import Pseudonim from "@/components/Pseudonim";
import { profilHref } from "@/lib/profil-link";
import Link from "next/link";
import VisestrukiNalozi from "./VisestrukiNalozi";
import NegativniZapisi from "./NegativniZapisi";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { klaseKartice } from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import { useDijalog } from "@/components/ui/Dijalog";

type Veza = {
  id: string;
  vremenskiZig: string;
  potvrdjivac: { id: string; pseudonim: string };
  potvrdjeni: { id: string; pseudonim: string };
};

/**
 * Potvrda gosta Kola odlukom Fondacije (dokaz stvarnosti čl. 5 st. 1 t. 4;
 * Pravilnik čl. 28 st. 3). Samo superadmin, uz obavezno obrazloženje sa pozivom na
 * odluku o merilima. Ne nosi POEN, ne podleže nadzoru; trag ide u audit.
 */
function PotvrdaOdlukomFondacije({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("admin");
  const [pseudonim, setPseudonim] = useState("");
  const [obrazlozenje, setObrazlozenje] = useState("");
  const [radi, setRadi] = useState(false);
  const [poruka, setPoruka] = useState("");
  const [greska, setGreska] = useState("");
  const { dijalog, potvrdi: pitaj } = useDijalog();

  async function potvrdi() {
    const p = pseudonim.trim().replace(/^@/, "");
    if (!p || obrazlozenje.trim().length < 10) {
      setGreska(t("potvrde_fondacija_nepotpuno"));
      return;
    }
    if (!(await pitaj({ poruka: t("potvrde_fondacija_confirm", { pseudonim: p }), dugme: t("potvrde_fondacija_dugme") }))) return;
    setRadi(true);
    setGreska("");
    setPoruka("");
    try {
      const res = await fetch(`/api/admin/korisnici/${encodeURIComponent(p)}/potvrdi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ obrazlozenje: obrazlozenje.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d?.error ?? t("nadzor_greska"));
      setPoruka(t("potvrde_fondacija_uspeh", { pseudonim: d.pseudonim ?? p, povezani: Number(d.povezani ?? 0) }));
      setPseudonim("");
      setObrazlozenje("");
      onDone?.();
    } catch (e) {
      setGreska(e instanceof Error ? e.message : t("nadzor_greska"));
    } finally {
      setRadi(false);
    }
  }

  return (
    <section className={`${klaseKartice()} space-y-3`}>
      {dijalog}
      <NaslovSekcije nivo={3}>{t("potvrde_fondacija_naslov")}</NaslovSekcije>
      <p className="text-sm text-kolo-muted">{t("potvrde_fondacija_opis")}</p>
      <input
        className={KLASE_UNOSA + " max-w-xs"}
        placeholder={t("potvrde_fondacija_pseudonim")} aria-label={t("potvrde_fondacija_pseudonim")}
        value={pseudonim}
        onChange={(e) => setPseudonim(e.target.value)}
      />
      <textarea
        className={KLASE_UNOSA}
        rows={2}
        placeholder={t("potvrde_fondacija_obrazlozenje")} aria-label={t("potvrde_fondacija_obrazlozenje")}
        value={obrazlozenje}
        onChange={(e) => setObrazlozenje(e.target.value)}
      />
      <button
        type="button"
        className={klaseDugmeta()}
        disabled={radi}
        onClick={() => void potvrdi()}
      >
        {t("potvrde_fondacija_dugme")}
      </button>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      {poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}
    </section>
  );
}

// 🔴 Ovaj tab je bio napisan rečnikom dizajn-sistema koji u projektu NE POSTOJI:
// `kolo-dugme-primarno`, `kolo-dugme-sekundarno` i `kolo-input` nisu definisani ni u
// `globals.css` ni igde drugde (jedina definisana `kolo-` klasa je `.kolo-naslov`).
// Posledica: sva dugmad i polja u ovom tabu bila su gola — bez okvira, boje i stanja
// `disabled`. Ispravljeno 21.09.2026 izričitim Tailwind klasama, istim kakve koriste
// ostali admin tabovi. 🔴 Ne uvoditi te klase nazad dok ih neko zaista ne definiše.
export default function PotvrdeTab({ jeSuperadmin, onDone }: { jeSuperadmin: boolean; onDone?: () => void }) {
  const t = useTranslations("admin");
  const [veze, setVeze] = useState<Veza[]>([]);
  const [poenVerifikator, setPoenVerifikator] = useState(1000);
  const [ucitava, setUcitava] = useState(true);
  const [greska, setGreska] = useState("");
  const ucitaj = useCallback(async () => {
    setUcitava(true);
    setGreska("");
    try {
      const res = await fetch("/api/admin/potvrde-na-cekanju");
      if (!res.ok) throw new Error("Učitavanje nije uspelo.");
      const d = await res.json();
      setVeze(d.veze ?? []);
      setPoenVerifikator(d.poenVerifikator ?? 1000);
    } catch (e) {
      setGreska(e instanceof Error ? e.message : "Greška.");
    } finally {
      setUcitava(false);
    }
  }, []);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);
  const broj = (n: number) => n.toLocaleString("sr-RS");

  return (
    <div className="space-y-8">
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}

      {/* ── Potvrda gosta Kola odlukom Fondacije (čl. 5 st. 1 t. 4) ────── */}
      {jeSuperadmin && <PotvrdaOdlukomFondacije onDone={onDone} />}

      {/* ── Mogući višestruki nalozi (dokaz stvarnosti čl. 13, 14; set 4.8.4) ── */}
      {jeSuperadmin && <VisestrukiNalozi />}
      {jeSuperadmin && <NegativniZapisi />}

      {/* ── Potvrde koje čekaju prvi doprinos (samo pregled) ────────────────── */}
      <section className="space-y-3">
        <NaslovSekcije>{t("potvrde_naslov")}</NaslovSekcije>
        <p className="text-sm text-kolo-muted">{t("potvrde_opis")}</p>

        {ucitava ? (
          <p className="text-sm text-kolo-muted">Učitavanje…</p>
        ) : veze.length === 0 ? (
          <p className="text-sm text-kolo-muted">{t("potvrde_prazno")}</p>
        ) : (
          <ul className="space-y-3">
            {veze.map((v) => (
              <li key={v.id} className={klaseKartice({ padding: "sm" })}>
                <p className="text-sm text-kolo-text">
                  <Link href={profilHref(v.potvrdjivac)} className="font-semibold hover:underline">
                    <Pseudonim>{v.potvrdjivac.pseudonim}</Pseudonim>
                  </Link>{" "}
                  → potvrdio{" "}
                  <Link href={profilHref(v.potvrdjeni)} className="font-semibold hover:underline">
                    <Pseudonim>{v.potvrdjeni.pseudonim}</Pseudonim>
                  </Link>{" "}
                  · {new Date(v.vremenskiZig).toLocaleDateString("sr-RS")} · čeka {broj(poenVerifikator)} + {broj(poenVerifikator)} POENA
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
