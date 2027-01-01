"use client";

import { usePamcenjePovratka, useZapamcenoStanje } from "@/hooks/useZapamcenoStanje";
import { adresaSlikeOglasa } from "@/lib/slika-oglasa-pravila";
import { useState, useMemo, useCallback, useEffect, useRef, memo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useStanjeUAdresi, upisiUAdresu } from "@/hooks/useStanjeUAdresi";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import SlikaOglasa from "@/components/SlikaOglasa";
import Pseudonim from "@/components/Pseudonim";
import FilterKategorija, { IzabraneKategorije } from "@/components/FilterKategorija";
import { formatCenaGlavni, iznosZaJedinicu, prikaziJedinicuCene } from "@/lib/cena-oglas";
import { kategorijaKljuc, kategorijaEmoji } from "@/lib/kategorije";
import { RADIJUSI_KM, koordinateZaMesto, najblizaUdaljenost, radijusIzTeksta } from "@/lib/udaljenost";
import { NEIZABRANO, mestoOdgovara } from "@/lib/naselje";
import LokacijaSearch from "@/components/LokacijaSearch";
import { mestaOglasa } from "@/lib/mesta-pravila";
import { GRAD_BEOGRAD, jeUBeogradu, mestoUIzboru } from "@/lib/beograd-pravila";
import { PISI_PARAM } from "@/lib/kontakt-oglas";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { intlTag } from "@/lib/format";
import { IZNOS_DOMACA_HRANA, MIN_OGLASA_DOMACE_HRANE } from "@/lib/domaca-hrana-pravila";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Segmenti from "@/components/ui/Segmenti";
import NaslovStranice from "@/components/ui/NaslovStranice";
import { klaseKartice } from "@/components/ui/Kartica";
import Filter, { klaseFiltera } from "@/components/ui/Filter";
import Pecat from "@/components/ui/Pecat";
import Ucitavanje from "@/components/ui/Ucitavanje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { filtrirajVaucere, kategorijaVaucera, mestaVaucera, zbirVaucera, type VaucerZaFilter } from "@/lib/vaucer-filter-pravila";
import { DRZAVE_U_FILTERU, NAZIV_DRZAVE, OZNAKE, drzavaMesta, type Drzava } from "@/lib/drzava-pravila";

// Samo oblik podataka; kod se ne uvozi.
import type { PocetniVauceri } from "@/app/(app)/vauceri/VauceriKlijent";
import type { PocetniProgram } from "@/components/lanac/VauceriPrograma";
import { SaZnakom, UnosPoena, usePoen } from "@/components/Mera";

// Treći tab; kod se učitava tek kad se otvori.
const VauceriKlijent = dynamic(() => import("@/app/(app)/vauceri/VauceriKlijent"), {
  loading: () => <Ucitavanje className="py-12 text-center" />,
});

type TabPijace = "PONUDA" | "POTRAZNJA" | "VAUCERI";

interface Listing {
  id: string;
  title: string;
  description: string;
  tip: string;
  cenaTip: string;
  price: number | null;
  cenaDo: number | null;
  category: string;
  slike: number;
  oznakaSlike: string | null;
  location: string | null;
  /** Dodatna mesta oglasa (uz `location`); filter i prikaz čitaju sva kroz `mestaOglasa`. */
  dodatnaMesta?: string[];
  createdAt: string;
  sellerId: string;
  sellerPseudonim: string;
  sellerVerified: boolean;
  /** Domaća hrana odobrenog proizvođača (`jeDomace`). */
  domace?: boolean;
}

interface Props {
  listings: Listing[];
  /** Server ima još oglasa posle prve strane (dugme „Pokaži još"). */
  imaJos?: boolean;
  /** Tačan broj vidljivih oglasa po vrsti i kategoriji (server, `ucitajOglasePijace`). */
  poKategoriji?: Record<"ponuda" | "potraznja", Record<string, number>> | null;
  /** Slobodni vaučeri u ponudi — broj na trećem tabu (`brojVauceraUPonudi`). */
  brojVaucera?: number;
  ocitavaVaucere?: boolean;
  vauceriZatvoreni?: Drzava | null;
  /** Oglasi jednog korisnika (`?oglasivac=`, sa profila) — ide i uz naredne strane. */
  oglasivacId?: string | null;
  isVerified: boolean;
  // Da li je posetilac prijavljen. Bez ovoga je dugme na kartici nudilo
  // verifikaciju i onome ko još nema nalog — korak koji ne može ni da počne.
  prijavljen?: boolean;
  /** Korisnik već ima bar jedan oglas — traka „Postavi svoj prvi oglas" se ne prikazuje. */
  imaOglas?: boolean;
  // Predizabrane kategorije iz URL-a (?kat=slug1,slug2) — validirane na serveru.
  initialKat?: string[];
  // Kategorije koje ulogovani korisnik prati (za „Samo praćene" u filteru kategorija).
  pracene?: string[];
  // Lokacija iz profila ulogovanog korisnika — početna referenca za udaljenost.
  mojaLokacija?: string | null;
  /** Vaučeri pročitani uz stranu — samo kad je otvorena na tabu Vaučeri. */
  pocetniVauceri?: PocetniVauceri | null;
  pocetniProgram?: PocetniProgram | null;
}

export default function PijacaKlijent({
  listings: prvaStrana,
  imaJos: imaJosNaPocetku = false,
  poKategoriji = null,
  brojVaucera = 0,
  ocitavaVaucere = false,
  vauceriZatvoreni = null,
  oglasivacId = null,
  isVerified,
  prijavljen = true,
  imaOglas = false,
  initialKat = [],
  pracene = [],
  mojaLokacija = null,
  pocetniVauceri = null,
  pocetniProgram = null,
}: Props) {
  const t = useTranslations("pijaca");
  const tHrana = useTranslations("domaca_hrana");
  const locale = useLocale();
  const { poen } = usePoen();
  const router = useRouter();
  // „Pokaži još": naredne strane se dopisuju na prvu, a svi filteri i brojači rade
  // nad celim učitanim spiskom. Server bira oglase istim upitom kao za prvu stranu
  // (`GET /api/pijaca/jos`, `ucitajOglasePijace`).
  const [listings, setListings] = useState<Listing[]>(prvaStrana);
  const [imaJos, setImaJos] = useState(imaJosNaPocetku);
  const [ucitavaJos, setUcitavaJos] = useState(false);
  const [greskaJos, setGreskaJos] = useState(false);
  // Nastavak se traži od poslednjeg oglasa sa STRANE, ne od poslednjeg na spisku:
  // pretraga i filter države dopisuju i starije oglase.
  const [kursor, setKursor] = useState(prvaStrana[prvaStrana.length - 1]?.id ?? null);
  const pokaziJos = useCallback(async () => {
    if (!kursor || ucitavaJos) return;
    setUcitavaJos(true);
    setGreskaJos(false);
    try {
      const upit = new URLSearchParams({ posle: kursor });
      if (oglasivacId) upit.set("oglasivac", oglasivacId);
      const res = await fetch(`/api/pijaca/jos?${upit}`);
      if (!res.ok) throw new Error();
      const data: { oglasi: Listing[]; imaJos: boolean; iznova?: boolean } = await res.json();
      if (data.iznova) {
        router.refresh();
        return;
      }
      setListings((pre) => {
        const vec = new Set(pre.map((l) => l.id));
        return [...pre, ...data.oglasi.filter((l) => !vec.has(l.id))];
      });
      setImaJos(data.imaJos);
      setKursor(data.oglasi[data.oglasi.length - 1]?.id ?? kursor);
    } catch {
      setGreskaJos(true);
    } finally {
      setUcitavaJos(false);
    }
  }, [kursor, ucitavaJos, oglasivacId, router]);
  // Pretraga među svim oglasima (186): dok nisu učitane sve strane, server traži i u
  // ostalima, a nađeni oglasi se dopisuju na spisak (isti upit, `ucitajOglasePijace`).
  const trazeno = useRef(new Set<string>());
  const [trazi, setTrazi] = useState(false);
  // Završeni upiti: `true` kad su oglasi stigli, `false` kad upit nije uspeo.
  const [ishodi, setIshodi] = useState<Record<string, boolean>>({});
  const traziNaServeru = useCallback(async (parametri: Record<string, string>) => {
    const kljuc = kljucUpita(parametri);
    if (trazeno.current.has(kljuc)) return;
    trazeno.current.add(kljuc);
    setTrazi(true);
    let uspeo = false;
    try {
      const upit = new URLSearchParams(parametri);
      if (oglasivacId) upit.set("oglasivac", oglasivacId);
      const res = await fetch(`/api/pijaca/jos?${upit}`);
      if (!res.ok) throw new Error();
      const data: { oglasi: Listing[] } = await res.json();
      setListings((pre) => {
        const vec = new Set(pre.map((l) => l.id));
        return [...pre, ...data.oglasi.filter((l) => !vec.has(l.id))];
      });
      uspeo = true;
    } catch {
      trazeno.current.delete(kljuc);
    } finally {
      setTrazi(false);
      setIshodi((pre) => ({ ...pre, [kljuc]: uspeo }));
    }
  }, [oglasivacId]);
  const [selektovaneKat, setSelektovaneKat] = useState<string[]>(initialKat);
  // „Nazad" sa oglasa zatiče sve strane učitane dugmetom „Pokaži još" (zahtev vlasnika
  // 26.12.2026). Prva strana je sa servera, pa njeni oglasi imaju prednost nad zapamćenim.
  usePamcenjePovratka(
    `pijaca:${oglasivacId ?? ""}`,
    useMemo(() => ({ listings, imaJos, kursor, ishodi, selektovaneKat }), [listings, imaJos, kursor, ishodi, selektovaneKat]),
    (z) => {
      const vec = new Set(prvaStrana.map((l) => l.id));
      setListings([...prvaStrana, ...z.listings.filter((l) => !vec.has(l.id))]);
      setImaJos(z.imaJos);
      setKursor(z.kursor);
      setIshodi(z.ishodi);
      for (const [k, uspeo] of Object.entries(z.ishodi)) if (uspeo) trazeno.current.add(k);
      // Prop pri povratku nosi adresu kakva je bila pre izbora kategorija.
      setSelektovaneKat(z.selektovaneKat);
    },
  );

  // Filteri žive u adresi (vidi `useStanjeUAdresi`): „nazad" sa oglasa vraća
  // isti izbor — tab, pretragu, sort, cenu i mesta — a ne celu Pijacu iznova.
  const [tipIzAdrese, postaviTip] = useStanjeUAdresi("tip", "PONUDA");
  const tipPrikaza: TabPijace = tipIzAdrese === "POTRAZNJA" || tipIzAdrese === "VAUCERI" ? tipIzAdrese : "PONUDA";
  const jePotraznja = tipPrikaza === "POTRAZNJA";
  // Treći tab ima istu formu (pretraga, kategorije, filteri), samo rade nad vaučerima
  // (odluka vlasnika 22.12.2026). Vaučere učitava `VauceriKlijent` i javlja ih ovde.
  const jeVauceri = tipPrikaza === "VAUCERI";
  const [vauceri, setVauceri] = useState<VaucerZaFilter[] | null>(null);
  const setTipPrikaza = (v: TabPijace) => {
    // Spisak jednog oglašivača nema svoje vaučere: tab otvara celu ponudu.
    if (v === "VAUCERI" && oglasivacId) router.push("/pijaca?tip=VAUCERI");
    else postaviTip(v);
  };
  const [pretraga, setPretraga] = useStanjeUAdresi("q");
  useEffect(() => {
    const q = (pretraga ?? "").trim();
    if (jeVauceri || !imaJos || q.length < 2) return;
    const tajmer = setTimeout(() => void traziNaServeru({ q }), 350);
    return () => clearTimeout(tajmer);
  }, [pretraga, imaJos, traziNaServeru, jeVauceri]);
  const [sort, setSort] = useStanjeUAdresi("sort", "novo");
  const [minCena, setMinCena] = useStanjeUAdresi("od");
  const [maxCena, setMaxCena] = useStanjeUAdresi("do");
  // Otvoren je najviše jedan meni filtera: novi zatvara prethodni, da se ne preklapaju
  // (odluka vlasnika 25.12.2026).
  const [meni, setMeni] = useState<MeniFiltera | null>(null);
  const prebaciMeni = (m: MeniFiltera) => {
    setTrazenoMesto("");
    setMeni((v) => (v === m ? null : m));
  };
  const showCena = meni === "cena";
  const showSort = meni === "sort";
  // Filter lokacije: multi-select lokacija iz samih oglasa; prazan izbor = sve lokacije.
  const showLokacija = meni === "mesta";
  /** Pretraga unutar menija mesta. */
  const [trazenoMesto, setTrazenoMesto] = useState("");
  const searchParams = useSearchParams();
  // Veza na drugi tab dok je Pijaca već otvorena (obaveštenje o vaučeru, meni) menja samo
  // adresu, a ekran se ne montira iznova. Čita se `window.location`, jer je ona uvek sveža.
  const tipParam = searchParams.get("tip");
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("tip") ?? "PONUDA";
    if (v !== tipIzAdrese) postaviTip(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samo na promenu adrese
  }, [tipParam]);
  const [lokacijeIzabrane, postaviLokacije] = useState<string[]>(() => {
    // Isto čitanje kao u `useStanjeUAdresi` (server: kontekst, klijent: adresa).
    const params =
      typeof window === "undefined" ? searchParams : new URLSearchParams(window.location.search);
    const mesto = params.get("mesto");
    return mesto ? mesto.split("|").filter(Boolean) : [];
  });
  const setLokacijeIzabrane = useCallback((next: string[]) => {
    postaviLokacije(next);
    upisiUAdresu({ mesto: next.length > 0 ? next.join("|") : null });
  }, []);
  const [kontaktLoadingId, setKontaktLoadingId] = useState<string | null>(null);
  // Filter države, pored mesta. Dok nisu učitane sve strane, oglase države daje server.
  const [drzavaIzAdrese, setDrzava] = useStanjeUAdresi("drzava");
  const drzava = DRZAVE_U_FILTERU.find((d) => d === drzavaIzAdrese) ?? null;
  const showDrzava = meni === "drzava";
  // Država sužava spisak mesta, pa izbor države skida mesta iz drugih država.
  const izaberiDrzavu = (d: Drzava | null) => {
    setDrzava(d ?? "");
    if (d) setLokacijeIzabrane(lokacijeIzabrane.filter((m) => drzavaMesta(m) === d));
    setMeni(null);
  };
  useEffect(() => {
    if (jeVauceri || !imaJos || !drzava) return;
    void traziNaServeru({ drzava });
  }, [drzava, imaJos, traziNaServeru, jeVauceri]);
  const cekaDrzavu = imaJos && !!drzava && ishodi[kljucUpita({ drzava })] === undefined;
  // Mesta među svim oglasima: i ono što se traži u meniju, i ono što je izabrano.
  useEffect(() => {
    const q = trazenoMesto.trim();
    if (jeVauceri || !imaJos || q.length < 2) return;
    const tajmer = setTimeout(() => void traziNaServeru({ mesto: q }), 350);
    return () => clearTimeout(tajmer);
  }, [trazenoMesto, imaJos, traziNaServeru, jeVauceri]);
  useEffect(() => {
    if (jeVauceri || !imaJos) return;
    for (const mesto of lokacijeIzabrane) void traziNaServeru({ mesto });
  }, [lokacijeIzabrane, imaJos, traziNaServeru, jeVauceri]);
  const cekaMesta = imaJos && lokacijeIzabrane.some((mesto) => ishodi[kljucUpita({ mesto })] === undefined);
  // „Blizu mene” (sve tri kartice): od mesta iz profila, a ko ga nema (i gost) bira mesto sa spiska.
  const [radijusIzAdrese, setRadijus] = useStanjeUAdresi("radijus");
  const [odakle, setOdakle] = useStanjeUAdresi("odakle");
  const [unosMesta, setUnosMesta] = useState(odakle);
  const showUdaljenost = meni === "blizu";
  const mojeKoord = useMemo(() => koordinateZaMesto(mojaLokacija), [mojaLokacija]);
  const refMesto = mojeKoord ? mojaLokacija : odakle || null;
  const refKoord = useMemo(() => koordinateZaMesto(refMesto), [refMesto]);
  const radijus = refKoord ? radijusIzTeksta(radijusIzAdrese) : null;
  const upitRadijusa = useMemo(
    () => (!jeVauceri && radijus && refMesto ? { radijus: String(radijus), odakle: refMesto } : null),
    [jeVauceri, radijus, refMesto],
  );
  useEffect(() => {
    if (!imaJos || !upitRadijusa) return;
    void traziNaServeru(upitRadijusa);
  }, [upitRadijusa, imaJos, traziNaServeru]);
  const ishodRadijusa = upitRadijusa ? ishodi[kljucUpita(upitRadijusa)] : undefined;
  const cekaRadijus = imaJos && !!upitRadijusa && ishodRadijusa === undefined;
  // Server je dao sve oglase iz kruga, pa „Pokaži još" nema šta da doda.
  const sviURadijusu = ishodRadijusa === true;
  // „Samo DOMAĆE" (oznaka se izvodi, `jeDomace`). Živi u adresi: `/pijaca?domace=1` je mesto na
  // koje vode stare veze domaće hrane i gazdinstava (odluka vlasnika 23.12.2026).
  const [domaceIzAdrese, setDomace] = useStanjeUAdresi("domace");
  const samoDomace = domaceIzAdrese === "1";
  useEffect(() => {
    if (jeVauceri || !imaJos || !samoDomace) return;
    void traziNaServeru({ domace: "1" });
  }, [samoDomace, imaJos, traziNaServeru, jeVauceri]);
  const cekaDomace = imaJos && samoDomace && ishodi[kljucUpita({ domace: "1" })] === undefined;
  // Izabrane kategorije među svim oglasima; svaka se traži jednom, pa se spisak izbora menja
  // bez novih upita.
  useEffect(() => {
    if (jeVauceri || !imaJos) return;
    for (const kat of selektovaneKat) void traziNaServeru({ kat });
  }, [selektovaneKat, imaJos, traziNaServeru, jeVauceri]);
  const cekaKategorije = imaJos && selektovaneKat.some((kat) => ishodi[kljucUpita({ kat })] === undefined);
  // Server je dao sve oglase izabranih kategorija, pa „Pokaži još" nema šta da doda.
  const sviIzKategorija = selektovaneKat.length > 0 && selektovaneKat.every((kat) => ishodi[kljucUpita({ kat })] === true);
  // Na telefonu su filteri iza dugmeta „Filteri (n)", pretraga ostaje vidljiva.
  const [filteriOtvoreni, setFilteriOtvoreni] = useZapamcenoStanje("pijaca-filteri", false);

  // Stanje filtera živi u URL-u (?kat=slug1,slug2) — link je deljiv, a SSR
  // otvara stranicu sa predizabranim kategorijama. replaceState ne okida novu
  // server navigaciju (filtriranje je ionako klijentsko).
  const azurirajKategorije = useCallback((next: string[]) => {
    setSelektovaneKat(next);
    const params = new URLSearchParams(window.location.search);
    if (next.length > 0) params.set("kat", next.join(","));
    else params.delete("kat");
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, []);

  // Filtriranje + sortiranje se računa SAMO kad se promene ulazi — ne na svaki
  // render (npr. otvaranje dropdown-a `showKat`/`showCena` ili kontakt-loading
  // više ne preračunava i ne presortirava celu listu).
  // Brojači za prekidač Ponude | Potražnja (nezavisno od ostalih filtera).
  const brojPonuda = useMemo(() => listings.filter((l) => l.tip !== "POTRAZNJA").length, [listings]);
  const brojPotraznja = useMemo(() => listings.filter((l) => l.tip === "POTRAZNJA").length, [listings]);
  // Na karticama stoji tačan broj oglasa, ne broj učitanih sa „+" (13.12.2026). Dok
  // nisu svi učitani, broj daje server; kad jesu, učitani spisak je i tačan i svež.
  const ukupnoPonuda = imaJos && poKategoriji ? Math.max(zbir(poKategoriji.ponuda), brojPonuda) : brojPonuda;
  const ukupnoPotraznja = imaJos && poKategoriji ? Math.max(zbir(poKategoriji.potraznja), brojPotraznja) : brojPotraznja;

  // Kategorija i mesta stavki tekućeg taba — izvor za brojeve i za padajući meni mesta.
  const stavkeTaba = useMemo(
    () =>
      jeVauceri
        ? (vauceri ?? []).map((v) => ({ category: kategorijaVaucera(v) as string, mesta: mestaVaucera(v), broj: zbirVaucera([v]) }))
        : listings
            .filter((l) => (l.tip === "POTRAZNJA") === jePotraznja)
            .map((l) => ({ category: l.category, mesta: mestaOglasa(l), broj: 1 })),
    [listings, vauceri, jePotraznja, jeVauceri],
  );

  // Broj po kategoriji u otvorenom tabu, bez ostalih filtera. Dok nisu učitani svi oglasi,
  // daje ga server; učitani spisak ga nadmaši samo ako je oglas stigao u međuvremenu.
  const brojaciKat = useMemo(() => {
    if (jeVauceri && !vauceri) return null;
    const ucitano: Record<string, number> = {};
    for (const { category, broj } of stavkeTaba) ucitano[category] = (ucitano[category] ?? 0) + broj;
    if (jeVauceri || !imaJos) return ucitano;
    if (!poKategoriji) return null;
    const saServera = poKategoriji[jePotraznja ? "potraznja" : "ponuda"];
    return Object.fromEntries(
      [...new Set([...Object.keys(saServera), ...Object.keys(ucitano)])].map((k) => [k, Math.max(saServera[k] ?? 0, ucitano[k] ?? 0)]),
    );
  }, [stavkeTaba, jeVauceri, vauceri, imaJos, poKategoriji, jePotraznja]);

  // Udaljenost od referentnog mesta po oglasu — za karticu, filter i redosled.
  const udaljenosti = useMemo(
    () => new Map(listings.map((l) => [l.id, refKoord ? najblizaUdaljenost(refKoord, mestaOglasa(l)) : null])),
    [listings, refKoord],
  );

  // Lokacije za padajući meni — izvedene iz stavki tekućeg taba,
  // sa brojem stavki po lokaciji, sortirane abecedno.
  const lokacijeOpcije = useMemo(() => {
    const brojaci = new Map<string, number>();
    for (const { mesta } of stavkeTaba) {
      for (const lok of mesta) {
        if (lok !== GRAD_BEOGRAD) brojaci.set(lok, (brojaci.get(lok) ?? 0) + 1);
      }
      // Krovni „Beograd” broji oglas jednom, ma koliko beogradskih mesta nosio.
      if (mesta.some(jeUBeogradu)) brojaci.set(GRAD_BEOGRAD, (brojaci.get(GRAD_BEOGRAD) ?? 0) + 1);
    }
    // Izabrano mesto ostaje na spisku i kad u ovom tabu nema stavki, da može da se skine.
    for (const lok of lokacijeIzabrane) if (!brojaci.has(lok)) brojaci.set(lok, 0);
    // Beogradska mesta stoje odmah ispod krovnog „Beograd”.
    const grupa = (lok: string) => (jeUBeogradu(lok) ? GRAD_BEOGRAD : lok);
    return [...brojaci.entries()].filter(([lok]) => !drzava || drzavaMesta(lok) === drzava).sort(
      (a, b) =>
        grupa(a[0]).localeCompare(grupa(b[0]), "sr") ||
        Number(b[0] === GRAD_BEOGRAD) - Number(a[0] === GRAD_BEOGRAD) ||
        a[0].localeCompare(b[0], "sr"),
    );
  }, [stavkeTaba, drzava, lokacijeIzabrane]);
  const prikazanaMesta = trazenoMesto.trim()
    ? lokacijeOpcije.filter(([lok]) => mestoOdgovara(lok, trazenoMesto))
    : lokacijeOpcije;

  const toggleLokacija = useCallback(
    (lok: string) =>
      setLokacijeIzabrane(
        lokacijeIzabrane.includes(lok)
          ? lokacijeIzabrane.filter((x) => x !== lok)
          : [...lokacijeIzabrane, lok],
      ),
    [lokacijeIzabrane, setLokacijeIzabrane],
  );

  const filtrirani = useMemo(() => {
    return listings
      .filter((l) => {
        // Kod potražnje oglasi imaju tip POTRAZNJA; ponude su sve ostalo (uklj. legacy bez tip-a).
        if (jePotraznja ? l.tip !== "POTRAZNJA" : l.tip === "POTRAZNJA") return false;
        // Multi-select kategorije, OR logika: prazan izbor = sve kategorije.
        if (selektovaneKat.length > 0 && !selektovaneKat.includes(l.category)) return false;
        // Naslov, opis i mesto, kao i pretraga na serveru (186).
        if (pretraga) {
          const q = pretraga.toLowerCase();
          const uOglasu = [l.title, l.description, l.location ?? ""].some((x) => x.toLowerCase().includes(q));
          if (!uOglasu) return false;
        }
        // „Po dogovoru" (price = null) ne ulazi u numerički filter cene. Filter cene i
        // sortiranje po ceni važe samo za ponudu: kod potražnje su sakriveni, pa ne
        // smeju ni da deluju (potražnja od 29.11.2026 nosi iznos).
        if (!jePotraznja && minCena && (l.price == null || l.price < Number(minCena))) return false;
        if (!jePotraznja && maxCena && (l.price == null || l.price > Number(maxCena))) return false;
        // Multi-select lokacije, OR logika: prazan izbor = sve lokacije.
        // Izabran „Beograd” obuhvata svako beogradsko mesto (`mestoUIzboru`).
        if (lokacijeIzabrane.length > 0 && !mestaOglasa(l).some((m) => mestoUIzboru(m, lokacijeIzabrane))) return false;
        if (drzava && !mestaOglasa(l).some((m) => drzavaMesta(m) === drzava)) return false;
        if (samoDomace && !l.domace) return false;
        if (radijus) {
          const d = udaljenosti.get(l.id);
          if (d == null || d > radijus) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // „Po dogovoru" oglasi idu na kraj pri sortiranju po ceni.
        if (!jePotraznja && sort === "jeftino") return (a.price ?? Infinity) - (b.price ?? Infinity);
        if (!jePotraznja && sort === "skupo") return (b.price ?? -Infinity) - (a.price ?? -Infinity);
        // Uz filter udaljenosti najbliži idu prvi.
        const blize = radijus ? (udaljenosti.get(a.id) ?? 0) - (udaljenosti.get(b.id) ?? 0) : 0;
        if (blize !== 0) return blize;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [listings, jePotraznja, selektovaneKat, pretraga, sort, minCena, maxCena, lokacijeIzabrane, samoDomace, drzava, radijus, udaljenosti]);

  // Razmenu članovi dogovaraju međusobno (obligaciono pravo); Protokol ne posreduje.
  // Pijaca samo povezuje kupca i prodavca.
  // 🔴 Dugme sa kartice NE otvara razgovor: vodi na stranicu oglasa sa otvorenim
  // poljem za poruku (`?pisi=1`), gde razgovor nastaje tek sa prvom poslatom
  // porukom (29.11.2026). Prazan razgovor oglašivaču ne šalje ni mejl ni obaveštenje.
  // useCallback: stabilna referenca → memo-izovane kartice se ne re-renderuju
  // samo zato što se roditelj iznova iscrtao.
  const handleKontakt = useCallback((oglasId: string) => {
    setKontaktLoadingId(oglasId);
    router.push(`/pijaca/${oglasId}?${PISI_PARAM}=1`);
  }, [router]);

  const filterVaucera = useMemo(
    () => ({ pretraga: pretraga ?? "", kategorije: selektovaneKat, mesta: lokacijeIzabrane, drzava, od: minCena, do: maxCena, sort, radijus }),
    [pretraga, selektovaneKat, lokacijeIzabrane, drzava, minCena, maxCena, sort, radijus],
  );

  // 🔴 Broj na dugmetu „Prikaži N oglasa" (odluka vlasnika 28.12.2026) piše se samo kad je
  // tačan: kad su učitani svi oglasi izbora, ili kad uz kategorije nema drugog filtera, pa ga
  // zna server. U svim ostalim slučajevima dugme je bez broja.
  const uzDrugeFiltere =
    !!(pretraga ?? "").trim() || !!drzava || !!radijus || samoDomace || lokacijeIzabrane.length > 0 || (!jePotraznja && !!(minCena || maxCena));
  const brojZaPrikaz = jeVauceri
    ? vauceri && zbirVaucera(filtrirajVaucere(vauceri, filterVaucera))
    : !imaJos || sviIzKategorija
      ? filtrirani.length
      : uzDrugeFiltere || !brojaciKat
        ? null
        : selektovaneKat.length > 0
          ? selektovaneKat.reduce((n, k) => n + (brojaciKat[k] ?? 0), 0)
          : zbir(brojaciKat);

  // Pretraga je već pitala server, pa prazan spisak znači da takvog oglasa nema.
  const pretragaSaServera = (pretraga ?? "").trim().length >= 2 || !!drzava || lokacijeIzabrane.length > 0 || samoDomace || sviURadijusu || selektovaneKat.length > 0;
  const nazivSorta = (s: string) => t(s === "novo" && radijus ? "sort_blizu" : `sort_${s}`);

  const brojAktivnihFiltera =
    (!jeVauceri && samoDomace ? 1 : 0) + (drzava ? 1 : 0) + (radijus ? 1 : 0) + (lokacijeIzabrane.length > 0 ? 1 : 0) + (minCena || maxCena ? 1 : 0) + (sort !== "novo" ? 1 : 0);

  return (
    <div className="space-y-5 pb-24 md:pb-0">
      {/* Zaglavlje. Objava je otvorena i neverifikovanom (Pravilnik 4.1.1 čl. 16
          st. 5), pa dugme vodi na formu i njemu, i na potražnju (Uslovi čl. 14
          st. 2). Objašnjenje šta važi za njega stoji ispod.

          🔴 Dugme se prikazuje samo PRIJAVLJENOM. Gostu je stajalo kao i svima,
          a vodilo je na `/pijaca/novi-oglas`, gde ga proxy odbija na `/login` —
          poziv na radnju koju ne može da izvrši. Njemu umesto dugmeta ide traka
          ispod, koja ga zove tamo gde stvarno može da nastavi: na pridruživanje. */}
      <div className="space-y-1">
        <NaslovStranice
          naslov={t("naslov")}
          radnja={
            prijavljen ? (
              <Link
                href={jeVauceri ? "/postani-pokrovitelj" : jePotraznja ? "/pijaca/novi-oglas?tip=potraznja" : "/pijaca/novi-oglas"}
                // Vidljivo i na telefonu: plutajuće „+" je uklonjeno (odluka vlasnika
                // 29.11.2026 — prekrivalo je dugme „Kontaktiraj" na karticama).
                className={klaseDugmeta() + " inline-flex shrink-0"}
              >
                {jeVauceri ? t("ponudi_vaucer") : jePotraznja ? t("nova_potraznja") : t("novi_oglas")}
              </Link>
            ) : undefined
          }
        />
        {!isVerified && prijavljen && !imaOglas && (
          <Link
            href="/pijaca/novi-oglas"
            className="block rounded-kontrola bg-kolo-green-100 text-kolo-green-900 text-sm font-semibold px-4 py-2.5 hover:bg-kolo-green-200 transition-colors"
          >
            {t("traka_neverifikovan")} →
          </Link>
        )}
        {/* Gostu poziv na pridruživanje stoji jednom — u boksu sa dva dugmeta
            iznad (src/app/pijaca/page.tsx); ista rečenica se ovde ne ponavlja. */}
      </div>

      {/* Kontrole iznad oglasa (185, 20.12.2026): prekidač celom širinom, ispod u jednom
          redu pretraga i dugmad „Kategorije" i „Filteri"; ono što se otvori stoji odmah ispod.
          Ranije su bile u tri reda, sa pretragom na kraju i kategorijama uz prekidač. */}
      <div className="space-y-3">
        <div className="sm:max-w-md">
        <Segmenti
          punaSirina
          oznaka={t("naslov")}
          vrednost={tipPrikaza}
          // Vaučeri su treći tab (119): forma je ista, menja se spisak ispod (odluka vlasnika 22.12.2026).
          onPromena={setTipPrikaza}
          opcije={[
            { vrednost: "PONUDA" as const, oznaka: <>{t("tab_ponude")} <span className="font-normal">({ukupnoPonuda})</span></> },
            { vrednost: "POTRAZNJA" as const, oznaka: <>{t("tab_potraznja")} <span className="font-normal">({ukupnoPotraznja})</span></> },
            { vrednost: "VAUCERI" as const, oznaka: <>{t("tab_vauceri")} <span className="font-normal">({brojVaucera})</span></> },
          ]}
        />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder={t(jeVauceri ? "pretrazi_vaucere" : "pretrazi_placeholder")}
            aria-label={t(jeVauceri ? "pretrazi_vaucere" : "pretrazi_placeholder")}
            value={pretraga}
            onChange={(e) => setPretraga(e.target.value)}
            className={KLASE_UNOSA + " min-w-0 flex-1"}
          />
          <FilterKategorija
            izabrane={selektovaneKat}
            onChange={azurirajKategorije}
            brojevi={brojaciKat}
            ukupno={brojZaPrikaz}
            vauceri={jeVauceri}
            pracene={pracene}
          />
          <button
            type="button"
            onClick={() => setFilteriOtvoreni((v) => !v)}
            aria-expanded={filteriOtvoreni}
            className={`${klaseFiltera(brojAktivnihFiltera > 0)} sm:hidden justify-center`}
          >
            {t("filteri")}{brojAktivnihFiltera > 0 ? ` (${brojAktivnihFiltera})` : ""}
          </button>
        </div>
      </div>

      <IzabraneKategorije izabrane={selektovaneKat} onChange={azurirajKategorije} />

      {/* Filteri: na telefonu ih otvara dugme „Filteri", na većem ekranu stoje u redu. */}
          <div className={`${filteriOtvoreni ? "flex" : "hidden"} sm:flex gap-2 flex-wrap items-center`}>
            {!jePotraznja && !jeVauceri && (
              <Filter ukljucen={samoDomace} onClick={() => setDomace(samoDomace ? "" : "1")}>
                {t("samo_domace")}
              </Filter>
            )}
            {/* Država — jedan izbor, na sve tri kartice. */}
            <div className={`relative ${showDrzava ? "w-full sm:w-auto" : ""}`}>
              <button
                type="button"
                onClick={() => prebaciMeni("drzava")}
                aria-expanded={showDrzava}
                className={klaseFiltera(!!drzava)}
              >
                {drzava ? nazivUFilteru(drzava) : t("drzava_sve")}
              </button>
              {showDrzava && (
                <div className={`${KLASE_MENIJA} p-1 sm:min-w-[12rem]`}>
                  {([null, ...DRZAVE_U_FILTERU] as const).map((d) => (
                    <button
                      key={d ?? "sve"}
                      type="button"
                      onClick={() => izaberiDrzavu(d)}
                      className={`block w-full min-h-10 text-left px-3 py-1.5 rounded-kontrola text-sm transition-colors ${
                        drzava === d ? "bg-kolo-green-100 text-kolo-green-900 font-medium" : "text-kolo-text hover:bg-kolo-bg"
                      }`}
                    >
                      {d ? nazivUFilteru(d) : t("drzava_sve")}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Lokacija — dropdown sa multi-select listom lokacija iz oglasa.
                Podrazumevano „Sve lokacije" (prazan izbor = bez filtriranja). */}
            <div className={`relative ${showLokacija ? "w-full sm:w-auto" : ""}`}>
              <button
                type="button"
                onClick={() => prebaciMeni("mesta")}
                aria-expanded={showLokacija}
                className={klaseFiltera(lokacijeIzabrane.length > 0)}
              >
                {lokacijeIzabrane.length === 0
                  ? t("lokacija_sve")
                  : lokacijeIzabrane.length === 1
                    ? bezDodatka(lokacijeIzabrane[0])
                    : `${bezDodatka(lokacijeIzabrane[0])} +${lokacijeIzabrane.length - 1}`}
              </button>
              {showLokacija && (
                <div className={`${KLASE_MENIJA} p-1 sm:w-80`}>
                  <input
                    type="search"
                    placeholder={t("mesto_trazi")}
                    aria-label={t("mesto_trazi")}
                    value={trazenoMesto}
                    onChange={(e) => setTrazenoMesto(e.target.value)}
                    className={`${KLASE_UNOSA} mb-1`}
                  />
                  <div className="max-h-72 overflow-y-auto">
                  {!trazenoMesto.trim() && (
                  <button
                    type="button"
                    onClick={() => setLokacijeIzabrane([])}
                    className={`block w-full min-h-10 text-left px-3 py-1.5 rounded-kontrola text-sm transition-colors ${
                      lokacijeIzabrane.length === 0
                        ? "bg-kolo-green-100 text-kolo-green-900 font-medium"
                        : "text-kolo-text hover:bg-kolo-bg"
                    }`}
                  >
                    {t("lokacija_sve")}
                  </button>
                  )}
                  {prikazanaMesta.length === 0 && trazenoMesto.trim() && (
                    <p className="px-3 py-2 text-sm text-kolo-muted">{trazi ? "…" : t("mesto_nema")}</p>
                  )}
                  {prikazanaMesta.map(([lok, broj]) => {
                    const izabrana = lokacijeIzabrane.includes(lok);
                    return (
                      <button
                        key={lok}
                        type="button"
                        onClick={() => toggleLokacija(lok)}
                        className={`flex items-center justify-between gap-2 w-full min-h-10 text-left px-3 py-1.5 rounded-kontrola text-sm transition-colors ${
                          izabrana ? "bg-kolo-green-100 text-kolo-green-900 font-medium" : "text-kolo-text hover:bg-kolo-bg"
                        }`}
                      >
                        <span className={`min-w-0 break-words ${lok !== GRAD_BEOGRAD && jeUBeogradu(lok) ? "pl-4" : ""}`}>
                          {izabrana && <span className="mr-1.5">✓</span>}
                          {lok}
                        </span>
                        <span className="shrink-0 text-xs">({broj})</span>
                      </button>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>

            {/* „Blizu mene” — oglasi i vaučeri u izabranom krugu, najbliži prvi. Na telefonu se
                spisak otvara u redu ispod, kao kod iznosa. */}
            <div className={`relative ${showUdaljenost ? "w-full sm:w-auto" : ""}`}>
              <button
                type="button"
                onClick={() => prebaciMeni("blizu")}
                aria-expanded={showUdaljenost}
                className={klaseFiltera(!!radijus)}
              >
                {radijus ? t("filter_blizu", { km: radijus }) : t("blizu_mene")}
              </button>
              {showUdaljenost && (
                <div className={`${KLASE_MENIJA} p-1 sm:min-w-[16rem]`}>
                  {!mojeKoord && (
                    <div className="p-2">
                      <label htmlFor="udaljenost-odakle" className="mb-1 block text-xs font-medium text-kolo-muted">
                        {t("udaljenost_odakle")}
                      </label>
                      <LokacijaSearch
                        id="udaljenost-odakle"
                        value={unosMesta}
                        onChange={(v) => {
                          setUnosMesta(v);
                          setOdakle(!v.startsWith(NEIZABRANO) && koordinateZaMesto(v) ? v : "");
                        }}
                      />
                    </div>
                  )}
                  {([null, ...RADIJUSI_KM] as const).map((km) => (
                    <button
                      key={km ?? "sve"}
                      type="button"
                      disabled={km !== null && !refKoord}
                      onClick={() => { setRadijus(km ? String(km) : ""); setMeni(null); }}
                      className={`block w-full min-h-10 text-left px-3 py-1.5 rounded-kontrola text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        radijus === km ? "bg-kolo-green-100 text-kolo-green-900 font-medium" : "text-kolo-text hover:bg-kolo-bg"
                      }`}
                    >
                      {km ? t("udaljenost_do", { km }) : t("udaljenost_sve")}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cena — dropdown sa min/max. Filter cene ostaje samo za ponudu, pa se kod potražnje sakriva. */}
            {!jePotraznja && (
            // Na telefonu se polja otvaraju u redu ispod, celom širinom; kao plutajući
            // prozor izlazila su van ekrana (187, primedba vlasnika 20.12.2026).
            <div className={`relative ${showCena ? "w-full sm:w-auto" : ""}`}>
              <button
                type="button"
                onClick={() => prebaciMeni("cena")}
                aria-expanded={showCena}
                className={klaseFiltera(!!(minCena || maxCena))}
              >
                {t("cena_filter")}
                {minCena || maxCena ? ` (${minCena ? poen(Number(minCena)) : "0"}–${maxCena ? poen(Number(maxCena)) : "∞"})` : ""}
              </button>
              {showCena && (
                <div className={`${KLASE_MENIJA} flex items-center gap-2 p-3`}>
                  <UnosPoena
                    placeholder={t("min_poen")}
                    aria-label={t("min_poen")}
                    vrednost={minCena}
                    onPromena={(v) => setMinCena(v.replace(/[^\d]/g, ""))}
                    className={`${KLASE_UNOSA} min-w-0 flex-1 sm:w-28 sm:flex-none`}
                  />
                  <span className="text-kolo-muted text-xs" aria-hidden="true">—</span>
                  <UnosPoena
                    placeholder={t("max_poen")}
                    aria-label={t("max_poen")}
                    vrednost={maxCena}
                    onPromena={(v) => setMaxCena(v.replace(/[^\d]/g, ""))}
                    className={`${KLASE_UNOSA} min-w-0 flex-1 sm:w-28 sm:flex-none`}
                  />
                  {(minCena || maxCena) && (
                    <button type="button" onClick={() => { setMinCena(""); setMaxCena(""); }} className="inline-flex size-10 items-center justify-center text-sm text-kolo-muted hover:text-kolo-text">
                      ×
                    </button>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Sortiranje — dropdown (isti dizajn kao Cena), default Najnovije. Kod potražnje nema sortiranja po ceni. */}
            {!jePotraznja && (
            <div className={`relative ${showSort ? "w-full sm:w-auto" : ""}`}>
              <button
                type="button"
                onClick={() => prebaciMeni("sort")}
                aria-expanded={showSort}
                className={klaseFiltera(sort !== "novo")}
              >
                {nazivSorta(sort)}
              </button>
              {showSort && (
                <div className={`${KLASE_MENIJA} p-1 sm:min-w-[10rem]`}>
                  {(["novo", "jeftino", "skupo"] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => { setSort(val); setMeni(null); }}
                      className={`block w-full min-h-10 text-left px-3 py-1.5 rounded-kontrola text-sm transition-colors ${
                        sort === val ? "bg-kolo-green-100 text-kolo-green-900 font-medium" : "text-kolo-text hover:bg-kolo-bg"
                      }`}
                    >
                      {nazivSorta(val)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>

      {jeVauceri ? (
        <VauceriKlijent
          odMesta={refMesto}
          ocitava={ocitavaVaucere}
          prijavljen={prijavljen}
          zatvoreno={vauceriZatvoreni}
          onPonuda={setVauceri}
          filter={filterVaucera}
          pocetni={pocetniVauceri}
          pocetniProgram={pocetniProgram}
        />
      ) : (<>
      {/* Lista oglasa */}
      {filtrirani.length === 0 && (trazi || cekaDrzavu || cekaMesta || cekaDomace || cekaRadijus || cekaKategorije) ? (
        <Ucitavanje className="py-12 text-center" />
      ) : filtrirani.length === 0 && samoDomace && !jePotraznja && !listings.some((l) => l.domace) ? (
        <div className={klaseKartice({ padding: "md" })}>
          <PraznoStanje
            naslov={tHrana("prazno_naslov")}
            opis={tHrana("prazno_opis", { broj: MIN_OGLASA_DOMACE_HRANE, iznos: poen(IZNOS_DOMACA_HRANA) })}
            radnja={<Link href="/pijaca/novi-oglas" className={klaseDugmeta()}>{tHrana("postavi_oglas")}</Link>}
          />
        </div>
      ) : filtrirani.length === 0 ? (
        <div className={klaseKartice({ padding: "md" })}>
          <PraznoStanje
            ikona={
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
              </svg>
            }
            naslov={
              // Dok server ima još oglasa, prazan izbor ne sme da kaže „još nema
              // potražnje": stariji oglasi postoje, samo nisu učitani.
              imaJos && !pretragaSaServera
                ? t("nema_ucitanih_naslov")
                : (jePotraznja ? brojPotraznja : brojPonuda) === 0
                  ? t(jePotraznja ? "nema_potraznja_naslov" : "nema_oglasa_naslov")
                  : t("nema_rezultata_naslov")
            }
            opis={
              imaJos && !pretragaSaServera
                ? t("nema_ucitanih_opis")
                : (jePotraznja ? brojPotraznja : brojPonuda) === 0
                  ? t(jePotraznja ? "nema_potraznja_opis" : "nema_oglasa_opis")
                  : t("nema_rezultata_opis")
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtrirani.map((l, i) => (
            <OglasKartica
              key={l.id}
              oglas={l}
              isVerified={isVerified}
              prijavljen={prijavljen}
              kontaktLoading={kontaktLoadingId === l.id}
              onKontakt={handleKontakt}
              t={t}
              prioritet={i < 2}
              udaljenost={udaljenosti.get(l.id) ?? null}
            />
          ))}
        </div>
      )}

      {imaJos && !sviURadijusu && !sviIzKategorija && (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={pokaziJos}
            disabled={ucitavaJos}
            className={klaseDugmeta({ varijanta: "sekundarno" })}
          >
            {ucitavaJos ? t("pokazi_jos_ucitava") : t("pokazi_jos")}
          </button>
          {greskaJos && <p className="text-sm text-kolo-muted">{t("pokazi_jos_greska")}</p>}
        </div>
      )}
      </>)}
    </div>
  );
}

type MeniFiltera = "drzava" | "mesta" | "blizu" | "cena" | "sort";

/**
 * Sadržaj menija filtera: na telefonu stoji u redu ispod dugmeta, celom širinom, jer plutajući
 * prozor izlazi van ekrana; na većem ekranu pluta ispod dugmeta.
 */
const KLASE_MENIJA =
  "mt-2 rounded-kontrola border border-kolo-border bg-kolo-surface sm:absolute sm:left-0 sm:z-20 sm:mt-1 sm:shadow-lg";

const zbir = (brojevi: Record<string, number>) => Object.values(brojevi).reduce((n, b) => n + b, 0);

const kljucUpita = (parametri: Record<string, string>) => new URLSearchParams(parametri).toString().toLowerCase();

/** U filteru države BiH piše „RS/BiH” (odluka vlasnika 22.12.2026) i obuhvata celu BiH. */
const nazivUFilteru = (d: (typeof DRZAVE_U_FILTERU)[number]) => (d === "BA" ? `RS/${OZNAKE.BA}` : NAZIV_DRZAVE[d]);

/** „Novi Sad, Liman” → „Novi Sad”; zarez unutar zagrade („Grab (Bijelo Polje, Crna Gora)”) ostaje. */
const bezDodatka = (mesto: string) => mesto.replace(/,(?![^(]*\)).*$/, "").trim();

// ── Kartica oglasa ─────────────────────────────────────────────────────────────

type TFunction = ReturnType<typeof useTranslations<"pijaca">>;

const OglasKartica = memo(function OglasKartica({
  oglas,
  isVerified,
  prijavljen,
  kontaktLoading,
  onKontakt,
  t,
  prioritet,
  udaljenost,
}: {
  oglas: Listing;
  isVerified: boolean;
  prijavljen: boolean;
  kontaktLoading: boolean;
  onKontakt: (oglasId: string) => void;
  t: TFunction;
  prioritet: boolean;
  udaljenost: number | null;
}) {
  // Naziv jedinice ide kroz prevod, ne kao literal: na ćirilici i ruskom je
  // „ПОЕН", pa je hardkodovana latinica ostavljala latinicu usred ćiriličnog teksta.
  const tc = useTranslations("common");
  const { mera } = usePoen();
  const locale = useLocale();

  return (
    <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden flex flex-col`}>
      {/* Slika ili placeholder — ceo blok vodi na oglas */}
      <Link href={`/pijaca/${oglas.id}`} className="relative w-full h-[180px] overflow-hidden bg-kolo-bg flex items-center justify-center">
        {oglas.slike > 0 ? (
          // `unoptimized` UKLONJEN: Next sad servira sliku u pravoj veličini (WebP/AVIF),
          // ne original ~1600px za okvir od 180px — glavni krivac za LCP 8.8s na mobilnom.
          // `sizes` opisuje stvarnu širinu (1 kolona mobilno, 2 desktop). Prve 2 kartice
          // (iznad pregiba) dobijaju `priority` da browser odmah povuče LCP sliku.
          <SlikaOglasa
            src={adresaSlikeOglasa(oglas.id, 0, oglas.oznakaSlike)}
            alt={oglas.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
            ispuna
            priority={prioritet}
            rezerva={<span className="text-4xl" aria-hidden="true">{kategorijaEmoji(oglas.category)}</span>}
          />
        ) : (
          <span className="text-4xl">{kategorijaEmoji(oglas.category)}</span>
        )}
        <span className="absolute top-2 left-2 bg-kolo-surface/90 text-kolo-muted text-xs font-medium px-2 py-0.5 rounded-kontrola">
          {t(`kategorija_${kategorijaKljuc(oglas.category)}`)}
        </span>
        {/* Pečat da oglašivač nije verifikovan (Uslovi čl. 18 st. 2).
            Vide ga svi kojima je vidljiv i oglas, uključujući neprijavljene.
            Ranije je stajao kao sitan tekst uz pseudonim i lako se previđao. */}
        {/* Pečati se slažu jedan ispod drugog u gornjem desnom uglu. Oznaka
            DOMAĆE je pečat iste vrste kao „bez potvrde", samo zelen (odluka
            vlasnika 20.10.2026) — domaća hrana odobrenog proizvođača.
            Fondacija je ne jemči (Uslovi čl. 20 st. 2): ne kaže ništa o kvalitetu
            ni poreklu robe. */}
        <div className="absolute top-2 right-2 flex flex-col items-end gap-1.5">
          {!oglas.sellerVerified ? (
            // Oznaka mora da ostane (Uslovi čl. 18 st. 2), ali kao miran natpis, ne zlatni
            // pečat: simulirani korisnici su je čitali kao „žig nepoverenja" (29.11.2026).
            <span className="rounded-kontrola border border-kolo-border bg-kolo-surface/95 px-2 py-0.5 text-xs font-medium text-kolo-muted">
              {t("oznaka_neverifikovan")}
            </span>
          ) : null}
          {oglas.domace && (
            <span title={t("oznaka_domace_opis")}>
              <Pecat ton="zeleni">{t("oznaka_domace")}</Pecat>
            </span>
          )}
        </div>
      </Link>

      {/* Sadržaj */}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex justify-between items-start gap-2">
          <div className="flex-1 min-w-0">
            {/* Naslov oglasa je pravi naslov, da čitač ekrana skače po oglasima. */}
            <h3 className="line-clamp-2 text-sm font-semibold text-kolo-text">
              <Link href={`/pijaca/${oglas.id}`} className="hover:text-kolo-green-700 transition-colors">
                {oglas.title}
              </Link>
            </h3>
            <p className="text-xs text-kolo-muted mt-0.5 line-clamp-1">{oglas.description}</p>
          </div>
          {oglas.tip === "POTRAZNJA" ? (
            // Potražnja: oznaka „Traži se" i ispod nje iznos koji naručilac predlaže
            // (odluka vlasnika 29.11.2026); zatečena potražnja je „Po dogovoru".
            <div className="shrink-0 self-start flex flex-col items-end gap-1 text-right">
              <span className="bg-kolo-gold-100 text-kolo-gold-700 rounded-kontrola px-2.5 py-1 text-xs font-bold uppercase tracking-wide">
                {t("trazi_se")}
              </span>
              <p className="text-sm font-bold text-kolo-green-700 leading-none">
                <SaZnakom>{formatCenaGlavni(oglas, t("cena_po_dogovoru"), mera, locale)}</SaZnakom>
                {prikaziJedinicuCene(oglas) && (
                  <span className="ml-1 text-xs font-semibold">{tc("poen_jedinica", { n: iznosZaJedinicu(oglas, mera) })}</span>
                )}
              </p>
            </div>
          ) : (
            <div className="shrink-0 bg-kolo-green-100 rounded-kontrola px-2.5 py-1.5 text-center">
              <p className="text-base font-bold text-kolo-green-700 leading-none">
                <SaZnakom>{formatCenaGlavni(oglas, t("cena_po_dogovoru"), mera, locale)}</SaZnakom>
              </p>
              {prikaziJedinicuCene(oglas) && (
                <p className="text-xs text-kolo-green-700">
                  {tc("poen_jedinica", { n: iznosZaJedinicu(oglas, mera) })}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-between items-center gap-2 mt-auto pt-2 border-t border-kolo-border">
          <span className="text-xs text-kolo-muted truncate min-w-0">
            <Pseudonim>{oglas.sellerPseudonim}</Pseudonim>
            {oglas.location && <span className="ml-1">· {mestaOglasa(oglas).join(", ")}</span>}
            {udaljenost != null && (
              // Isto mesto ne piše „~0 km", nego „u tvom mestu".
              <span className="ml-1 text-kolo-green-700 font-medium">· {udaljenost === 0 ? t("u_tvom_mestu") : `~${udaljenost} km`}</span>
            )}
          </span>
          {/* Korisnik prvi piše oglašivaču povodom oglasa, do dnevnog broja novih
              razgovora (Uslovi čl. 14) — kartica prati detalj oglasa (odluka
              vlasnika 22.10.2026). Granicu drži server (`/api/poruke`). */}
          {prijavljen ? (
            <button
              type="button"
              onClick={() => onKontakt(oglas.id)}
              disabled={kontaktLoading}
              className="shrink-0 min-h-10 rounded-kontrola bg-kolo-green-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-kolo-green-800 disabled:opacity-60"
            >
              {kontaktLoading ? "..." : oglas.tip === "POTRAZNJA" ? t("javi_se") : t("kontakt_posalji")}
            </button>
          ) : (
            /* Neverifikovanom se više ne nudi verifikacija kao prvi korak: gost
               nema ni nalog, a prijavljenom je najbliži potez sopstveni oglas —
               kroz njega ga mreža i nađe (dokaz stvarnosti čl. 15 st. 7). */
            <Link
              href={prijavljen ? "/pijaca/novi-oglas" : "/registracija"}
              className="shrink-0 inline-flex min-h-10 items-center text-xs text-kolo-green-700 font-semibold hover:underline"
            >
              {prijavljen ? t("cta_postavi_oglas") : t("registruj_se")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
});
