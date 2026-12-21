"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Dugme from "@/components/ui/Dugme";
import Kartica from "@/components/ui/Kartica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Obavestenje from "@/components/ui/Obavestenje";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import Stranica from "@/components/ui/Stranica";
import LokacijaSearch from "@/components/LokacijaSearch";

type Podaci = { imePrezime: string; telefon: string; mesto: string; cimeSeBavi: string; doprinos: string; zasto: string };

/**
 * Tim Kola kao poziv da se čovek priključi (odluka vlasnika 20.12.2026, stavka 139): kratko
 * predstavljanje i „javićemo ti se". Sektori i odseci se ne prikazuju dok se prvi odsek ne
 * otvori (ništa nije obrisano). Ime, telefon i mesto se sami popune ako ih nalog već ima.
 * Podaci iz prijave: operativni čl. 28 st. 6, Politika čl. 30 st. 6, radnja br. 30.
 */
export default function PrijavaZaTim({ pocetno, poslato }: { pocetno: Podaci; poslato: boolean }) {
  const t = useTranslations("timKola");
  const router = useRouter();
  const [p, setP] = useState<Podaci>(pocetno);
  const [gotovo, setGotovo] = useState(poslato);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const postavi = (k: keyof Podaci, v: string) => setP((s) => ({ ...s, [k]: v }));

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    setRadi(true);
    setGreska(null);
    const r = await fetch("/api/tim-kola/prijava", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    }).catch(() => null);
    setRadi(false);
    if (!r?.ok) {
      const d = await r?.json().catch(() => ({}));
      setGreska(d?.error ?? t("prijava_greska"));
      return;
    }
    setGotovo(true);
    router.refresh();
  }

  async function povuci() {
    setRadi(true);
    await fetch("/api/tim-kola/prijava", { method: "DELETE" }).catch(() => null);
    setRadi(false);
    setGotovo(false);
    router.refresh();
  }

  return (
    <Stranica sirina="uska">
      <NaslovStranice naslov={t("prijava_naslov")} opis={gotovo ? undefined : t("prijava_uvod")} />
      {gotovo ? (
        <Kartica padding="lg" className="space-y-4">
          <p className="text-sm text-kolo-text">{t("prijava_hvala")}</p>
          <div className="flex flex-wrap gap-3">
            <Dugme varijanta="sekundarno" onClick={() => setGotovo(false)}>{t("prijava_izmeni")}</Dugme>
            <Dugme varijanta="tiho" disabled={radi} onClick={povuci}>{t("prijava_povuci")}</Dugme>
          </div>
        </Kartica>
      ) : (
        <Kartica padding="lg">
          <form onSubmit={posalji} className="space-y-4">
            <Polje oznaka={t("prijava_ime")}>
              <input className={KLASE_UNOSA} value={p.imePrezime} onChange={(e) => postavi("imePrezime", e.target.value)} required autoComplete="name" />
            </Polje>
            <Polje oznaka={t("prijava_telefon")}>
              <input className={KLASE_UNOSA} type="tel" value={p.telefon} onChange={(e) => postavi("telefon", e.target.value)} required autoComplete="tel" />
            </Polje>
            <Polje oznaka={t("prijava_mesto")}>
              <LokacijaSearch value={p.mesto} onChange={(v) => postavi("mesto", v)} vanSrbije />
            </Polje>
            {(["cimeSeBavi", "doprinos", "zasto"] as const).map((k) => (
              <Polje key={k} oznaka={t(`prijava_${k}`)}>
                <textarea className={`${KLASE_UNOSA} min-h-24`} maxLength={600} value={p[k]} onChange={(e) => postavi(k, e.target.value)} required />
              </Polje>
            ))}
            <p className="text-sm text-kolo-muted">{t("prijava_javicemo")}</p>
            {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
            <Dugme type="submit" disabled={radi}>{t("prijava_posalji")}</Dugme>
          </form>
        </Kartica>
      )}
    </Stranica>
  );
}
