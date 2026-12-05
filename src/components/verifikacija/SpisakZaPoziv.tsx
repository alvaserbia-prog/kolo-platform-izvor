"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { BROJ_OTVOREN_MINUTA } from "@/lib/nov-clan-pravila";
import { profilHref } from "@/lib/profil-link";
import { intlTag } from "@/lib/format";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";

/** Koliko zahteva se vidi pre „Prikaži sve". */
const PRVIH = 5;

type Red = {
  id: string;
  osnov: string;
  mesto: string | null;
  opis: string | null;
  dostupnost: string | null;
  createdAt: string;
  clan: { id: string; pseudonim: string };
  zakljucan: boolean;
  otvorenMeni: boolean;
  otvorenDo: string | null;
  /** Upisnik ZRNA koji traži potvrdu — prvi na spisku (čl. 8 st. 4; set 4.8.3). */
  prioritet?: boolean;
  /** Do kada Fondacija obezbeđuje poziv upisniku ZRNA. */
  rokPozivaDo?: string | null;
  /** Rok je prošao, a ime i broj niko nije otvorio — crveno, kao krug u meniju. */
  zakasnio?: boolean;
  /** Naziv gazdinstva koje čeka razgovor radi odobrenja (gazd. čl. 8 st. 2). */
  gazdinstvo?: string | null;
};

type Otvoreno = {
  imePrezime: string | null;
  telefon: string;
  otvorenDo: string;
  /** Poklapanje sa drugim nalozima (N4-M2): mesto drugog naloga, nikad njegov pseudonim. */
  oznake?: { istiTelefon: boolean; istoImeMesta: string[] };
};

/**
 * „Žele da ih neko nazove" — spisak za poziv za člana Kola (dokaz stvarnosti čl.
 * 8–12; set 4.8.3). Bez propova; server odbija svakog ko nije član
 * Kola, pa se tada ne prikazuje ništa (gost Kola spisak ne vidi). Zahteve
 * radi potvrde (čl. 10 st. 1, 16) server šalje samo čuvarima Kola; upisnik ZRNA je prvi.
 * Kod nosioca gazdinstva član Kola posle razgovora beleži i razgovor radi odobrenja
 * gazdinstva (gazd. čl. 8 st. 2) — jedan razgovor.
 *
 * 🔴 Ime i broj dolaze sa servera SAMO u odgovoru na „Otvori ime i broj" i drže se
 * samo u stanju ove komponente dok je poziv otvoren. Sidro `#zahtevi` ostaje zbog
 * starih linkova iz obaveštenja.
 */
export default function SpisakZaPoziv() {
  const t = useTranslations("spisak");
  const locale = useLocale();
  const [redovi, setRedovi] = useState<Red[] | null>(null);
  const [otvoreno, setOtvoreno] = useState<Record<string, Otvoreno>>({});
  const [greska, setGreska] = useState<string | null>(null);
  const [radi, setRadi] = useState<string | null>(null);
  const [sada, setSada] = useState(() => Date.now());
  const [sumnja, setSumnja] = useState<Record<string, boolean>>({});
  const [zabelezeno, setZabelezeno] = useState<Record<string, boolean>>({});
  // Izjava o poverljivosti pre prvog otvaranja (dokaz stvarnosti čl. 10 st. 3; S2-M1).
  const [poverljivostData, setPoverljivostData] = useState(true);
  const [izjava, setIzjava] = useState(false);
  // Klik na „Otvori ime i broj" bez izjave ne gasi dugme, nego vodi do kućice
  // (odluka vlasnika 05.12.2026: dugme se ne gasi zbog nepotpunog obrasca).
  const [traziIzjavu, setTraziIzjavu] = useState(false);
  const izjavaRef = useRef<HTMLInputElement>(null);
  // Prvih nekoliko zahteva, ostali iza „Prikaži sve" (odluka vlasnika 05.12.2026):
  // spisak od 40 i više zahteva gurao je „Poznajemo se" hiljadama piksela niže.
  const [sviVidljivi, setSviVidljivi] = useState(false);

  const ucitaj = useCallback(async () => {
    const r = await fetch("/api/zahtev-razgovor", { cache: "no-store" });
    if (!r.ok) {
      setRedovi(null);
      return;
    }
    const d = await r.json();
    if (!d.clanKola) {
      setRedovi(null);
      return;
    }
    const lista: Red[] = d.zahtevi ?? [];
    setRedovi(lista);
    setPoverljivostData(d.poverljivostData !== false);
    // Ime i broj se čuvaju samo za pozive koji su posmatraču i dalje otvoreni.
    setOtvoreno((pre) => {
      const ostaje: Record<string, Otvoreno> = {};
      for (const z of lista) if (z.otvorenMeni && pre[z.id]) ostaje[z.id] = pre[z.id];
      return ostaje;
    });
  }, []);

  useEffect(() => {
    void ucitaj();
    const i = setInterval(() => void ucitaj(), 60_000);
    return () => clearInterval(i);
  }, [ucitaj]);

  // Odbrojavanje: kad rok istekne, ime i broj nestaju sa ekrana.
  useEffect(() => {
    if (Object.keys(otvoreno).length === 0) return;
    const i = setInterval(() => {
      const n = Date.now();
      setSada(n);
      setOtvoreno((pre) => {
        const ostaje: Record<string, Otvoreno> = {};
        let promena = false;
        for (const [id, o] of Object.entries(pre)) {
          if (new Date(o.otvorenDo).getTime() > n) ostaje[id] = o;
          else promena = true;
        }
        return promena ? ostaje : pre;
      });
    }, 1_000);
    return () => clearInterval(i);
  }, [otvoreno]);

  async function otvori(id: string) {
    if (!poverljivostData && !izjava) {
      setTraziIzjavu(true);
      izjavaRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      izjavaRef.current?.focus();
      return;
    }
    setRadi(id);
    setGreska(null);
    const r = await fetch(`/api/zahtev-razgovor/${id}/broj`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ poverljivost: izjava }),
    });
    setRadi(null);
    if (!r.ok) {
      setGreska((await r.json().catch(() => ({}))).error ?? null);
      await ucitaj();
      return;
    }
    const o: Otvoreno = await r.json();
    setPoverljivostData(true);
    setOtvoreno((pre) => ({ ...pre, [id]: o }));
    setSada(Date.now());
    await ucitaj();
  }

  async function zatvori(id: string) {
    setRadi(id);
    await fetch(`/api/zahtev-razgovor/${id}/broj`, { method: "DELETE" });
    setRadi(null);
    setOtvoreno((pre) => {
      const ostaje = { ...pre };
      delete ostaje[id];
      return ostaje;
    });
    await ucitaj();
  }

  async function zabeleziGazdinstvo(id: string) {
    setRadi(id);
    setGreska(null);
    const r = await fetch(`/api/zahtev-razgovor/${id}/gazdinstvo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sumnja: !!sumnja[id] }),
    });
    setRadi(null);
    if (!r.ok) {
      setGreska((await r.json().catch(() => ({}))).error ?? null);
      return;
    }
    setZabelezeno((pre) => ({ ...pre, [id]: true }));
    await ucitaj();
  }

  if (redovi === null) return null;

  const preostalo = (otvorenDo: string) => {
    const s = Math.max(0, Math.floor((new Date(otvorenDo).getTime() - sada) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  return (
    <Kartica id="zahtevi" className="space-y-3 scroll-mt-20">
      <NaslovSekcije opis={t("opis_clan_kola", { minuta: BROJ_OTVOREN_MINUTA })}>{t("naslov")}</NaslovSekcije>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      {!poverljivostData && redovi.length > 0 && (
        <div className="space-y-1">
          <label
            className={`flex items-start gap-2 rounded-kontrola bg-kolo-bg p-3 text-sm text-kolo-text cursor-pointer ${
              traziIzjavu && !izjava ? "ring-2 ring-kolo-gold-600" : ""
            }`}
          >
            <input
              ref={izjavaRef}
              type="checkbox"
              checked={izjava}
              onChange={(e) => { setIzjava(e.target.checked); if (e.target.checked) setTraziIzjavu(false); }}
              className="mt-0.5 h-4 w-4 accent-kolo-green-700"
            />
            <span>{t("izjava_poverljivosti")}</span>
          </label>
          {traziIzjavu && !izjava && <p className="text-xs font-medium text-kolo-gold-700">{t("izjava_potrebna")}</p>}
        </div>
      )}
      {/* Jedno upozorenje za ceo spisak; uz zahtev samo sitna oznaka roka. */}
      {redovi.some((z) => z.zakasnio) && (
        <Obavestenje vrsta="upozorenje">{t("zakasnelih_n", { n: redovi.filter((z) => z.zakasnio).length })}</Obavestenje>
      )}
      {redovi.length === 0 ? (
        <p className="text-sm text-kolo-muted">{t("prazan")}</p>
      ) : (
        <>
        <ul className="divide-y divide-kolo-border">
          {(sviVidljivi ? redovi : redovi.slice(0, PRVIH)).map((z) => {
            const o = otvoreno[z.id];
            return (
              <li key={z.id} className="py-3 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={profilHref(z.clan)} className="text-sm font-semibold text-kolo-green-700 hover:underline">
                    {z.clan.pseudonim}
                  </Link>
                  <span className="text-xs text-kolo-muted">
                    {t(`osnov_${z.osnov.toLowerCase()}`)}
                    {z.mesto ? ` · ${z.mesto}` : ""}
                  </span>
                </div>
                {z.rokPozivaDo && (
                  <p className={z.zakasnio ? "text-xs text-kolo-danger" : z.prioritet ? "text-xs font-semibold text-kolo-gold-700" : "text-xs text-kolo-muted"}>
                    {t(z.zakasnio ? "rok_prosao" : z.prioritet ? "prioritet_zrno" : "rok_poziva", { datum: new Date(z.rokPozivaDo).toLocaleDateString(intlTag(locale)).replace(/\.$/, "") })}
                  </p>
                )}
                {z.opis && <p className="text-sm text-kolo-text whitespace-pre-line break-words">{z.opis}</p>}
                {z.dostupnost && (
                  <p className="text-xs text-kolo-muted">
                    {t("dostupan")}: {z.dostupnost}
                  </p>
                )}
                {o ? (
                  <div className="space-y-2 rounded-kontrola bg-kolo-green-50 px-3 py-2">
                    {o.imePrezime ? (
                      <p className="text-sm font-semibold text-kolo-text select-all">{o.imePrezime}</p>
                    ) : (
                      <p className="text-xs text-kolo-muted">{t("ime_nije_upisano")}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={`tel:${o.telefon.replace(/[^0-9+]/g, "")}`}
                        className="text-base font-semibold text-kolo-text select-all"
                      >
                        {o.telefon}
                      </a>
                      <span className="text-xs text-kolo-muted tabular-nums">
                        {t("otvoreno_do", {
                          vreme: new Date(o.otvorenDo).toLocaleTimeString(intlTag(locale), {
                            hour: "2-digit",
                            minute: "2-digit",
                          }),
                        })}{" "}
                        ({preostalo(o.otvorenDo)})
                      </span>
                      <Dugme varijanta="sekundarno" velicina="sm" onClick={() => zatvori(z.id)} disabled={radi === z.id}>
                        {t("zatvori")}
                      </Dugme>
                    </div>
                    {/* Poklapanje nije zabrana (dokaz stvarnosti čl. 13 st. 3) — informacija. */}
                    {o.oznake && (o.oznake.istiTelefon || o.oznake.istoImeMesta.length > 0) && (
                      <Obavestenje vrsta="info">
                        {o.oznake.istiTelefon && <span className="block">{t("oznaka_isti_telefon")}</span>}
                        {o.oznake.istoImeMesta.length > 0 && (
                          <span className="block">
                            {t("oznaka_isto_ime", {
                              mesta: o.oznake.istoImeMesta.map((m) => m || t("oznaka_mesto_nepoznato")).join(", "),
                            })}
                          </span>
                        )}
                        <span className="block text-xs">{t("oznaka_objasnjenje")}</span>
                      </Obavestenje>
                    )}
                    <p className="text-xs text-kolo-muted">
                      {z.osnov === "POTVRDA" ? t("posle_razgovora_potvrda") : t("posle_razgovora")}
                    </p>
                    {z.gazdinstvo && !zabelezeno[z.id] && (
                      <div className="space-y-2 border-t border-kolo-border pt-2">
                        <p className="text-xs text-kolo-text">{t("gazdinstvo_razgovor", { naziv: z.gazdinstvo })}</p>
                        <label className="flex items-start gap-2 text-xs text-kolo-text">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={!!sumnja[z.id]}
                            onChange={(e) => setSumnja((p) => ({ ...p, [z.id]: e.target.checked }))}
                          />
                          <span>{t("gazdinstvo_sumnja")}</span>
                        </label>
                        <Dugme varijanta="sekundarno" velicina="sm" onClick={() => zabeleziGazdinstvo(z.id)} disabled={radi === z.id}>
                          {t("gazdinstvo_zabelezi")}
                        </Dugme>
                      </div>
                    )}
                    {zabelezeno[z.id] && <p className="text-xs text-kolo-green-700">{t("gazdinstvo_zabelezeno")}</p>}
                  </div>
                ) : z.zakljucan ? (
                  <p className="text-xs text-kolo-muted">{t("zakljucan")}</p>
                ) : (
                  <Dugme velicina="sm" onClick={() => otvori(z.id)} disabled={radi === z.id}>
                    {z.otvorenMeni ? t("prikazi_ponovo") : t("otvori")}
                  </Dugme>
                )}
              </li>
            );
          })}
        </ul>
        {!sviVidljivi && redovi.length > PRVIH && (
          <Dugme varijanta="sekundarno" velicina="sm" onClick={() => setSviVidljivi(true)}>
            {t("prikazi_sve", { n: redovi.length })}
          </Dugme>
        )}
        </>
      )}
    </Kartica>
  );
}
