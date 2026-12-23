"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import LokacijaSearch from "@/components/LokacijaSearch";
import { koordinateZaMesto } from "@/lib/udaljenost";
import { nadjiAdresu } from "@/lib/geokodiranje";
import { MAX_ADRESA_PROIZVODJACA } from "@/lib/domaca-hrana-pravila";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import { klaseKartice } from "@/components/ui/Kartica";

const MapaGazdinstava = dynamic(() => import("@/components/MapaGazdinstava"), { ssr: false });

type Tacka = { lat: number; lng: number };

/**
 * Mesto je obavezno, adresa po izboru (odluka vlasnika 23.12.2026). Mapa za izbor tačke
 * stoji samo uz upisanu adresu: bez adrese tačka je središte mesta.
 */
export default function DomacaHranaMesto({ pocetno, sacuvano }: { pocetno: { mesto: string; adresa: string; tacka: Tacka | null }; sacuvano: boolean }) {
  const t = useTranslations("domaca_hrana");
  const tg = useTranslations("gazdinstva");
  const router = useRouter();
  const [mesto, setMesto] = useState(pocetno.mesto);
  const [adresa, setAdresa] = useState(pocetno.adresa);
  const [tacka, setTacka] = useState<Tacka | null>(pocetno.tacka);
  const [pronadjeno, setPronadjeno] = useState<[number, number] | null>(null);
  const [trazi, setTrazi] = useState(false);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState("");
  const [poruka, setPoruka] = useState("");
  const imaAdresu = adresa.trim().length > 0;

  const centar = useMemo<[number, number] | null>(() => {
    if (pronadjeno) return pronadjeno;
    if (tacka) return null;
    const k = koordinateZaMesto(mesto);
    return k ? [k[0], k[1]] : null;
  }, [pronadjeno, tacka, mesto]);

  async function pronadji() {
    if (!imaAdresu || trazi) return;
    setTrazi(true);
    setPoruka("");
    try {
      const n = await nadjiAdresu(adresa, mesto).catch(() => null);
      if (n) {
        setTacka(n);
        setPronadjeno([n.lat, n.lng]);
      }
      setPoruka(tg(n ? "adresa_nadjena" : "adresa_nije_nadjena"));
    } finally {
      setTrazi(false);
    }
  }

  async function sacuvaj(e: React.FormEvent) {
    e.preventDefault();
    if (radi) return;
    if (imaAdresu && !tacka) {
      setGreska(t("fali_tacka"));
      return;
    }
    setRadi(true);
    setGreska("");
    setPoruka("");
    try {
      const res = await fetch("/api/domaca-hrana", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mesto, adresa, lat: imaAdresu ? tacka?.lat : null, lng: imaAdresu ? tacka?.lng : null }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGreska(d.error ?? tg("greska"));
        return;
      }
      setPoruka(t("sacuvano"));
      router.refresh();
    } catch {
      setGreska(tg("greska"));
    } finally {
      setRadi(false);
    }
  }

  // Promena mesta obara tačku: stara bi ostala u prethodnom mestu.
  function promeniMesto(v: string) {
    setMesto(v);
    setTacka(null);
    setPronadjeno(null);
  }

  return (
    <form onSubmit={sacuvaj} noValidate className={`space-y-5 ${klaseKartice()}`}>
      <Polje oznaka={t("mesto")}>
        <LokacijaSearch id="domaca-hrana-mesto" value={mesto} onChange={promeniMesto} />
      </Polje>
      <div>
        <Polje oznaka={t("adresa")} opciono={t("po_izboru")} pomoc={t("adresa_pomoc")}>
          <input
            id="domaca-hrana-adresa"
            className={KLASE_UNOSA}
            value={adresa}
            maxLength={MAX_ADRESA_PROIZVODJACA}
            autoComplete="off"
            onChange={(e) => setAdresa(e.target.value)}
          />
        </Polje>
        {imaAdresu && (
          <div className="mt-3 space-y-3">
            <Dugme varijanta="sekundarno" onClick={() => void pronadji()} disabled={trazi}>
              {trazi ? tg("adresa_trazim") : tg("adresa_pronadji")}
            </Dugme>
            <MapaGazdinstava izbor={tacka} onIzbor={setTacka} centar={centar} zumCentra={pronadjeno ? 17 : 14} visina={340} />
          </div>
        )}
      </div>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      {poruka && <Obavestenje vrsta="info">{poruka}</Obavestenje>}
      <Dugme type="submit" velicina="lg" punaSirina disabled={radi || !mesto.trim()}>
        {t(sacuvano ? "sacuvaj" : "prikazi_na_mapi")}
      </Dugme>
    </form>
  );
}
