"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { dogadjaj } from "@/lib/analitika";
import { MAKS_POTVRDA } from "@/lib/potvrde-dnevno-pravila";
import { DANI, TERMINI, odgovaraSada, procitajDostupnost, spojeniTermini } from "@/lib/dostupnost-pravila";
import { profilHref } from "@/lib/profil-link";
import { vezeInostranogPoziva } from "@/lib/telefon-pravila";
import { intlTag } from "@/lib/format";
import Dugme, { klaseDugmeta } from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Filter from "@/components/ui/Filter";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { useDijalog } from "@/components/ui/Dijalog";

export type RedSpiska = {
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
  /** Pristao je da ga uvede onaj ko ga pozove, pa kod ne treba (čl. 15 st. 4). */
  bezKoda?: boolean;
  /** Baš ja sam otvorio poziv u poslednja 24 sata, pa smem da ga uvedem. */
  mozeUvodjenje?: boolean;
  /** Upisnik ZRNA koji traži potvrdu — prvi na spisku (čl. 8 st. 4; set 4.8.3). */
  prioritet?: boolean;
  /** Do kada Fondacija obezbeđuje poziv upisniku ZRNA. */
  rokPozivaDo?: string | null;
  /** Rok je prošao, a ime i broj niko nije otvorio — crveno, kao krug u meniju. */
  zakasnio?: boolean;
  /** Rok je prošao (otvaran ili ne): otvoren poziv dobija „Skini sa spiska" (čl. 12 st. 5). */
  rokProsao?: boolean;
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
 * 8–12; set 4.8.3). `pocetni` stiže sa stranom, da spisak stoji odmah; posle se osvežava
 * u pozadini, a bez njega (greška na serveru) traži se iz pregledača. Server odbija svakog ko nije član
 * Kola, pa se tada ne prikazuje ništa (gost Kola spisak ne vidi). Spisak stoji ceo, bez
 * dugmeta za ostatak; „Mogu sada" je samo filter (odluka vlasnika 27.12.2026, menja onu od 05.12.2026). Zahteve
 * radi potvrde (čl. 10 st. 1, 16) server šalje samo čuvarima Kola; upisnik ZRNA je prvi.
 *
 * 🔴 Ime i broj dolaze sa servera SAMO u odgovoru na „Otvori ime i broj" i drže se
 * samo u stanju ove komponente dok je poziv otvoren. Sidro `#zahtevi` ostaje zbog
 * starih linkova iz obaveštenja.
 *
 * „Razgovarali smo, uvedi u Kolo" (odluka vlasnika 31.12.2026) pojavi se kad se pritisne
 * „Pozovi", Viber ili WhatsApp, a ostaje 24 sata od otvaranja — i kad se ime i broj
 * sakriju, jer nekim telefonima internet ne radi tokom poziva. Ko je na spisak došao pre
 * tog pristanka uvodi se kodom.
 *
 * Kad je rok poziva prošao, onaj ko je poziv otvorio može korisnika da skine sa
 * spiska (dokaz stvarnosti čl. 12 st. 5); korisnik dobija obaveštenje i može ponovo.
 */
export default function SpisakZaPoziv({ pocetni, sadaServera }: { pocetni: RedSpiska[] | null; sadaServera: number }) {
  const t = useTranslations("spisak");
  const locale = useLocale();
  const [redovi, setRedovi] = useState<RedSpiska[] | null>(pocetni);
  const [otvoreno, setOtvoreno] = useState<Record<string, Otvoreno>>({});
  const [greska, setGreska] = useState<string | null>(null);
  const [radi, setRadi] = useState<string | null>(null);
  const [sada, setSada] = useState(sadaServera);
  const [samoSada, setSamoSada] = useState(false);
  const { dijalog, potvrdi } = useDijalog();
  const router = useRouter();
  const tv = useTranslations("verifikacija");
  const tc = useTranslations("common");
  /** Pritisnuto „Pozovi" u ovoj poseti — samo za prikaz dugmeta, ne beleži se. */
  const [pozvano, setPozvano] = useState<Record<string, boolean>>({});
  /** Kartica na kojoj je otvorena izjava o razgovoru. */
  const [izjavaZa, setIzjavaZa] = useState<string | null>(null);
  const [razgovarao, setRazgovarao] = useState(false);
  const [uveden, setUveden] = useState<{ pseudonim: string; upozorenje: number | null } | null>(null);

  const ucitaj = useCallback(async () => {
    const r = await fetch("/api/zahtev-razgovor", { cache: "no-store" }).catch(() => null);
    // Bez interneta (npr. dok traje poziv) spisak ostaje na ekranu kakav je bio.
    if (!r) return;
    if (!r.ok) {
      // Prolazna greška ne sklanja spisak sa ekrana; ko više ne sme da ga vidi, ne vidi ga.
      if (r.status === 401 || r.status === 403) setRedovi(null);
      return;
    }
    const d = await r.json();
    if (!d.clanKola) {
      setRedovi(null);
      return;
    }
    const lista: RedSpiska[] = d.zahtevi ?? [];
    setRedovi(lista);
    setSada(Date.now());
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
    setRadi(id);
    setGreska(null);
    const r = await fetch(`/api/zahtev-razgovor/${id}/broj`, {
      method: "POST",
      cache: "no-store",
    }).catch(() => null);
    setRadi(null);
    if (!r) {
      setGreska(tv("greska_mreza"));
      return;
    }
    if (!r.ok) {
      setGreska((await r.json().catch(() => ({}))).error ?? null);
      await ucitaj();
      return;
    }
    const o: Otvoreno = await r.json();
    setOtvoreno((pre) => ({ ...pre, [id]: o }));
    setSada(Date.now());
    await ucitaj();
  }

  async function zatvori(id: string) {
    setRadi(id);
    setGreska(null);
    const r = await fetch(`/api/zahtev-razgovor/${id}/broj`, { method: "DELETE" }).catch(() => null);
    setRadi(null);
    if (!r) {
      setGreska(tv("greska_mreza"));
      return;
    }
    setOtvoreno((pre) => {
      const ostaje = { ...pre };
      delete ostaje[id];
      return ostaje;
    });
    await ucitaj();
  }

  async function skini(id: string, pseudonim: string) {
    if (!(await potvrdi({ poruka: t("skini_potvrda", { pseudonim }), dugme: t("skini") }))) return;
    setRadi(id);
    setGreska(null);
    const r = await fetch(`/api/zahtev-razgovor/${id}/skini`, { method: "POST" }).catch(() => null);
    setRadi(null);
    if (!r) setGreska(tv("greska_mreza"));
    else if (!r.ok) setGreska((await r.json().catch(() => ({}))).error ?? null);
    await ucitaj();
  }

  async function uvedi(z: RedSpiska) {
    setRadi(z.id);
    setGreska(null);
    setUveden(null);
    const r = await fetch(`/api/zahtev-razgovor/${z.id}/uvedi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ potvrdaRazgovora: razgovarao }),
    }).catch(() => null);
    setRadi(null);
    if (!r) {
      setGreska(tv("greska_mreza"));
      return;
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setGreska(d.error ?? tv("greska_opsta"));
      await ucitaj();
      return;
    }
    dogadjaj("potvrda_data");
    setIzjavaZa(null);
    setRazgovarao(false);
    setUveden({
      pseudonim: d.verifikovaniPseudonim ?? z.clan.pseudonim,
      upozorenje: typeof d.upozorenjeDnevno === "number" ? d.upozorenjeDnevno : null,
    });
    await ucitaj();
    router.refresh();
  }

  if (redovi === null) return null;

  const preostalo = (otvorenDo: string) => {
    const s = Math.max(0, Math.floor((new Date(otvorenDo).getTime() - sada) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  const datum = (iso: string) =>
    new Date(iso).toLocaleDateString(intlTag(locale), { day: "numeric", month: "numeric", timeZone: "Europe/Belgrade" });
  /** Prazno kad mu odgovara uvek; zatečen slobodan tekst ide kako je napisan. */
  const kadaOdgovara = (zapis: string | null) => {
    const d = procitajDostupnost(zapis);
    if (!d) return zapis;
    const delovi: string[] = [];
    if (d.termini.length < TERMINI.length) delovi.push(t("sati", { sati: spojeniTermini(d.termini).join(", ") }));
    if (d.dani.length < DANI.length) delovi.push(t(d.dani[0] === "vikendom" ? "vikendom" : "radnim_danima"));
    return delovi.join(" · ");
  };
  // Poziv koji je otvoren baš meni ostaje na ekranu i kad mu vreme po filteru istekne.
  const moguSada = redovi.filter((z) => z.otvorenMeni || odgovaraSada(z.dostupnost, new Date(sada)));
  const prikazani = samoSada ? moguSada : redovi;
  // Redosled daje server (`redosledSpiska`); ovde se samo deli u grupe istim redom.
  const grupe = [
    { kljuc: "grupa_zrno", redovi: prikazani.filter((z) => z.prioritet) },
    { kljuc: "grupa_kasne", redovi: prikazani.filter((z) => !z.prioritet && z.zakasnio) },
    { kljuc: "grupa_ostali", redovi: prikazani.filter((z) => !z.prioritet && !z.zakasnio) },
  ].filter((g) => g.redovi.length > 0);

  return (
    <Kartica id="zahtevi" className="space-y-4 scroll-mt-20">
      {dijalog}
      <NaslovSekcije opis={redovi.length > 0 ? t("opis_clan_kola") : undefined}>{t("naslov")}</NaslovSekcije>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      {uveden && (
        <Obavestenje vrsta="uspeh">
          <span className="font-semibold">@{uveden.pseudonim}</span> {tv("vn_uspeh_opis_uvodjenje")}
          {uveden.upozorenje !== null && (
            <span className="mt-2 block">{tv("vn_upozorenje_posle", { redni: uveden.upozorenje, maks: MAKS_POTVRDA })}</span>
          )}
        </Obavestenje>
      )}
      {redovi.length === 0 ? (
        <p className="text-sm text-kolo-muted">{t("prazan")}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Filter ukljucen={!samoSada} onClick={() => setSamoSada(false)}>{t("svi_n", { n: redovi.length })}</Filter>
            <Filter ukljucen={samoSada} onClick={() => setSamoSada(true)}>{t("mogu_sada_n", { n: moguSada.length })}</Filter>
          </div>
          {prikazani.length === 0 && <p className="text-sm text-kolo-muted">{t("niko_sada")}</p>}
        </>
      )}
      {grupe.map((g) => (
        <section key={g.kljuc} className="space-y-2">
          {(grupe.length > 1 || g.kljuc !== "grupa_ostali") && (
            <NaslovSekcije varijanta="oznaka" nivo={3}>{t(g.kljuc)}</NaslovSekcije>
          )}
          <ul className="space-y-2">
          {g.redovi.map((z) => {
            const o = otvoreno[z.id];
            const inostrani = o ? vezeInostranogPoziva(o.telefon, z.mesto) : null;
            // Dok su ime i broj na ekranu, dugme čeka „Pozovi"; kad se sakriju, ostaje onome ko ih je otvorio.
            const uvodjenje = !!z.mozeUvodjenje && (!o || !!pozvano[z.id]);
            const zovem = () => setPozvano((pre) => ({ ...pre, [z.id]: true }));
            const kada = kadaOdgovara(z.dostupnost);
            const kasniDana = z.rokPozivaDo ? Math.max(1, Math.floor((sada - new Date(z.rokPozivaDo).getTime()) / 86_400_000)) : 0;
            return (
              <li key={z.id} className="space-y-3 rounded-kontrola bg-kolo-bg p-4">
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link href={profilHref(z.clan)} className="min-w-0 break-words text-base font-semibold text-kolo-green-700 hover:underline">
                      {z.clan.pseudonim}
                    </Link>
                    {z.rokPozivaDo && (
                      <span className={`shrink-0 text-xs ${z.zakasnio ? "font-semibold text-kolo-danger" : "text-kolo-muted"}`}>
                        {z.zakasnio
                          ? t("kasni_n", { n: kasniDana })
                          : t(z.rokProsao ? "rok_prosao" : "rok_do", { datum: datum(z.rokPozivaDo) })}
                      </span>
                    )}
                  </div>
                  {/* „Traži razgovor" se ne ispisuje: to važi za svakoga na spisku. */}
                  <p className="text-sm text-kolo-muted">
                    {[z.mesto, z.osnov === "ZAHTEV" ? null : t(`osnov_${z.osnov.toLowerCase()}`)].filter(Boolean).join(" · ")}
                  </p>
                  {z.opis && <p className="text-sm text-kolo-text whitespace-pre-line break-words">{z.opis}</p>}
                  {kada && <p className="text-sm font-medium text-kolo-text">{kada}</p>}
                </div>
                {o ? (
                  <div className="space-y-3 rounded-kontrola bg-kolo-green-50 p-4">
                    <div>
                      {o.imePrezime ? (
                        <p className="text-base font-semibold text-kolo-text select-all">{o.imePrezime}</p>
                      ) : (
                        <p className="text-sm text-kolo-muted">{t("ime_nije_upisano")}</p>
                      )}
                      <p className="text-xl font-semibold tabular-nums text-kolo-text select-all">{o.telefon}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a href={`tel:${o.telefon.replace(/[^0-9+]/g, "")}`} onClick={zovem} className={`${klaseDugmeta({ velicina: "lg" })} flex-1`}>
                        {t("pozovi")}
                      </a>
                      {inostrani && (
                        <>
                          <a href={inostrani.viber} onClick={zovem} className={`${klaseDugmeta({ velicina: "lg" })} flex-1`}>Viber</a>
                          <a href={inostrani.whatsapp} onClick={zovem} target="_blank" rel="noopener noreferrer" className={`${klaseDugmeta({ velicina: "lg" })} flex-1`}>WhatsApp</a>
                        </>
                      )}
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
                    {!z.bezKoda && (
                      <p className="text-sm text-kolo-text">
                        {z.osnov === "POTVRDA" ? t("posle_razgovora_potvrda") : t("posle_razgovora")}
                      </p>
                    )}
                    {z.osnov !== "POTVRDA" && <p className="text-xs text-kolo-muted">{t("sumnja")}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-kolo-muted tabular-nums">
                        {t("otvoreno_do", {
                          vreme: new Date(o.otvorenDo).toLocaleTimeString(intlTag(locale), {
                            hour: "2-digit",
                            minute: "2-digit",
                          }),
                        })}{" "}
                        ({preostalo(o.otvorenDo)})
                      </span>
                      <div className="flex flex-wrap gap-2">
                      {z.rokProsao && (
                        <Dugme varijanta="sekundarno" velicina="sm" onClick={() => skini(z.id, z.clan.pseudonim)} disabled={radi === z.id}>
                          {t("skini")}
                        </Dugme>
                      )}
                      <Dugme varijanta="sekundarno" velicina="sm" onClick={() => zatvori(z.id)} disabled={radi === z.id}>
                        {t("zatvori")}
                      </Dugme>
                      </div>
                    </div>
                  </div>
                ) : z.zakljucan ? (
                  <p className="text-xs text-kolo-muted">{t("zakljucan")}</p>
                ) : (
                  <Dugme punaSirina onClick={() => otvori(z.id)} disabled={radi === z.id}>
                    {z.otvorenMeni ? t("prikazi_ponovo") : t("otvori")}
                  </Dugme>
                )}
                {uvodjenje && izjavaZa !== z.id && (
                  <div className="space-y-1">
                    <Dugme punaSirina velicina="lg" onClick={() => { setIzjavaZa(z.id); setRazgovarao(false); }} disabled={radi === z.id}>
                      {t("razgovarali_dugme")}
                    </Dugme>
                    <p className="text-xs text-kolo-muted">{t("razgovarali_napomena")}</p>
                  </div>
                )}
                {uvodjenje && izjavaZa === z.id && (
                  <div className="space-y-3 rounded-kontrola border border-kolo-border p-4">
                    <label className="flex items-start gap-2 text-sm text-kolo-text">
                      <input type="checkbox" className="mt-0.5" checked={razgovarao} onChange={(e) => setRazgovarao(e.target.checked)} />
                      <span>{t("razgovarali_izjava")}</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Dugme onClick={() => uvedi(z)} disabled={!razgovarao || radi === z.id}>{tv("vn_dugme_uvedi")}</Dugme>
                      <Dugme varijanta="sekundarno" onClick={() => setIzjavaZa(null)} disabled={radi === z.id}>{tc("otkazi")}</Dugme>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
          </ul>
        </section>
      ))}
    </Kartica>
  );
}
