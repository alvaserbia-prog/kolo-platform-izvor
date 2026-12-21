"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Segmenti from "@/components/ui/Segmenti";
import LokacijaSearch from "@/components/LokacijaSearch";
import DodatnaMestaPolje from "@/components/DodatnaMestaPolje";
import { MAX_MESTA_OGLASA } from "@/lib/mesta-pravila";
import CenaUnos from "@/components/CenaUnos";
import { KATEGORIJE, kategorijaEmoji, kategorijaKljuc } from "@/lib/kategorije";
import { MAX_CENA_TEKST, parsirajCenu, type CenaParseRezultat, type CenaTip } from "@/lib/cena-oglas";
import { jeBeogradBezOpstine, razresiMesto } from "@/lib/naselje";
import { IZNOS, oglasIspunjavaMinimum } from "@/lib/doprinos-pravila";
import {
  MAX_SLIKA,
  MAX_UKUPNO,
  oslobodiPregled,
  porukaIzOdgovora,
  pripremiSlike,
  ukupnaVelicina,
  type IzabranaSlika,
} from "@/lib/slika-upload";
import { dogadjaj } from "@/lib/analitika";
import { klaseDugmeta } from "@/components/ui/Dugme";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Stranica from "@/components/ui/Stranica";
import PokaziKodDugme from "@/components/verifikacija/PokaziKodDugme";
import UspehKartica from "@/components/UspehKartica";

const MAX_IMAGES = MAX_SLIKA;
const MAX_OPIS = 500;

/** „×" na sličici: vidljiv krug od 20 px, dodirna meta 40 px (gornji desni ugao sličice). */
const DUGME_UKLONI_SLIKU = "absolute top-0 right-0 flex size-10 items-start justify-end p-0.5";
const KRUG_UKLONI_SLIKU = "flex size-5 items-center justify-center rounded-full bg-black/60 text-xs text-white";

/** Veza <label> → <input type="file">; birač otvara pretraživač, ne JavaScript. */
const ID_UNOSA = "pijaca-slike-unos";

/**
 * Polja koja se proveravaju, REDOM KOJIM STOJE NA STRANICI — prva greška po tom
 * redu dobija fokus. Telefon nije na spisku: nije uslov ni za koga.
 */
const POLJA = ["naslov", "slike", "opis", "cena", "kategorija", "mesto", "dodatnaMesta"] as const;
type PoljeOglasa = (typeof POLJA)[number];
type Greske = Partial<Record<PoljeOglasa, string>>;

/** Id elementa koji dobija fokus za svako polje. */
const ID_POLJA: Record<PoljeOglasa, string> = {
  naslov: "polje-novioglas-1",
  opis: "polje-novioglas-2",
  cena: "polje-novioglas-cena",
  kategorija: "kategorija",
  mesto: "polje-novioglas-3",
  dodatnaMesta: "polje-novioglas-dodatna",
  slike: ID_UNOSA,
};
const ID_BLOKA_SLIKA = "polje-novioglas-slike";

/** Naslov ponude koji počinje kao potražnja („Tražim…", „Treba mi…") — savet da se izabere „Tražim". */
const IZGLEDA_KAO_POTRAZNJA = /^(tražim|trazim|treba mi|potreban|potrebna|potrebno)\b/i;

/**
 * Nacrt obrasca u `sessionStorage` (samo tekstualna polja, ne fotografije): ko
 * slučajno ode sa stranice ili mu telefon osveži karticu ne kuca oglas ispočetka.
 * Briše se uspešnom objavom. Svaki pristup je u try/catch — skladište ume da baci
 * (privatan prozor, blokirani podaci), a obrazac mora da radi i bez njega.
 *
 * 🔴 Ponuda i potražnja imaju SVAKA SVOJ nacrt (ispravka 10.12.2026): sa jednim zajedničkim
 * nacrtom „Nova potražnja" je otvarala ponudu, jer je nacrt (upisan čim se forma otvori)
 * vraćao tip iz ranije otvorene ponude i gazio ono što je dugme tražilo. Tip forme sada
 * uvek daje veza (`?tip=potraznja`, bez nje ponuda), a nacrt se čita samo za taj tip.
 */
const KLJUC_NACRTA = "kolo.pijaca.novi-oglas.nacrt";
const kljucNacrta = (tip: "PONUDA" | "POTRAZNJA") => `${KLJUC_NACRTA}.${tip.toLowerCase()}`;
type Nacrt = {
  tip?: "PONUDA" | "POTRAZNJA";
  title?: string;
  description?: string;
  cenaTip?: CenaTip;
  price?: string;
  cenaDo?: string;
  category?: string;
  location?: string;
  dodatnaMesta?: string[];
  phone?: string;
};

function procitajNacrt(tip: "PONUDA" | "POTRAZNJA"): Nacrt | null {
  try {
    const s = window.sessionStorage.getItem(kljucNacrta(tip));
    if (!s) return null;
    const n = JSON.parse(s) as unknown;
    return n && typeof n === "object" ? (n as Nacrt) : null;
  } catch {
    return null;
  }
}
function upisiNacrt(tip: "PONUDA" | "POTRAZNJA", n: Nacrt) {
  try {
    window.sessionStorage.setItem(kljucNacrta(tip), JSON.stringify(n));
  } catch {
    // skladište nije dostupno — nacrt se ne čuva, obrazac radi i dalje
  }
}
function obrisiNacrt(tip: "PONUDA" | "POTRAZNJA") {
  try {
    window.sessionStorage.removeItem(kljucNacrta(tip));
  } catch {
    // isto kao gore
  }
}
const tekst = (v: unknown) => (typeof v === "string" ? v : undefined);

export default function NoviOglasForma({
  defaultLocation = "",
  defaultPhone = "",
  initialTip = "PONUDA",
  verifikovan = true,
  ponudiDoprinos = true,
  gazdinstvo = null,
  uImeGazdinstva = false,
  naSpisku = false,
}: {
  defaultLocation?: string;
  defaultPhone?: string;
  initialTip?: "PONUDA" | "POTRAZNJA";
  /** Nepotvrđenom važi sadržinski minimum kao uslov za objavu. */
  verifikovan?: boolean;
  /**
   * Da li se nepotvrđenom pominje doprinos za prvi oglas (Pravilnik čl. 38). Ne
   * pominje se kad je kanal već iskorišćen — doprinos je zabeležen, evidentiran ili
   * poništen (`DoprinosSadrzaju` postoji).
   */
  ponudiDoprinos?: boolean;
  /** Gazdinstvo čiji je korisnik član — nudi se izbor „u ime gazdinstva" (gazdinstva čl. 18 st. 1). */
  gazdinstvo?: { id: string; naziv: string } | null;
  /** Početni izbor: „u ime gazdinstva" kad korisnik ima gazdinstvo (i u pripremi), osim kad link kaže drugo. */
  uImeGazdinstva?: boolean;
  /** Korisnik je već na spisku za poziv — posle objave mu se ne nudi „Želim da me neko nazove". */
  naSpisku?: boolean;
}) {
  const t = useTranslations("pijaca");
  const tc = useTranslations("common");
  const router = useRouter();
  const [tip, setTip] = useState<"PONUDA" | "POTRAZNJA">(initialTip);
  const jePotraznja = tip === "POTRAZNJA";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cenaTip, setCenaTip] = useState<CenaTip>("FIKSNA");
  const [price, setPrice] = useState("");
  const [cenaDo, setCenaDo] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState(defaultLocation);
  const [dodatnaMesta, setDodatnaMesta] = useState<string[]>([]);
  const [phone, setPhone] = useState(defaultPhone);
  const [zaGazdinstvo, setZaGazdinstvo] = useState(uImeGazdinstva && !!gazdinstvo);
  const [slike, setSlike] = useState<IzabranaSlika[]>([]);
  const [loading, setLoading] = useState(false);
  const [obrada, setObrada] = useState(false);
  /** Greška koja nije vezana za jedno polje (odgovor servera, prekid veze). */
  const [error, setError] = useState("");
  /** Greške po polju — sve odjednom, svaka uz svoje polje. */
  const [greske, setGreske] = useState<Greske>({});
  const [cenaGreskaPolje, setCenaGreskaPolje] = useState<"price" | "cenaDo" | undefined>();
  /**
   * Zašto neka izabrana fotografija nije dodata (format, veličina). Stoji uz polje,
   * ali NE zaustavlja objavu: ostale fotografije su dodate i oglas sme da ide.
   */
  const [slikeNapomena, setSlikeNapomena] = useState("");
  /** Sažetak iznad dugmeta stoji tek posle pokušaja objave. */
  const [pokusano, setPokusano] = useState(false);
  /** Posle objave: kuda vodi uspeh (gazdinstvo ili Pijaca) i id oglasa; `null` dok oglas nije objavljen. */
  const [uspeh, setUspeh] = useState<{ cilj: string; id: string | null; prvi: boolean } | null>(null);
  /** Nacrt je pročitan; tek posle toga se upisuje, da podrazumevane vrednosti ne pregaze sačuvane. */
  const [nacrtSpreman, setNacrtSpreman] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const slikeRef = useRef<IzabranaSlika[]>([]);

  // Sličice se oslobađaju kad ekran ode — inače blob adrese ostaju u memoriji
  // kartice i posle objave oglasa.
  useEffect(() => {
    slikeRef.current = slike;
  }, [slike]);
  useEffect(() => {
    return () => {
      for (const s of slikeRef.current) oslobodiPregled(s);
    };
  }, []);

  // Nacrt se čita posle prvog iscrtavanja (server ne vidi `sessionStorage`).
  useEffect(() => {
    // Tip dolazi iz veze (`initialTip`); nacrt se čita samo za taj tip i tip ne menja.
    const n = procitajNacrt(initialTip);
    if (n) {
      if (tekst(n.title) !== undefined) setTitle(n.title!);
      if (tekst(n.description) !== undefined) setDescription(n.description!);
      if (n.cenaTip === "FIKSNA" || n.cenaTip === "RASPON" || n.cenaTip === "DOGOVOR") setCenaTip(n.cenaTip);
      if (tekst(n.price) !== undefined) setPrice(n.price!);
      if (tekst(n.cenaDo) !== undefined) setCenaDo(n.cenaDo!);
      if (tekst(n.category) !== undefined) setCategory(n.category!);
      if (tekst(n.location) !== undefined) setLocation(n.location!);
      if (Array.isArray(n.dodatnaMesta)) setDodatnaMesta(n.dodatnaMesta.filter((m): m is string => typeof m === "string"));
      if (tekst(n.phone) !== undefined) setPhone(n.phone!);
    }
    setNacrtSpreman(true);
  }, []);

  useEffect(() => {
    if (!nacrtSpreman || uspeh) return;
    upisiNacrt(tip, { tip, title, description, cenaTip, price, cenaDo, category, location, dodatnaMesta, phone });
  }, [nacrtSpreman, uspeh, tip, title, description, cenaTip, price, cenaDo, category, location, dodatnaMesta, phone]);

  /** Greška polja nestaje čim se polje promeni. */
  function ocisti(...polja: PoljeOglasa[]) {
    setGreske((g) => {
      if (!polja.some((p) => g[p])) return g;
      const n = { ...g };
      for (const p of polja) delete n[p];
      return n;
    });
  }

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const izabrane = Array.from(e.target.files ?? []);
    // Reset vrednosti inputa: na mobilnom ponovni izbor iste slike inače ne okine onChange.
    e.target.value = "";
    if (izabrane.length === 0) return;

    const slobodno = MAX_IMAGES - slike.length;
    if (slobodno <= 0) return;

    setObrada(true);
    ocisti("slike");
    setSlikeNapomena("");
    try {
      // Zbir se vodi lokalno kroz petlju: `slike` iz stanja je snimak sa početka
      // obrade, a slike stižu jedna po jedna. Samo ovaj rukovalac menja spisak
      // dok obrada traje, pa je lokalni zbir tačan.
      let tekuce = slike;
      let prekoracenje = false;

      // Jedna po jedna, sa sličicom čim je slika gotova. Paralelno dekodiranje je
      // obaralo karticu na iPhone-u (vidi `slika-upload.ts`), a čekanje na sve
      // odjednom je značilo da se do tada ne vidi ništa.
      const { formatOdbijen, velicinaOdbijena } = await pripremiSlike(
        izabrane.slice(0, slobodno),
        (slika) => {
          // Zbir se meri ODMAH, a ne pri slanju: platforma odbija preveliko telo
          // pre nego što ruta krene, pa bi se to inače videlo tek kao neuspelo
          // objavljivanje bez objašnjenja.
          const sledece = [...tekuce, slika];
          if (sledece.length > MAX_IMAGES || ukupnaVelicina(sledece.map((s) => s.file)) > MAX_UKUPNO) {
            oslobodiPregled(slika);
            prekoracenje = true;
            return;
          }
          tekuce = sledece;
          setSlike(sledece);
        },
      );

      // 🔴 Razlog odbijanja mora da se vidi. Ranije je svaka neuspela slika
      // dobijala poruku „prevelika", pa je čovek uzalud tražio manju fotografiju
      // iako je problem bio format (HEIC sa telefona).
      const razlog = prekoracenje
        ? t("slike_ukupno_prevelike")
        : formatOdbijen
          ? t("slika_format")
          : velicinaOdbijena
            ? t("slika_prevelika")
            : "";
      // Izabrano više nego što staje: dodaje se prvih koliko staje, i to se kaže.
      setSlikeNapomena(razlog || (izabrane.length > slobodno ? t("slike_prvih", { max: MAX_IMAGES }) : ""));
    } finally {
      setObrada(false);
    }
  }

  function ukloniSliku(i: number) {
    oslobodiPregled(slike[i]);
    setSlike((prev) => prev.filter((_, idx) => idx !== i));
    ocisti("slike");
    setSlikeNapomena("");
  }

  /** Prevod razloga iz `parsirajCenu` — ista provera radi i na serveru. */
  function porukaCene(c: CenaParseRezultat): string {
    switch (c.kod) {
      case "PRAZNO":
        return cenaTip === "RASPON" ? t("cena_greska_prazno_raspon") : t("cena_greska_prazno");
      case "DECIMALE":
        return t("cena_greska_decimale");
      case "VELIKO":
        return t("cena_greska_velik", { max: MAX_CENA_TEKST });
      case "REDOSLED":
        return t("cena_greska_redosled");
      case "NEISPRAVNO":
        return t("cena_greska_neispravno");
      default:
        return t("cena_greska_unos");
    }
  }

  const mestoTekst = location.trim();
  // Mesto se šalje u kanonskom obliku iz šifarnika — isto ga razrešava i server.
  const mesto = mestoTekst ? razresiMesto(mestoTekst) : null;

  /**
   * Sve greške odjednom, redom polja na stranici. Sadržinski minimum (naslov,
   * opis, bar jedna fotografija, kategorija, mesto; Uslovi čl. 18) je uslov objave
   * samo nepotvrđenom — ista pravila kao `oglasIspunjavaMinimum` na serveru.
   */
  function proveri(): { g: Greske; cena: CenaParseRezultat } {
    const g: Greske = {};
    if (title.trim().length < 3) g.naslov = t("fali_naslov");
    if (!verifikovan && !description.trim()) g.opis = t("fali_opis");
    const cena = parsirajCenu(cenaTip, price, cenaDo);
    if (!cena.ok) g.cena = porukaCene(cena);
    if (!category) g.kategorija = t("fali_kategorija");
    // Ista rečenica kao uz polje (`LokacijaSearch`) i sa servera (PORUKA_MESTO_IZ_SPISKA).
    // „Beograd” bez opštine (krovno mesto, `beograd-pravila.ts`) ima sopstvenu rečenicu.
    if (mestoTekst && !mesto) g.mesto = jeBeogradBezOpstine(mestoTekst) ? tc("beograd_opstina") : tc("mesto_iz_spiska");
    else if (!verifikovan && !mesto) g.mesto = t("fali_mesto");
    const losaDodatna = mesto ? dodatnaMesta.find((m) => m.trim() && !razresiMesto(m)) : undefined;
    if (losaDodatna) g.dodatnaMesta = jeBeogradBezOpstine(losaDodatna) ? tc("beograd_opstina") : tc("mesto_iz_spiska");
    if (!verifikovan && slike.length === 0) g.slike = t("fali_slika");
    return { g, cena };
  }

  function fokusiraj(polje: PoljeOglasa, cenaPolje?: "price" | "cenaDo") {
    // Posle iscrtavanja poruka, da skrol stane na mesto gde polje stvarno jeste.
    requestAnimationFrame(() => {
      let el: HTMLElement | null = document.getElementById(
        polje === "cena" && cenaPolje === "cenaDo" ? `${ID_POLJA.cena}-do` : ID_POLJA[polje],
      );
      if (polje === "dodatnaMesta" && el)
        el = el.querySelector<HTMLElement>('input[aria-invalid="true"]') ?? el.querySelector<HTMLElement>("input");
      const zaSkrol = polje === "slike" ? document.getElementById(ID_BLOKA_SLIKA) : el;
      zaSkrol?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Dugme se ne gasi zbog nepotpunog oglasa — klik kaže SVE što fali, uz svako
    // polje, i vodi na prvo (merenje 26–28.11.2026: jedna greška po dodiru i
    // poruka samo iznad dugmeta su mesto gde su ljudi odustajali).
    setPokusano(true);
    const { g, cena } = proveri();
    setGreske(g);
    setCenaGreskaPolje(cena.ok ? undefined : cena.polje);
    const prva = POLJA.find((p) => g[p]);
    if (prva) {
      setError("");
      fokusiraj(prva, cena.ok ? undefined : cena.polje);
      return;
    }
    // Ista funkcija radi i na serveru; ovde je samo zaštitna mreža iza provere polja.
    if (!verifikovan) {
      const minimum = oglasIspunjavaMinimum({
        tip,
        title,
        description,
        category,
        location: mesto,
        images: slike.map((s) => s.file.name),
      });
      if (!minimum.ok) {
        setError(t("greska_objavljivanje"));
        return;
      }
    }

    setLoading(true);
    setError("");
    const uImeGazdinstva = !!gazdinstvo && zaGazdinstvo && !jePotraznja;

    try {
      const fd = new FormData();
      fd.append("tip", tip);
      fd.append("title", title.trim());
      fd.append("description", description.trim());
      // Iznos određuje onaj ko postavlja oglas — i ponudu i potražnju (Uslovi čl. 21).
      fd.append("cenaTip", cenaTip);
      fd.append("price", cenaTip === "DOGOVOR" ? "" : price);
      fd.append("cenaDo", cenaTip === "RASPON" ? cenaDo : "");
      fd.append("category", category);
      fd.append("location", mesto ?? "");
      // Dodatna mesta stoje samo uz glavno; bez njega se ne šalju.
      if (mesto) for (const m of dodatnaMesta) if (m.trim()) fd.append("dodatnoMesto", m.trim());
      fd.append("phone", phone.trim());
      if (uImeGazdinstva) fd.append("gazdinstvoId", gazdinstvo.id);
      slike.forEach((s, i) => fd.append(`slika_${i}`, s.file));

      const res = await fetch("/api/pijaca", { method: "POST", body: fd });

      if (!res.ok) {
        // Odgovor ne mora biti naš JSON: preveliko telo (413) i prekoračeno vreme
        // obara platforma pre rute. Zato se poruka bira ovde, a status se ispisuje
        // da bi prijava kvara imala za šta da se uhvati.
        const poruka = await porukaIzOdgovora(res);
        setError(
          poruka ??
            (res.status === 413
              ? t("slike_ukupno_prevelike")
              : `${t("greska_objavljivanje")} (${res.status})`)
        );
        return;
      }
      const odgovor = (await res.json().catch(() => ({}))) as { id?: unknown };
      dogadjaj("oglas_objavljen", { tip: tip.toLowerCase(), kategorija: category });
      obrisiNacrt(tip);
      // Oglas u ime gazdinstva vodi na gazdinstvo (tamo se broje oglasi uz prijavu),
      // pa tu ostaje samopreusmeravanje. Ostali ostaju na potvrdi dok sami ne izaberu
      // kuda dalje (odluka vlasnika 29.11.2026): potvrda kaže da je oglas već na
      // Pijaci i, za prvi oglas kojim se nudi, šta znači odobrenje Fondacije.
      const cilj = uImeGazdinstva ? `/gazdinstva/${gazdinstvo.id}` : "/pijaca";
      setUspeh({
        cilj,
        id: typeof odgovor.id === "string" ? odgovor.id : null,
        prvi: !verifikovan && ponudiDoprinos && !jePotraznja,
      });
      if (uImeGazdinstva) setTimeout(() => router.push(cilj), 1800);
    } catch {
      setError(t("greska_slanje"));
    } finally {
      setLoading(false);
    }
  }

  if (uspeh) {
    const naGazdinstvo = uspeh.cilj !== "/pijaca";
    if (naGazdinstvo)
      return (
        <Stranica sirina="uska">
          <UspehKartica
            naslov={t("uspeh_naslov")}
            opis={t("uspeh_opis_gazdinstvo")}
            dugmeTekst={t("uspeh_dugme_gazdinstvo")}
            onDugme={() => router.push(uspeh.cilj)}
          />
        </Stranica>
      );
    const oglas = uspeh.id ? `/pijaca/${uspeh.id}` : null;
    const opis = uspeh.prvi ? t("uspeh_opis_prvi", { iznos: IZNOS.toLocaleString("sr-RS") }) : t("uspeh_opis");
    // Kandidatu Kola (i nije na spisku) potvrda kaže i SLEDEĆI korak —
    // upoznavanje — sa glavnim dugmetom „Želim da me neko nazove" (29.11.2026; ranije
    // posle objave nije pisalo šta dalje). Obrazac za poziv popunjava se iz oglasa.
    // Uz poziv ide i „Pokaži svoj kod", za onoga ko u Kolu već ima poznanika (196).
    if (!verifikovan && !naSpisku) {
      const nazove = `/kontaktiraj-nas${uspeh.id ? `?oglas=${encodeURIComponent(uspeh.id)}` : ""}`;
      return (
        <Stranica sirina="uska">
          <UspehKartica
            naslov={t("uspeh_naslov")}
            opis={
              <>
                <span className="block">{opis}</span>
                <span className="mt-3 block text-kolo-text">{t("uspeh_sledeci")}</span>
              </>
            }
            dugmeTekst={t("uspeh_nazove")}
            onDugme={() => router.push(nazove)}
            drugoDugme={oglas ? { tekst: t("uspeh_pogledaj"), onKlik: () => router.push(oglas) } : undefined}
            dodatak={<PokaziKodDugme tekst={t("uspeh_pokazi_kod")} velicina="lg" />}
          />
        </Stranica>
      );
    }
    return (
      <Stranica sirina="uska">
        <UspehKartica
          naslov={t("uspeh_naslov")}
          opis={opis}
          dugmeTekst={oglas ? t("uspeh_pogledaj") : t("uspeh_dugme")}
          onDugme={() => router.push(oglas ?? "/pijaca")}
          drugoDugme={oglas ? { tekst: t("uspeh_dugme"), onKlik: () => router.push("/pijaca") } : undefined}
        />
      </Stranica>
    );
  }

  const brojGresaka = POLJA.filter((p) => greske[p]).length;

  return (
    <Stranica sirina="uska">
      {/* „Nazad" u svom redu iznad naslova, kao na ostalim stranicama. `nazad` nosi
          strelicu u prevodu („← Nazad"); NaslovStranice je dodaje sam. */}
      <NaslovStranice
        nazad={{ onClick: () => router.back(), oznaka: t("nazad").replace(/^←\s*/, "") }}
        naslov={jePotraznja ? t("nova_potraznja_naslov") : t("novi_oglas_naslov")}
      />

      {/* Prvi oglas (odluke vlasnika 29.11.2026): samo uz ponudu i samo dok kanal
          doprinosa za prvi oglas (Pravilnik čl. 38) nije iskorišćen, jedna-dve rečenice.
          🔴 Uslov stoji u ISTOJ rečenici i istoj veličini slova kao POEN — oglas je na
          Pijaci odmah, a POEN se evidentira tek kad ga Fondacija odobri (čl. 38 st. 2–3).
          Šta je obavezno kažu zvezdice; objašnjenja uz polja su svedena na ono što
          sprečava grešku ili što pravila traže na ekranu. */}
      {!verifikovan && ponudiDoprinos && !jePotraznja && (
        <Obavestenje vrsta="info">
          <p>{t("neverif_opis", { iznos: IZNOS.toLocaleString("sr-RS") })}</p>
        </Obavestenje>
      )}

      {/* Uputstvo na klik (odluka vlasnika 01.12.2026): šta se može ponuditi — viškovi,
          proizvodi, znanje i rad, ono što stoji neiskorišćeno (neiskorišćeni kapaciteti,
          kao kod Greca) — i kako se piše oglas. Zatvoreno dok ga čovek ne otvori, da
          obrazac ostane kratak (29.11.2026). Merenje 26–30.11: ko nije objavio, otvorio je
          obrazac odmah posle registracije i izašao, jer nije znao šta da ponudi. Samo uz
          ponudu. */}
      {!jePotraznja && (
        <details className="group mb-5 rounded-kontrola border border-kolo-border bg-kolo-surface px-4 py-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-kolo-green-700 [&::-webkit-details-marker]:hidden">
            {t("uputstvo_naslov")}
            <span aria-hidden className="ml-1.5 inline-block transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="mt-3 space-y-3 text-sm text-kolo-text">
            <p>{t("uputstvo_uvod")}</p>
            <ul className="space-y-1.5">
              {(["viskovi", "proizvodi", "rad", "kapaciteti"] as const).map((k) => (
                <li key={k}>
                  <span className="font-semibold">{t(`uputstvo_${k}_naslov`)}</span>: {t(`uputstvo_${k}`)}
                </li>
              ))}
            </ul>
            <p className="font-semibold">{t("uputstvo_kako_naslov")}</p>
            <ul className="list-disc space-y-1 pl-5">
              {([1, 2, 3, 4, 5] as const).map((n) => (
                <li key={n}>{t(`uputstvo_kako_${n}`)}</li>
              ))}
            </ul>
          </div>
        </details>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Nudim / Tražim — od seta 4.8.1 i za novog člana (Uslovi čl. 14 st. 2) */}
        <div>
          <Segmenti
            oznaka={t("tip_oglasa_label")}
            vrednost={tip}
            onPromena={setTip}
            opcije={[
              { vrednost: "PONUDA", oznaka: t("tip_nudim") },
              { vrednost: "POTRAZNJA", oznaka: t("tip_trazim") },
            ]}
            punaSirina
          />
        </div>

        {/* U ime gazdinstva ili lični oglas (Pravilnik o gazdinstvima čl. 18 st. 1) */}
        {gazdinstvo && !jePotraznja && (
          <div>
            <p className="block text-sm font-semibold text-kolo-muted mb-2">{t("gazdinstvo_izbor_label")}</p>
            <Segmenti
              oznaka={t("gazdinstvo_izbor_label")}
              vrednost={zaGazdinstvo ? "da" : "ne"}
              onPromena={(v) => setZaGazdinstvo(v === "da")}
              opcije={[
                { vrednost: "da", oznaka: t("gazdinstvo_u_ime", { naziv: gazdinstvo.naziv }) },
                { vrednost: "ne", oznaka: t("gazdinstvo_licni") },
              ]}
            />
            <p className="mt-1.5 text-xs text-kolo-muted">{zaGazdinstvo ? t("gazdinstvo_u_ime_hint") : t("gazdinstvo_licni_hint")}</p>
          </div>
        )}

        {/* Naslov */}
        <Polje
          oznaka={t("naslov_required")}
          greska={greske.naslov}
          pomoc={!jePotraznja && IZGLEDA_KAO_POTRAZNJA.test(title.trim()) ? t("naslov_mozda_trazis") : undefined}
        >
          <input id={ID_POLJA.naslov}
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => { setTitle(e.target.value); ocisti("naslov"); }}
            placeholder={jePotraznja ? t("naslov_placeholder_potraznja") : t("naslov_placeholder")}
            className={KLASE_UNOSA}
          />
        </Polje>

        {/* Fotografije — odmah posle naslova (odluka vlasnika 29.11.2026): to je
            najteži obavezni korak (kamera, galerija, obrada), pa ne sme da čeka na
            dnu; obrada teče dok čovek piše opis. Bar jedna je uslov samo nepotvrđenom. */}
        <div id={ID_BLOKA_SLIKA}>
          <p className="block text-sm font-semibold text-kolo-text mb-2">
            {verifikovan ? t("slike_label") : t("slike_label_obavezno")}{" "}
            <span className="text-kolo-muted font-normal">
              {verifikovan ? t("slike_do", { max: MAX_IMAGES }) : t("slike_do_obavezno", { max: MAX_IMAGES })}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {slike.map((s, i) => (
              <div key={s.pregled} className="relative w-24 h-24 rounded-kontrola border border-kolo-border overflow-hidden bg-kolo-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={s.pregled}
                  alt=""
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => ukloniSliku(i)}
                  aria-label={t("slika_ukloni")}
                  className={DUGME_UKLONI_SLIKU}
                >
                  <span className={KRUG_UKLONI_SLIKU}>×</span>
                </button>
              </div>
            ))}
            {/* 🔴 Dodavanje slike ide preko <label>, ne preko dugmeta koje programski
                klikne skriveni <input>. Na iOS Safariju se birač tako otvori, čovek
                izabere fotografiju — i `change` nikad ne stigne do stranice: nema
                sličica, nema poruke, ostane na obrascu. Isto sa jednom kao sa pet
                slika, pa se ne vidi kao problem sa slikom nego kao „ne radi".
                Uz `<label htmlFor>` birač otvara sam pretraživač, bez ijedne linije
                JavaScripta u tom putu. NE VRAĆATI `onClick={() => fileRef.click()}`.
                Prazna: velika pločica sa rečima; posle prve slike mala „+ Dodaj". */}
            {slike.length < MAX_IMAGES && (
              <label
                htmlFor={ID_UNOSA}
                aria-disabled={obrada}
                className={`${slike.length === 0 ? "w-full h-28 gap-1" : "w-24 h-24"} rounded-kontrola border-2 border-dashed flex flex-col items-center justify-center text-kolo-green-700 hover:border-kolo-muted transition-colors cursor-pointer ${greske.slike ? "border-kolo-danger" : "border-kolo-border"} ${obrada ? "opacity-60 pointer-events-none" : ""}`}
              >
                {obrada ? (
                  <>
                    <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" strokeLinecap="round" />
                    </svg>
                    {slike.length === 0 && <span className="text-xs text-kolo-muted">{t("slike_priprema")}</span>}
                  </>
                ) : slike.length === 0 ? (
                  <>
                    <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.6l1.4-2h7l1.4 2h1.6A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z" />
                      <circle cx="12" cy="13" r="3.5" />
                    </svg>
                    <span className="text-sm font-semibold">{t("slike_dodaj")}</span>
                  </>
                ) : (
                  <span className="text-sm font-semibold">{t("slike_dodaj_jos")}</span>
                )}
              </label>
            )}
          </div>
          {/* 🔴 `sr-only`, a NE `hidden`: polje sa `display: none` iOS ume da odseče
              od stranice pa izbor fotografije nigde ne stigne. Ovako je nevidljivo,
              a i dalje je živo polje obrasca. */}
          <input
            id={ID_UNOSA}
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={handleFiles}
            aria-invalid={greske.slike ? true : undefined}
            aria-describedby={greske.slike || slikeNapomena ? `${ID_UNOSA}-greska` : undefined}
          />
          {(greske.slike || slikeNapomena) && (
            <p id={`${ID_UNOSA}-greska`} role="alert" className="mt-1 text-sm text-kolo-danger">{greske.slike || slikeNapomena}</p>
          )}
          {/* Kod potražnje jedna rečenica: kakva slika i šta se ne stavlja (fotografije dece). */}
          {(slike.length >= MAX_IMAGES || jePotraznja) && (
            <p className="mt-1.5 text-xs text-kolo-muted">
              {slike.length >= MAX_IMAGES ? t("slike_popunjeno", { max: MAX_IMAGES }) : t("slike_pomoc_potraznja")}
            </p>
          )}
        </div>

        {/* Opis — obavezan samo nepotvrđenom (sadržinski minimum) */}
        <Polje
          oznaka={verifikovan ? t("opis_label") : t("opis_label_obavezno")}
          greska={greske.opis}
          // Opis se seče na 500 znakova; pri kraju se to vidi, da nalepljen tekst ne nestane bez reči.
          pomoc={description.length >= MAX_OPIS - 100 ? `${description.length}/${MAX_OPIS}` : undefined}
        >
          <textarea id={ID_POLJA.opis}
            rows={4}
            maxLength={MAX_OPIS}
            value={description}
            onChange={(e) => { setDescription(e.target.value); ocisti("opis"); }}
            placeholder={jePotraznja ? t("opis_placeholder_potraznja") : t("opis_placeholder")}
            className={KLASE_UNOSA + " resize-none"}
          />
        </Polje>

        {/* Iznos — i kod ponude i kod potražnje; određuje ga onaj ko postavlja oglas
            (Uslovi čl. 21). Kod potražnje je to iznos koji predlaže. */}
        <CenaUnos
          cenaTip={cenaTip}
          setCenaTip={(v) => { setCenaTip(v); ocisti("cena"); }}
          price={price}
          setPrice={(v) => { setPrice(v); ocisti("cena"); }}
          cenaDo={cenaDo}
          setCenaDo={(v) => { setCenaDo(v); ocisti("cena"); }}
          t={t}
          oznaka={jePotraznja ? t("iznos_predlazes_label") : undefined}
          greska={greske.cena}
          greskaPolje={cenaGreskaPolje}
          idPolja={ID_POLJA.cena}
          jedinica={t("cena_jedinica")}
        />

        {/* Kategorija — padajući meni, obavezno polje. Trinaest čipova je u
            obrascu pravilo prelom u tri-četiri reda i guralo ostala polja
            nadole; ovde se bira tačno jedna, pa je meni tačniji oblik. Native
            <select> namerno: na telefonu otvara sistemski birač i ne traži
            sopstveno hvatanje klika izvan panela. Čipovi ostaju na Pijaci i u
            profilu, gde je izbor višestruk. */}
        <div>
          <Polje
            oznaka={t("kategorija_label")}
            greska={greske.kategorija}
            // Pomoć uz dve kategorije koje su se mešale (29.11.2026): proizvod ide u hranu i
            // poljoprivredne proizvode, a posao na njivi u radove. Napomena o propisima za
            // hranu (P1-M3) je uklonjena odlukom vlasnika; odgovornost nosi Uslovi čl. 22 st. 3.
            pomoc={
              category === "hrana-i-pice"
                ? t("kategorija_hrana_primeri")
                : category === "njiva-basta-zivotinje"
                  ? t("kategorija_njiva_primeri")
                  : undefined
            }
          >
            <select
              id={ID_POLJA.kategorija}
              value={category}
              onChange={(e) => { setCategory(e.target.value); ocisti("kategorija"); }}
              className={`${KLASE_UNOSA.replace(" text-kolo-text", "")} ${
                category ? "text-kolo-text" : "text-kolo-muted"
              }`}
            >
              <option value="">{t("kategorija_izaberi")}</option>
              {KATEGORIJE.map((slug) => (
                <option key={slug} value={slug} className="text-kolo-text">
                  {kategorijaEmoji(slug)} {t(`kategorija_${kategorijaKljuc(slug)}`)}
                </option>
              ))}
            </select>
          </Polje>
          {/* Poziv za gazdinstvo (117): stoji ovde, a ne u vodiču — kad čovek bez gazdinstva
              izabere kategoriju hrane ili njive. */}
          {!gazdinstvo && !jePotraznja && (category === "hrana-i-pice" || category === "njiva-basta-zivotinje") && (
            <p className="mt-2 text-sm text-kolo-text">
              {t("gazdinstvo_poziv")}{" "}
              <Link href="/gazdinstva/prijava" className="font-semibold text-kolo-green-700 hover:underline">
                {t("gazdinstvo_poziv_veza")} →
              </Link>
            </p>
          )}
        </div>

        {/* Lokacija — obavezna samo nepotvrđenom; kad je upisana, mora biti
            naselje iz šifarnika (proverava se ovde, PRE slanja fotografija). */}
        <div>
          <Polje
            oznaka={verifikovan ? t("lokacija_label") : t("lokacija_label_obavezno")}
            opciono={verifikovan ? t("lokacija_opciono") : undefined}
            greska={greske.mesto}
          >
            <LokacijaSearch
              vanSrbije
              oznakaVanSrbije={tc("mesto_van_srbije_oglas")}
              id={ID_POLJA.mesto}
              value={location}
              onChange={(v) => { setLocation(v); ocisti("mesto", "dodatnaMesta"); }}
              placeholder={t("lokacija_placeholder")}
            />
          </Polje>
          {mestoTekst && (
            <div id={ID_POLJA.dodatnaMesta} className="mt-2">
              <DodatnaMestaPolje
                mesta={dodatnaMesta}
                onChange={(m) => { setDodatnaMesta(m); ocisti("dodatnaMesta"); }}
                max={MAX_MESTA_OGLASA}
              />
              {greske.dodatnaMesta && (
                <p role="alert" className="mt-1 text-sm text-kolo-danger">{greske.dodatnaMesta}</p>
              )}
            </div>
          )}
        </div>

        {/* Kontakt telefon — popunjava se iz profila, bez dodatnog objašnjenja (odluke
            vlasnika 29.11.2026; pravni čitač je prijavio rizik iz Uslova čl. 16 st. 6). */}
        <Polje oznaka={t("kontakt_telefon")} opciono={t("lokacija_opciono")} pomoc={t("kontakt_telefon_pomoc")}>
          <input id="polje-novioglas-4"
            type="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t("kontakt_placeholder")}
            className={KLASE_UNOSA}
          />
        </Polje>

        {/* Kratak sažetak uz dugme (svaka greška stoji i uz svoje polje), odnosno
            greška servera kad su sva polja u redu. */}
        {pokusano && brojGresaka > 0 ? (
          <Obavestenje vrsta="greska">{t("greske_sazetak", { broj: brojGresaka })}</Obavestenje>
        ) : error ? (
          <Obavestenje vrsta="greska">{error}</Obavestenje>
        ) : null}

        <button
          type="submit"
          disabled={loading || obrada}
          className={klaseDugmeta({ velicina: "lg", punaSirina: true })}
        >
          {loading ? t("objavljivanje") : obrada ? t("slike_priprema") : jePotraznja ? t("objavi_potraznja") : t("objavi_oglas")}
        </button>
      </form>
    </Stranica>
  );
}
