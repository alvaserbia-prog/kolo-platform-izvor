"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import LokacijaSearch from "@/components/LokacijaSearch";
import { koordinateZaMesto } from "@/lib/udaljenost";
import { nadjiAdresu } from "@/lib/geokodiranje";
import { MAX_NAZIV, MAX_OPIS } from "@/lib/gazdinstvo-pravila";
import { drzavaMesta, tackaUDrzavi } from "@/lib/drzava-pravila";
import { MAX_IME_PREZIME, procitajImePrezime } from "@/lib/identitet-pravila";
import { ispravanTelefon } from "@/lib/nov-clan-pravila";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import { klaseKartice } from "@/components/ui/Kartica";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import SklopivaIzjava from "@/components/SklopivaIzjava";

const MapaGazdinstava = dynamic(() => import("@/components/MapaGazdinstava"), { ssr: false });

type Pocetno = {
  naziv: string;
  opis: string;
  bpg: string;
  neregistrovano: boolean;
  naselje: string;
  adresa: string;
  lat: number | null;
  lng: number | null;
  uloga: "NOSILAC" | "CLAN";
  /** Izjava o prikazu adrese uz tačku na mapi već data (čl. 5 st. 1 t. 3). */
  imaIzjavuAdrese: boolean;
};

/**
 * Forma prijave gazdinstva (Pravilnik o gazdinstvima čl. 5). Tačna lokacija se
 * pronalazi po adresi ili bira klikom na mapu. Adresa je obavezna (čl. 5 st. 1 t. 3) i
 * ispisuje se uz tačku na mapi — uz OBAVEZNU izjavu podnosioca da je saglasan da se
 * adresa prikazuje (dopuna 20.10.2026). 🔴 Izjava se ne povlači; prikaz prestaje
 * samo prestankom gazdinstva (čl. 19 st. 4, Politika čl. 25).
 *
 * Ime i prezime podnosioca (čl. 5 st. 1 t. 8) traži se samo dok nalog nema upisano ime;
 * ide u evidenciju identiteta, ne na gazdinstvo, i ne prikazuje se drugima.
 *
 * Broj telefona (čl. 5 st. 1 t. 9) je broj NOSIOCA, odnosno podnosioca kad nosilac nema
 * nalog — samo za razgovor iz čl. 8; vidi ga samo Fondacija i briše se odlukom.
 *
 * `samoNosilac` (čl. 4 st. 1 t. 2–3; set 4.8.3): korisnik i gost Kola prijavljuju
 * gazdinstvo, upisano ili neupisano u Registar, samo kao nosilac; izvod se ne
 * prilaže (čl. 3 st. 3).
 */
export default function PrijavaForma({
  izmenaId,
  pocetno,
  upisanoIme,
  samoNosilac = false,
  trebaTelefon = false,
}: {
  izmenaId?: string;
  pocetno?: Pocetno;
  upisanoIme: string | null;
  samoNosilac?: boolean;
  /** Broj za razgovor još nije ostavljen (nova prijava ili zatečena bez broja). */
  trebaTelefon?: boolean;
}) {
  const t = useTranslations("gazdinstva");
  const router = useRouter();
  const [imePrezime, setImePrezime] = useState("");
  // Broj nosioca za razgovor sa Fondacijom pre odobrenja (čl. 5 st. 1 t. 9, 8).
  const [telefon, setTelefon] = useState("");
  const [naziv, setNaziv] = useState(pocetno?.naziv ?? "");
  const [opis, setOpis] = useState(pocetno?.opis ?? "");
  const [bpg, setBpg] = useState(pocetno?.bpg ?? "");
  // BPG je jedno neobavezno polje, bez kućice (217): bez broja gazdinstvo je neregistrovano.
  const neregistrovano = bpg.trim().length === 0;
  const [naselje, setNaselje] = useState(pocetno?.naselje ?? "");
  const [tacka, setTacka] = useState<{ lat: number; lng: number } | null>(
    pocetno?.lat != null && pocetno?.lng != null ? { lat: pocetno.lat, lng: pocetno.lng } : null,
  );
  const [uloga, setUloga] = useState<"NOSILAC" | "CLAN">(samoNosilac ? "NOSILAC" : (pocetno?.uloga ?? "NOSILAC"));
  const [izjava, setIzjava] = useState(!!izmenaId);
  const trebaIzjavaAdrese = !pocetno?.imaIzjavuAdrese;
  const [izjavaAdresa, setIzjavaAdresa] = useState(false);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const [adresa, setAdresa] = useState(pocetno?.adresa ?? "");
  const [trazi, setTrazi] = useState(false);
  const [porukaAdrese, setPorukaAdrese] = useState<string | null>(null);
  const [pronadjeno, setPronadjeno] = useState<[number, number] | null>(null);

  const centarNaselja = useMemo(() => {
    if (tacka) return null;
    const k = koordinateZaMesto(naselje);
    return k ? ([k[0], k[1]] as [number, number]) : null;
  }, [naselje, tacka]);
  const centar = pronadjeno ?? centarNaselja;

  // Gazdinstvo u državi kojoj je sistem otvoren (Pravilnik čl. 53) nije u Registru
  // poljoprivrednih gazdinstava Srbije: BPG se ne pita, a tačka mora biti u toj državi.
  // Isto odlučuje server (`procitajPrijavu`).
  const drzava = drzavaMesta(naselje);
  const uSrbiji = drzava === "RS";

  async function pronadjiNaMapi() {
    if (!adresa.trim() || trazi) return;
    setTrazi(true);
    setPorukaAdrese(null);
    try {
      const t0 = await nadjiAdresu(adresa, naselje);
      if (!t0) {
        setPorukaAdrese(t("adresa_nije_nadjena"));
        return;
      }
      setTacka(t0);
      setPronadjeno([t0.lat, t0.lng]);
      setPorukaAdrese(t("adresa_nadjena"));
    } catch {
      setPorukaAdrese(t("adresa_nije_nadjena"));
    } finally {
      setTrazi(false);
    }
  }

  const spremno =
    (upisanoIme !== null || procitajImePrezime(imePrezime).ok) &&
    (!trebaTelefon || ispravanTelefon(telefon)) &&
    naziv.trim().length >= 2 &&
    opis.trim().length > 0 &&
    naselje.trim().length > 0 &&
    adresa.trim().length >= 3 &&
    tacka !== null &&
    tackaUDrzavi(tacka.lat, tacka.lng, drzava) &&
    izjava &&
    (!trebaIzjavaAdrese || izjavaAdresa);

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    if (radi) return;
    // Dugme se ne gasi zbog nepotpunog obrasca: klik kaže šta fali (dizajn-sistem.md).
    if (!spremno || !tacka) {
      // Obrazac imenuje polja koja fale (220), ne samo da nešto fali.
      const fale = [
        !(upisanoIme !== null || procitajImePrezime(imePrezime).ok) && t("polje_ime_prezime"),
        trebaTelefon && !ispravanTelefon(telefon) && t("polje_telefon"),
        naziv.trim().length < 2 && t("polje_naziv"),
        !opis.trim() && t("polje_opis"),
        !naselje.trim() && t("polje_naselje"),
        adresa.trim().length < 3 && t("polje_adresa"),
        (tacka === null || !tackaUDrzavi(tacka.lat, tacka.lng, drzava)) && t("polje_lokacija"),
        (!izjava || (trebaIzjavaAdrese && !izjavaAdresa)) && t("prijava_fali_izjava"),
      ].filter(Boolean);
      setGreska(t("prijava_fali_polja", { polja: fale.join(", ") }));
      return;
    }
    setRadi(true);
    setGreska(null);
    try {
      const res = await fetch(izmenaId ? `/api/gazdinstva/${izmenaId}` : "/api/gazdinstva", {
        method: izmenaId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          naziv,
          opis,
          bpg: neregistrovano || !uSrbiji ? "" : bpg,
          neregistrovano: neregistrovano || !uSrbiji,
          naselje,
          adresa,
          lat: tacka.lat,
          lng: tacka.lng,
          uloga,
          ...(trebaIzjavaAdrese ? { izjavaAdresa } : {}),
          ...(upisanoIme === null ? { imePrezime } : {}),
          ...(trebaTelefon ? { telefon } : {}),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGreska(d.error ?? t("greska"));
        return;
      }
      // Posle otvaranja prijave strana nacrta kaže šta je sledeći korak (B8, 29.11.2026).
      router.push(izmenaId ? `/gazdinstva/${izmenaId}` : `/gazdinstva/${d.id}?otvoreno=1`);
      router.refresh();
    } finally {
      setRadi(false);
    }
  }

  const polje = KLASE_UNOSA;
  const oznaka = "mb-1.5 block text-sm font-medium text-kolo-text";

  return (
    <form onSubmit={posalji} noValidate className={`space-y-5 ${klaseKartice()}`}>
      <div>
        <label htmlFor="polje2-prijava-1" className={oznaka}>{t("polje_ime_prezime")}</label>
        {upisanoIme === null ? (
          <input id="polje2-prijava-1"
            className={polje}
            maxLength={MAX_IME_PREZIME}
            autoComplete="name"
            value={imePrezime}
            onChange={(e) => setImePrezime(e.target.value)}
          />
        ) : (
          <p className="text-sm text-kolo-text">{upisanoIme}</p>
        )}
      </div>

      {trebaTelefon && (
        <div>
          {/* Fondacija razgovara sa nosiocem (gazdinstva čl. 8): član upisuje broj nosioca. */}
          <label htmlFor="gaz-telefon" className={oznaka}>{t(uloga === "CLAN" ? "polje_telefon_nosioca" : "polje_telefon")}</label>
          <input
            id="gaz-telefon"
            className={polje}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={telefon}
            onChange={(e) => setTelefon(e.target.value)}
          />
        </div>
      )}

      <div>
        <label htmlFor="polje-prijava-1" className={oznaka}>{t("polje_naziv")}</label>
        <input id="polje-prijava-1" className={polje} maxLength={MAX_NAZIV} value={naziv} onChange={(e) => setNaziv(e.target.value)} placeholder={t("polje_naziv_primer")} />
      </div>

      {uSrbiji && <div>
        <label htmlFor="polje-prijava-2" className={oznaka}>{t("polje_bpg")}</label>
        <input id="polje-prijava-2"
          className={polje}
          inputMode="numeric"
          value={bpg}
          onChange={(e) => setBpg(e.target.value)}
        />
        <p className="mt-1 text-xs text-kolo-muted">{t("polje_bpg_napomena")}</p>
      </div>}

      <div>
        <p className={oznaka}>{t("polje_uloga")}</p>
        <div className="flex flex-wrap gap-4 text-sm" role="radiogroup" aria-label={t("polje_uloga")}>
          <label className="flex min-h-9 items-center gap-2">
            <input type="radio" checked={uloga === "NOSILAC"} onChange={() => setUloga("NOSILAC")} />
            {t("uloga_nosilac_opis")}
          </label>
          {!samoNosilac && (
            <label className="flex min-h-9 items-center gap-2">
              <input type="radio" checked={uloga === "CLAN"} onChange={() => setUloga("CLAN")} />
              {t("uloga_clan_opis")}
            </label>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="polje-prijava-3" className={oznaka}>{t("polje_opis")}</label>
        <textarea id="polje-prijava-3"
          className={`${polje} min-h-[120px]`}
          maxLength={MAX_OPIS}
          value={opis}
          onChange={(e) => setOpis(e.target.value)}
          placeholder={t("polje_opis_primer")}
        />
      </div>

      <div>
        <label htmlFor="polje-prijava-4" className={oznaka}>{t("polje_naselje")}</label>
        <LokacijaSearch id="polje-prijava-4" value={naselje} onChange={setNaselje} />
      </div>

      <div>
        <label htmlFor="polje2-prijava-2" className={oznaka}>{t("polje_adresa")}</label>
        <div className="mb-2 flex gap-2">
          <input id="polje2-prijava-2"
            className={polje}
            value={adresa}
            onChange={(e) => setAdresa(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void pronadjiNaMapi();
              }
            }}
            placeholder={t("polje_adresa_primer")}
            autoComplete="off"
          />
          <Dugme
            varijanta="sekundarno"
            className="shrink-0 min-h-11"
            onClick={() => void pronadjiNaMapi()}
            disabled={trazi || !adresa.trim()}
          >
            {trazi ? t("adresa_trazim") : t("adresa_pronadji")}
          </Dugme>
        </div>
        {porukaAdrese && <p className="mb-4 text-xs text-kolo-muted">{porukaAdrese}</p>}
        <p className={oznaka}>{t("polje_lokacija")}</p>
        <MapaGazdinstava
          izbor={tacka}
          onIzbor={setTacka}
          centar={centar}
          zumCentra={pronadjeno ? 17 : 14}
          visina={340}
        />
      </div>

      {/* Saglasnosti: kućica i kratka rečenica vidljive, pun tekst se otvara strelicom
          (odluka vlasnika 28.11.2026). Pun tekst je isti kao do sada. */}
      {trebaIzjavaAdrese && (
        <SklopivaIzjava
          naslov={t("izjava_adresa_naslov")}
          tekst={t("izjava_adresa")}
          oznaceno={izjavaAdresa}
          onOznaci={setIzjavaAdresa}
          otvoriLabela={t("izjava_prikazi_tekst")}
        />
      )}

      {!izmenaId && (
        <SklopivaIzjava
          naslov={t("izjava_naslov")}
          tekst={t("izjava")}
          oznaceno={izjava}
          onOznaci={setIzjava}
          otvoriLabela={t("izjava_prikazi_tekst")}
        />
      )}

      {/* Obaveštenje pri prikupljanju podataka: akt koji uređuje prijavu i
          Politika privatnosti (ime, adresa, tačka na mapi — odeljci 4.13 i 4.14). */}
      <p className="text-xs text-kolo-muted">
        {t("pravilnik_napomena")}{" "}
        <Link href="/pravilnik/gazdinstva" className="underline">{t("pravilnik_link")}</Link>{" "}
        {t("privatnost_napomena")}{" "}
        <Link href="/privatnost" className="underline">{t("privatnost_link")}</Link>
      </p>

      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}

      <Dugme type="submit" velicina="lg" punaSirina disabled={radi}>
        {izmenaId ? t("sacuvaj") : t("prijava_posalji")}
      </Dugme>
      {!izmenaId && <p className="text-xs text-kolo-muted">{t("prijava_sledeci_korak")}</p>}
    </form>
  );
}
