"use client";

import { adresaSlikeOglasa, oznakaSlike } from "@/lib/slika-oglasa-pravila";
import DodatnaMestaPolje from "@/components/DodatnaMestaPolje";
import LokacijaSearch from "@/components/LokacijaSearch";
import { MAX_MESTA_OGLASA, mestaOglasa } from "@/lib/mesta-pravila";
import { NOVIH_RAZGOVORA_DNEVNO } from "@/lib/nov-clan-pravila";
import { useState, useRef, useEffect } from "react";
import { intlTag } from "@/lib/format";
import { useRouter, useSearchParams } from "next/navigation";
import { IZ_ADMINA } from "@/lib/povratak-admin";
import { useTranslations, useLocale } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import Pseudonim from "@/components/Pseudonim";
import { profilHref } from "@/lib/profil-link";
import CenaUnos from "@/components/CenaUnos";
import IzborKategorije, { usePrimeriKategorije } from "@/components/IzborKategorije";
import KucicaDomacaHrana from "@/components/KucicaDomacaHrana";
import { KATEGORIJA_HRANE, smeOznakaDomaceHrane } from "@/lib/domaca-hrana-pravila";
import PodeliOglas from "@/components/PodeliOglas";
import { formatCenaGlavni, iznosZaJedinicu, prikaziJedinicuCene, parsirajCenu, type CenaTip } from "@/lib/cena-oglas";
import { kategorijaKljuc, kategorijaEmoji } from "@/lib/kategorije";
import { PRIJAVA_RAZLOZI, type PrijavaRazlogKod } from "@/lib/moderacija";

/** „×" na sličici: vidljiv krug od 20 px, dodirna meta 40 px (gornji desni ugao sličice). */
const DUGME_UKLONI_SLIKU = "absolute top-0 right-0 flex size-10 items-start justify-end p-0.5";
const KRUG_UKLONI_SLIKU = "flex size-5 items-center justify-center rounded-full bg-black/60 text-xs text-white";

/** Veza <label> → <input type="file"> pri izmeni oglasa. */
const ID_UNOSA_IZMENA = "pijaca-izmena-slike-unos";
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
import Obavestenje from "@/components/ui/Obavestenje";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import { klaseKartice } from "@/components/ui/Kartica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Pecat from "@/components/ui/Pecat";
import Stranica from "@/components/ui/Stranica";
import PrepisPovodomOglasa from "./PrepisPovodomOglasa";
import PushObavestenja from "@/components/PushObavestenja";
import { PISI_PARAM } from "@/lib/kontakt-oglas";
import { SaZnakom, usePoen } from "@/components/Mera";

interface OglasProps {
  id: string;
  title: string;
  description: string;
  tip: string;
  cenaTip: string;
  price: number | null;
  cenaDo: number | null;
  category: string;
  images: string[];
  location: string | null;
  /** Dodatna mesta oglasa (uz `location`). */
  dodatnaMesta: string[];
  phone: string | null;
  status: string;
  createdAt: string;
  sellerId: string;
  sellerPseudonim: string;
  sellerVerified: boolean;
  /** Oglas u ime odobrenog gazdinstva (Pravilnik o gazdinstvima čl. 18 st. 2) — vodi na profil. */
  /** Oznaka DOMAĆE (`jeDomace`): označen oglas odobrenog proizvođača. */
  domace?: boolean;
  /** Oglašivač je oglas označio kao domaću hranu. */
  domacaHrana?: boolean;
  isMine: boolean;
  /** Broj pregleda — prikazuje se samo oglašivaču. */
  pregledi: number;
  /** Razlog uklanjanja — šalje se samo vlasniku (Uslovi čl. 29 st. 2). */
  uklonjenRazlog: string | null;
}

interface Props {
  oglas: OglasProps;
  isVerified: boolean;
  /** Prijavljen posetilac sme da prijavi sporan oglas; gost ne. */
  jePrijavljen: boolean;
  /**
   * Sme li posmatrač da POKRENE razgovor povodom oglasa — izračunato na serveru
   * (`smePokrenutiRazgovor`), istom funkcijom koju zove i `POST /api/poruke`.
   * `isVerified` odlučuje samo o prikazu telefona (Politika čl. 12 st. 2).
   */
  smePisati?: boolean;
  /**
   * Sme li posmatrač da prepiše POEN oglašivaču — izračunato na serveru istim
   * pravilima kao `/api/transfer` (`smeDaSalje`, nadoknada). Dugme je samo prečica;
   * prepis i dalje odlučuje ruta.
   */
  smePrepisati?: boolean;
  /** Natpis strelice nazad u admin panel; oblast `admin` ne stiže u pregledač van panela. */
  natpisPanela: string;
}

export default function OglasDetalj({
  oglas,
  isVerified,
  jePrijavljen,
  smePisati = false,
  smePrepisati = false,
  natpisPanela,
}: Props) {
  const locale = useLocale();
  const { mera } = usePoen();
  const t = useTranslations("pijaca");
  const tc = useTranslations("common");
  const router = useRouter();
  // Otvoren iz admin panela (`?iz=admin`): strelica vraća u panel, na isti tab i
  // filter (odluka vlasnika 29.11.2026); bez istorije (nova kartica) vodi na /admin.
  const izAdminPanela = useSearchParams().get("iz") === IZ_ADMINA;
  const [activeSlika, setActiveSlika] = useState(0);
  // Slika koja nije stigla se ne crta kao polomljena ikonica sa `alt` tekstom —
  // detalj tada izgleda kao oglas bez slike.
  // Pamti se ADRESA koja nije stigla: posle izmene oglasa nova slika dobija novu priliku.
  const [palaAdresa, setPalaAdresa] = useState<string | null>(null);
  const [deaktiviranjeLoading, setDeaktiviranjeLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [kontaktGreska, setKontaktGreska] = useState("");
  const jePotraznja = oglas.tip === "POTRAZNJA";
  // Kontakt sa oglasa (29.11.2026, odluka vlasnika): dugme otvara polje za poruku
  // ovde, sa predloženim tekstom koji se menja; razgovor nastaje tek slanjem. Sa
  // kartice Pijace se dolazi sa `?pisi=1`, pa je polje odmah otvoreno.
  const pisiOdmah = useSearchParams().get(PISI_PARAM) === "1";
  const [pisanje, setPisanje] = useState(pisiOdmah);
  const [tekstPoruke, setTekstPoruke] = useState(() =>
    jePotraznja
      ? t("kontakt_predlog_potraznja", { naslov: oglas.title })
      : t("kontakt_predlog", { naslov: oglas.title }),
  );
  /** Id razgovora u koji je poruka otišla — posle slanja stoji potvrda. */
  const [poslato, setPoslato] = useState<string | null>(null);
  const poljePorukeRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (pisanje && !poslato) poljePorukeRef.current?.focus();
  }, [pisanje, poslato]);

  // Zabeleži pregled oglasa — jednom po pretraživaču dnevno, da povratak na
  // isti oglas ne naduvava brojač. Sopstvene preglede odbija server.
  useEffect(() => {
    if (oglas.isMine) return;
    const kljuc = `pregled:${oglas.id}`;
    const danas = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(kljuc) === danas) return;
      localStorage.setItem(kljuc, danas);
    } catch {
      // Privatni režim / blokirano skladište — svejedno prijavi pregled.
    }
    void fetch(`/api/pijaca/${oglas.id}/pregled`, { method: "POST" }).catch(() => {});
  }, [oglas.id, oglas.isMine]);

  async function handlePosalji() {
    const tekst = tekstPoruke.trim();
    if (!tekst) {
      setKontaktGreska(t("kontakt_poruka_prazna"));
      return;
    }
    setChatLoading(true);
    setKontaktGreska("");
    try {
      // Razgovor i prva poruka nastaju ZAJEDNO: prazan razgovor oglašivaču ne
      // šalje ni mejl ni obaveštenje (šest od trinaest razgovora od 25.10. do
      // 29.11.2026 ostalo je bez ijedne poruke). `oglasId` daje karticu oglasa
      // iznad prve poruke u razgovoru.
      const res = await fetch("/api/poruke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: oglas.sellerId, oglasId: oglas.id, tekst }),
      });
      // Odbijen razgovor se kaže rečenicom servera (npr. dnevni broj novih
      // razgovora) — ranije je dugme samo ćutalo, pa je izgledalo kao da ne radi.
      if (!res.ok) {
        setKontaktGreska((await porukaIzOdgovora(res)) ?? `${t("greska_generalna")} (${res.status})`);
        return;
      }
      dogadjaj("kontakt_oglasivaca", { izvor: "oglas" });
      const data = await res.json();
      setPoslato(data.konverzacijaId);
    } catch {
      setKontaktGreska(t("greska_generalna"));
    } finally {
      setChatLoading(false);
    }
  }

  /** Glavno dugme kontakta i dugme „Pošalji poruku". */
  const klasaKontaktDugmeta =
    "rounded-kontrola font-semibold text-white transition-colors disabled:opacity-50 min-h-12 bg-kolo-green-700 px-5 text-base hover:bg-kolo-green-800";

  // Izmena može da ukloni sliku koja je bila izabrana.
  const redniAktivne = activeSlika < oglas.images.length ? activeSlika : 0;
  const adresaAktivne = adresaSlikeOglasa(oglas.id, redniAktivne, oznakaSlike(oglas.images[redniAktivne]));
  const imaSlika = oglas.images.length > 0 && palaAdresa !== adresaAktivne;
  const dostupan = oglas.status === "ACTIVE";

  async function handleDeaktiviraj() {
    setDeaktiviranjeLoading(true);
    const res = await fetch(`/api/pijaca/${oglas.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ akcija: "deaktiviraj" }),
    });
    setDeaktiviranjeLoading(false);
    if (res.ok) router.push("/profil/oglasi");
  }

  if (editMode) {
    return (
      <IzmeniOglas
        oglas={oglas}
        onCancel={() => setEditMode(false)}
        onSuccess={() => { setEditMode(false); router.refresh(); }}
      />
    );
  }

  const oznakaNijeUKolu = (
    <span className="inline-block shrink-0 rounded-md border border-kolo-border bg-kolo-surface px-2 py-0.5 text-[11px] font-medium text-kolo-muted">
      {t("oznaka_neverifikovan")}
    </span>
  );

  return (
    <Stranica sirina="uska">
      {/* „← Pijaca" (`nazad_pijaca` = strelica + `naslov`); strelicu dodaje NaslovStranice. */}
      <NaslovStranice
        nazad={
          izAdminPanela
            ? { onClick: () => (window.history.length > 1 ? router.back() : router.push("/admin")), oznaka: natpisPanela }
            : { href: "/pijaca", oznaka: t("naslov") }
        }
        naslov={oglas.title}
        radnja={<PodeliOglas naslov={oglas.title} />}
      />

      <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
        {/* Slike */}
        {imaSlika ? (
          <div className="space-y-2">
            <div className="w-full bg-kolo-bg flex justify-center">
              {/* Običan <img> (ne next/image): browser uzima prave dimenzije slike,
                  pa okvir ima tačan oblik slike — bez kvadratnih/letterbox traka.
                  Uspravna ide po visini, položena po širini. Na telefonu je slika niža
                  (45vh), da dugme za kontakt ostane na prvom ekranu. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={adresaAktivne}
                alt={oglas.title}
                className="w-auto h-auto max-h-[45vh] sm:max-h-[70vh] max-w-full object-contain"
                onError={() => setPalaAdresa(adresaAktivne)}
              />
            </div>
            {oglas.images.length > 1 && (
              <div className="flex gap-2 px-4 pb-2">
                {oglas.images.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveSlika(i)}
                    className={`relative w-16 h-12 rounded-kontrola overflow-hidden border-2 transition-colors ${
                      redniAktivne === i ? "border-kolo-green-500" : "border-transparent"
                    }`}
                  >
                    <Image
                      src={adresaSlikeOglasa(oglas.id, i, oznakaSlike(oglas.images[i]))}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="w-full aspect-[4/3] bg-kolo-bg flex items-center justify-center text-7xl">
            {kategorijaEmoji(oglas.category)}
          </div>
        )}

        {/* Detalji */}
        <div className="p-6 space-y-4">
          <div className="flex justify-between items-start gap-4">
            <div>
              <span className="text-xs text-kolo-muted font-medium uppercase tracking-wide">
                {t(`kategorija_${kategorijaKljuc(oglas.category)}`)}
              </span>
            </div>
            {/* Potražnja nosi oznaku „Traži se" i, ispod nje, iznos koji naručilac
                predlaže (odluka vlasnika 29.11.2026). Zatečena potražnja je
                „Po dogovoru" (cenaTip DOGOVOR), pa `formatCenaGlavni` daje tu reč. */}
            <div className="shrink-0 text-right">
              {jePotraznja && (
                <span className="mb-2 inline-block bg-kolo-gold-100 text-kolo-gold-700 rounded-kontrola px-3 py-1.5 text-sm font-bold uppercase tracking-wide">
                  {t("trazi_se")}
                </span>
              )}
              <p className="text-2xl font-bold text-kolo-green-700"><SaZnakom>{formatCenaGlavni(oglas, t("cena_po_dogovoru"), mera, locale)}</SaZnakom></p>
              {prikaziJedinicuCene(oglas) && <p className="text-sm text-kolo-green-700">{tc("poen_jedinica", { n: iznosZaJedinicu(oglas, mera) })}</p>}
            </div>
          </div>

          {/* Kupac → kontakt prodavca (razmenu članovi dogovaraju međusobno; Protokol ne posreduje).
              Stoji odmah ispod naslova i iznosa, iznad opisa: na telefonu je dugme bilo
              ispod slike, opisa i reda oglašivača, a odmah iznad njega upozorenje
              „Nije u Kolu", pa se čitalo kao „ne javljaj se" (od 02.11.2026 nijedna poruka). */}
          {dostupan && !oglas.isMine && (
            <div className="space-y-2">
              {smePisati ? (
                poslato ? (
                  <Obavestenje vrsta="uspeh">
                    <p>{t("kontakt_poslato")}</p>
                    <Link href={`/poruke?k=${poslato}`} className={klaseDugmeta({ varijanta: "sekundarno" })}>
                      {t("kontakt_idi_na_poruke")}
                    </Link>
                    {/* Odgovor stiže u Poruke — ko uključi obaveštenja na telefonu, sazna
                        čim stigne. */}
                    <PushObavestenja varijanta="profil" />
                  </Obavestenje>
                ) : pisanje ? (
                  <div className="space-y-3">
                    <Polje
                      oznaka={t("kontakt_poruka_oznaka", { pseudonim: oglas.sellerPseudonim })}
                      pomoc={t("kontakt_poruka_pomoc")}
                    >
                      <textarea
                        ref={poljePorukeRef}
                        value={tekstPoruke}
                        onChange={(e) => setTekstPoruke(e.target.value)}
                        rows={4}
                        maxLength={1000}
                        className={`${KLASE_UNOSA} resize-y`}
                      />
                    </Polje>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handlePosalji}
                        disabled={chatLoading}
                        className={`flex-1 ${klasaKontaktDugmeta}`}
                      >
                        {chatLoading ? "..." : t("kontakt_posalji")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPisanje(false);
                          setKontaktGreska("");
                        }}
                        className={klaseDugmeta({ varijanta: "tiho", velicina: "lg" })}
                      >
                        {tc("odustani")}
                      </button>
                    </div>
                    {kontaktGreska && <Obavestenje vrsta="greska">{kontaktGreska}</Obavestenje>}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPisanje(true)}
                    className={`w-full ${klasaKontaktDugmeta}`}
                  >
                    {jePotraznja ? t("javi_se_narucilac") : t("kontakt_posalji")}
                  </button>
                )
              ) : null}
              {/* Prepis oglašivaču — samo uz ponudu (kod potražnje POEN ide u
                  drugom smeru). Server ga nudi samo kad posmatrač ima šta da
                  prepiše (`smePrepisati`). */}
              {smePrepisati && !jePotraznja && (
                <PrepisPovodomOglasa
                  pseudonim={oglas.sellerPseudonim}
                  naslov={oglas.title}
                  iznos={oglas.cenaTip === "FIKSNA" && oglas.price != null ? oglas.price : null}
                />
              )}
              {smePisati ? null : !jePrijavljen ? (
                /* Gost: potvrdu ne može ni da zatraži dok nema nalog, pa mu se
                   nudi korak koji je na njemu — otvaranje naloga. */
                <Obavestenje vrsta="info">
                  <p>
                    <span className="font-semibold">{t("kontakt_samo_redovni")}</span>{" "}
                    {t("kontakt_gost_opis")}
                  </p>
                  <div className="flex gap-2">
                    <Link
                      href="/registracija"
                      // „Pridruži se" je jedino zlatno dugme (dizajn sistem).
                      className={klaseDugmeta({ varijanta: "zlatno" }) + " flex-1"}
                    >
                      {t("registruj_se")}
                    </Link>
                    <Link
                      href="/login"
                      className={klaseDugmeta({ varijanta: "sekundarno" }) + " flex-1"}
                    >
                      {t("prijavi_se")}
                    </Link>
                  </div>
                </Obavestenje>
              ) : (
                /* Nov član koji je danas već pokrenuo dozvoljen broj novih
                   razgovora (Uslovi čl. 14 st. 2, set 4.8.1). Kaže mu se istina
                   i kada može ponovo; u otvorenim razgovorima piše i dalje. */
                <Obavestenje vrsta="upozorenje">
                  <p>{t("kontakt_nov_limit", { broj: NOVIH_RAZGOVORA_DNEVNO })}</p>
                  <Link href="/poruke" className="font-semibold text-kolo-green-700 hover:underline">
                    {t("kontakt_nov_link")}
                  </Link>
                </Obavestenje>
              )}
            </div>
          )}

          {/* Javna oznaka da oglašivač nije verifikovan (Uslovi 4.1.1). Vide je i
              neprijavljeni posetioci — pregled oglasa je javan, pa i oznaka
              mora biti. Za razmenu odgovaraju sami korisnici (Pravilnik čl. 20 st. 2).
              Na tuđem oglasu je samo oznaka uz ime oglašivača, u donjem redu, bez
              objašnjenja (odluke vlasnika 24.12.2026); ona mora da ostane (Uslovi čl. 18 st. 2). */}
          {!oglas.sellerVerified && oglas.isMine && (
            // Na SOPSTVENOM oglasu kaže kako oznaka nestaje i vodi na „Želim da me neko
            // nazove" (29.11.2026: niko od simuliranih korisnika nije shvatio da je to put).
            <Obavestenje vrsta="info">
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  {oznakaNijeUKolu}
                  <span>{t("oznaka_neverifikovan_moj")}</span>
                </div>
                <Link
                  href={`/kontaktiraj-nas?oglas=${encodeURIComponent(oglas.id)}`}
                  className="inline-flex min-h-10 items-center text-sm font-semibold text-kolo-green-700 hover:underline"
                >
                  {t("oznaka_neverifikovan_moj_dugme")} →
                </Link>
              </div>
            </Obavestenje>
          )}

          {oglas.description && (
            <p className="text-sm text-kolo-muted leading-relaxed whitespace-pre-line">{oglas.description}</p>
          )}

          {oglas.domace && (
            <Obavestenje vrsta="info">
              <div className="flex items-start gap-2">
              <Pecat ton="zeleni" className="shrink-0">{t("oznaka_domace")}</Pecat>
              <span>
                {t("oznaka_domace_opis")}
              </span>
              </div>
            </Obavestenje>
          )}

          {/* Levo ko i odakle, desno (poravnato uz ivicu) oznaka i datum objave; natpis stoji
              samo uz datum, ostali su za čitač ekrana (odluke vlasnika 30. i 31.12.2026).
              Telefon je dugme sa brojem, ispod. */}
          <div className="space-y-3 rounded-kontrola bg-kolo-bg px-4 py-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 break-words">
                  <span className="sr-only">{jePotraznja ? t("narucilac") : t("prodavac")}: </span>
                  <Link
                    href={profilHref({ id: oglas.sellerId, pseudonim: oglas.sellerPseudonim })}
                    className="text-base font-semibold text-kolo-green-700 hover:underline"
                  >
                    <Pseudonim>{oglas.sellerPseudonim}</Pseudonim>
                  </Link>
                </p>
                {!oglas.sellerVerified && !oglas.isMine && oznakaNijeUKolu}
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-kolo-muted">
                {/* Naselje vodi na Pijacu suženu na to mesto (isti `?mesto=` koji čita filter lokacije). */}
                {oglas.location && (
                  <p className="min-w-0">
                    <span className="sr-only">{t("lokacija")}: </span>
                    {mestaOglasa(oglas).map((m, i) => (
                      <span key={m}>
                        {i > 0 && ", "}
                        <Link href={`/pijaca?mesto=${encodeURIComponent(m)}`} className="text-kolo-text hover:underline">
                          {m}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
                <p className="ml-auto whitespace-nowrap text-right">
                  {t("objavljeno")} {new Date(oglas.createdAt).toLocaleDateString(intlTag(locale))}
                </p>
              </div>
              {/* Brojač vidi samo oglašivač — povratna informacija njemu, a ne
                  javna objava koliko je Pijaca (ne)posećena. */}
              {oglas.isMine && <p className="text-right text-sm text-kolo-muted">{t("pregleda")}: {oglas.pregledi}</p>}
            </div>
            {oglas.phone && isVerified && (
              <a
                href={`tel:${oglas.phone}`}
                aria-label={`${t("kontakt_telefon")}: ${oglas.phone}`}
                className={klaseDugmeta({ varijanta: "sekundarno", punaSirina: true })}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 fill-current">
                  <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
                </svg>
                {oglas.phone}
              </a>
            )}
          </div>

          {/* Status badge */}
          {oglas.status === "RAZMENJEN" && (
            <div className="bg-kolo-bg rounded-kontrola px-4 py-3 text-center text-sm font-semibold text-kolo-muted">
              {t("oglas_prodat")}
            </div>
          )}
          {oglas.status === "EXPIRED" && (
            <div className="bg-kolo-bg rounded-kontrola px-4 py-3 text-center text-sm font-semibold text-kolo-muted">
              {t("oglas_deaktiviran")}
            </div>
          )}
          {/* Uklonjen oglas — razlog vidi samo vlasnik (Uslovi čl. 29 st. 2). */}
          {oglas.status === "UKLONJEN" && (
            <Obavestenje vrsta="greska" naslov={t("oglas_uklonjen")}>
              {oglas.isMine && oglas.uklonjenRazlog && (
                <>
                  <div>{t("oglas_uklonjen_razlog", { razlog: oglas.uklonjenRazlog })}</div>
                  <div className="text-xs">{t("oglas_uklonjen_prigovor")}</div>
                </>
              )}
            </Obavestenje>
          )}

          {/* Prodavac — upravljanje */}
          {dostupan && oglas.isMine && (
            <div className="pt-2 border-t border-kolo-border flex gap-2">
              <button
                type="button"
                onClick={() => setEditMode(true)}
                className={klaseDugmeta() + " flex-1"}
              >
                {t("izmeni")}
              </button>
              <Link
                href="/profil/oglasi"
                className={klaseDugmeta({ varijanta: "sekundarno" }) + " flex-1"}
              >
                {t("moji_oglasi")}
              </Link>
              <button
                type="button"
                onClick={handleDeaktiviraj}
                disabled={deaktiviranjeLoading}
                className="flex-1 min-h-10 px-3 rounded-kontrola border border-kolo-danger/30 bg-kolo-surface text-kolo-danger text-sm font-semibold hover:bg-kolo-danger-light transition-colors disabled:opacity-60"
              >
                {deaktiviranjeLoading ? "..." : t("ukloni")}
              </button>
            </div>
          )}

          {/* Prijava spornog oglasa (Uslovi čl. 29 st. 2). Otvorena svim
              prijavljenima — pregled oglasa je javan, pa i neverifikovani vidi
              sporan sadržaj i treba da može da ga prijavi. */}
          {dostupan && !oglas.isMine && jePrijavljen && (
            <PrijaviOglas oglasId={oglas.id} />
          )}
        </div>
      </div>
    </Stranica>
  );
}

// ── Prijava oglasa ─────────────────────────────────────────────────────────────

// Jedan spisak razloga — isti koji proverava server (`jeRazlogPrijave`).
const RAZLOZI = PRIJAVA_RAZLOZI;

function PrijaviOglas({ oglasId }: { oglasId: string }) {
  const t = useTranslations("pijaca");
  const [otvoreno, setOtvoreno] = useState(false);
  const [razlog, setRazlog] = useState<PrijavaRazlogKod>("ZABRANJENO_DOBRO");
  const [opis, setOpis] = useState("");
  const [salje, setSalje] = useState(false);
  const [poslato, setPoslato] = useState(false);
  const [greska, setGreska] = useState("");

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    setSalje(true);
    setGreska("");
    try {
      const res = await fetch(`/api/pijaca/${oglasId}/prijavi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razlog, opis: opis.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGreska(data.error ?? t("prijava_greska"));
        return;
      }
      setPoslato(true);
      setOtvoreno(false);
    } finally {
      setSalje(false);
    }
  }

  if (poslato) {
    return (
      <div className="pt-2 border-t border-kolo-border text-xs text-kolo-muted">
        {t("prijava_poslata")}
      </div>
    );
  }

  if (!otvoreno) {
    return (
      <div className="pt-2 border-t border-kolo-border">
        <button
          type="button"
          onClick={() => setOtvoreno(true)}
          className="inline-flex min-h-10 items-center text-xs text-kolo-muted hover:text-kolo-danger transition-colors"
        >
          {t("prijavi_oglas")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={posalji} className="pt-2 border-t border-kolo-border space-y-2">
      <div className="text-xs font-semibold text-kolo-text">{t("prijavi_oglas")}</div>
      <select
        value={razlog}
        onChange={(e) => setRazlog(e.target.value as (typeof RAZLOZI)[number])}
        aria-label={t("prijavi_oglas")}
        className={KLASE_UNOSA}
      >
        {RAZLOZI.map((r) => (
          <option key={r} value={r}>
            {t(`prijava_razlog_${r.toLowerCase()}`)}
          </option>
        ))}
      </select>
      <textarea
        value={opis}
        onChange={(e) => setOpis(e.target.value)}
        rows={2}
        maxLength={500}
        placeholder={t("prijava_opis_placeholder")}
        aria-label={t("prijava_opis_placeholder")}
        className={KLASE_UNOSA}
      />
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={salje}
          className={klaseDugmeta({ varijanta: "opasno" }) + " flex-1"}
        >
          {salje ? "..." : t("prijava_posalji")}
        </button>
        <button
          type="button"
          onClick={() => setOtvoreno(false)}
          className={klaseDugmeta({ varijanta: "sekundarno" }) + " flex-1"}
        >
          {t("odustani")}
        </button>
      </div>
    </form>
  );
}

// ── Forma za izmenu oglasa ─────────────────────────────────────────────────────

function IzmeniOglas({
  oglas,
  onCancel,
  onSuccess,
}: {
  oglas: OglasProps;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("pijaca");
  const tc = useTranslations("common");
  const jePotraznja = oglas.tip === "POTRAZNJA";
  const primeriKategorije = usePrimeriKategorije();
  const [category, setCategory] = useState(oglas.category);
  const [domacaHrana, setDomacaHrana] = useState(!!oglas.domacaHrana);
  const smeDomacaHrana = smeOznakaDomaceHrane({ tip: oglas.tip, category });
  const [title, setTitle] = useState(oglas.title);
  const [description, setDescription] = useState(oglas.description);
  const [cenaTip, setCenaTip] = useState<CenaTip>((oglas.cenaTip as CenaTip) ?? "FIKSNA");
  const [price, setPrice] = useState(oglas.price != null ? String(oglas.price) : "");
  const [cenaDo, setCenaDo] = useState(oglas.cenaDo != null ? String(oglas.cenaDo) : "");
  const [location, setLocation] = useState(oglas.location ?? "");
  const [dodatnaMesta, setDodatnaMesta] = useState<string[]>(oglas.dodatnaMesta ?? []);
  const [phone, setPhone] = useState(oglas.phone ?? "");
  // indeksi postojećih slika koje treba zadržati
  const [keepIndices, setKeepIndices] = useState<number[]>(
    oglas.images.map((_, i) => i)
  );
  const [noveSlike, setNoveSlike] = useState<IzabranaSlika[]>([]);
  const [loading, setLoading] = useState(false);
  const [obrada, setObrada] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const noveSlikeRef = useRef<IzabranaSlika[]>([]);

  const ukupnoSlika = keepIndices.length + noveSlike.length;

  // Blob adrese sličica se oslobađaju kad obrazac ode sa ekrana.
  useEffect(() => {
    noveSlikeRef.current = noveSlike;
  }, [noveSlike]);
  useEffect(() => {
    return () => {
      for (const s of noveSlikeRef.current) oslobodiPregled(s);
    };
  }, []);

  function ukloniPostojecu(idx: number) {
    setKeepIndices((prev) => prev.filter((i) => i !== idx));
  }

  // Iste pripreme kao pri objavi novog oglasa. Ranije ih ovde NIJE bilo: slika sa
  // telefona išla je u izvornoj veličini, pa je izmena oglasa sa dve fotografije
  // premašivala telo zahteva koje platforma prima i padala bez objašnjenja.
  async function handleNoveSlike(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const slobodno = MAX_SLIKA - keepIndices.length - noveSlike.length;
    if (slobodno <= 0) return;

    setObrada(true);
    setError("");
    try {
      let tekuce = noveSlike;
      let prekoracenje = false;

      const { formatOdbijen, velicinaOdbijena } = await pripremiSlike(
        files.slice(0, slobodno),
        (slika) => {
          const sledece = [...tekuce, slika];
          if (
            keepIndices.length + sledece.length > MAX_SLIKA ||
            ukupnaVelicina(sledece.map((s) => s.file)) > MAX_UKUPNO
          ) {
            oslobodiPregled(slika);
            prekoracenje = true;
            return;
          }
          tekuce = sledece;
          setNoveSlike(sledece);
        },
      );

      if (prekoracenje) setError(t("slike_ukupno_prevelike"));
      else if (formatOdbijen) setError(t("slika_format"));
      else if (velicinaOdbijena) setError(t("slika_prevelika"));
    } finally {
      setObrada(false);
    }
  }

  function ukloniNovu(i: number) {
    oslobodiPregled(noveSlike[i]);
    setNoveSlike((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const titleVal = title.trim();
    if (titleVal.length < 3) { setError(t("naslov_greska")); return; }
    const cena = parsirajCenu(cenaTip, price, cenaDo);
    if (!cena.ok) { setError(cena.error ?? t("cena_greska")); return; }
    if (ukupnoSlika === 0) { setError(t("fali_slika")); return; }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("title", titleVal);
      fd.append("description", description.trim());
      fd.append("cenaTip", cenaTip);
      fd.append("price", price);
      fd.append("cenaDo", cenaDo);
      fd.append("location", location.trim());
      fd.append("dodatnaMestaPoslato", "1");
      for (const m of dodatnaMesta) if (m.trim()) fd.append("dodatnoMesto", m.trim());
      fd.append("phone", phone.trim());
      fd.append("category", category);
      if (smeDomacaHrana) {
        fd.append("domacaHranaPoslato", "1");
        if (domacaHrana) fd.append("domacaHrana", "1");
      }
      fd.append("keepImages", JSON.stringify(keepIndices));
      noveSlike.forEach((s, i) => fd.append(`nova_slika_${i}`, s.file));

      const res = await fetch(`/api/pijaca/${oglas.id}`, { method: "PATCH", body: fd });
      if (!res.ok) {
        const poruka = await porukaIzOdgovora(res);
        setError(
          poruka ??
            (res.status === 413
              ? t("slike_ukupno_prevelike")
              : `${t("greska_generalna")} (${res.status})`)
        );
        return;
      }
      onSuccess();
    } catch {
      setError(t("greska_cuvanje"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Stranica sirina="uska">
      {/* `nazad` nosi strelicu u prevodu („← Nazad"); NaslovStranice je dodaje sam. */}
      <NaslovStranice
        nazad={{ onClick: onCancel, oznaka: t("nazad").replace(/^←\s*/, "") }}
        naslov={t("izmeni_oglas_naslov")}
      />

      <form onSubmit={handleSubmit} noValidate className={`${klaseKartice({ padding: "lg" })} space-y-5`}>
        <Polje oznaka={t("naslov_label")}>
          <input type="text" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)}
            className={KLASE_UNOSA} />
        </Polje>

        <Polje oznaka={t("opis_label")}>
          <textarea rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)}
            className={KLASE_UNOSA + " resize-none"} />
        </Polje>

        {/* Iznos nosi i potražnja (odluka vlasnika 29.11.2026: Fiksan / Raspon / Po
            dogovoru, samo broj POEN-a); tada je to iznos koji naručilac predlaže.
            Zatečena potražnja ostaje „Po dogovoru" dok je naručilac ne izmeni. */}
        <CenaUnos
          cenaTip={cenaTip}
          setCenaTip={setCenaTip}
          price={price}
          setPrice={setPrice}
          cenaDo={cenaDo}
          setCenaDo={setCenaDo}
          t={t}
          oznaka={jePotraznja ? t("iznos_predlazes_label") : undefined}
        />

        {/* Oglašivač sam menja kategoriju (odluka vlasnika 27.12.2026). */}
        <div>
          <Polje oznaka={t("kategorija_label")} pomoc={primeriKategorije(category)}>
            <IzborKategorije
              value={category}
              onChange={(slug) => {
                setCategory(slug);
                if (slug !== KATEGORIJA_HRANE) setDomacaHrana(false);
              }}
            />
          </Polje>
          {smeDomacaHrana && (
            <KucicaDomacaHrana oznaceno={domacaHrana} onOznaci={setDomacaHrana} saDoprinosom={!oglas.domace} />
          )}
        </div>

        <Polje oznaka={<>{t("lokacija_label")} <span className="text-kolo-muted font-normal">{t("lokacija_opciono")}</span></>}>
          <LokacijaSearch vanSrbije oznakaVanSrbije={tc("mesto_van_srbije_oglas")} value={location} onChange={setLocation}
            placeholder={t("lokacija_placeholder")} />
        </Polje>
        {location.trim() && (
          <DodatnaMestaPolje mesta={dodatnaMesta} onChange={setDodatnaMesta} max={MAX_MESTA_OGLASA} />
        )}

        <Polje oznaka={<>{t("kontakt_telefon")} <span className="text-kolo-muted font-normal">{t("lokacija_opciono")}</span></>}>
          <input type="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)}
            placeholder={t("kontakt_placeholder")}
            className={KLASE_UNOSA} />
        </Polje>

        {/* Slike */}
        <div>
          <p className="block text-sm font-semibold text-kolo-muted mb-2">
            {t("slike_label_obavezno")} <span className="text-kolo-muted font-normal">{t("slike_count", { count: ukupnoSlika })}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {/* Postojeće slike */}
            {oglas.images.map((_, idx) => (
              keepIndices.includes(idx) && (
                <div key={`e-${idx}`} className="relative w-20 h-20 rounded-kontrola border border-kolo-border overflow-hidden bg-kolo-bg">
                  <Image
                    src={adresaSlikeOglasa(oglas.id, idx, oznakaSlike(oglas.images[idx]))}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => ukloniPostojecu(idx)}
                    className={DUGME_UKLONI_SLIKU}
                  >
                    <span className={KRUG_UKLONI_SLIKU}>×</span>
                  </button>
                </div>
              )
            ))}
            {/* Nove slike */}
            {noveSlike.map((s, i) => (
              <div key={s.pregled} className="relative w-20 h-20 rounded-kontrola border border-kolo-green-100 overflow-hidden bg-kolo-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.pregled} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => ukloniNovu(i)}
                  className={DUGME_UKLONI_SLIKU}
                >
                  <span className={KRUG_UKLONI_SLIKU}>×</span>
                </button>
              </div>
            ))}
            {/* Dodaj novu */}
            {/* Isti razlog kao na obrascu za nov oglas: birač otvara <label>, ne
                programski klik na skriveni <input> (iOS tada ne vrati izbor). */}
            {ukupnoSlika < MAX_SLIKA && (
              <label
                htmlFor={ID_UNOSA_IZMENA}
                aria-disabled={obrada}
                className={`w-20 h-20 rounded-kontrola border-2 border-dashed border-kolo-border flex items-center justify-center text-kolo-muted hover:border-kolo-muted transition-colors text-xl cursor-pointer ${obrada ? "opacity-50 pointer-events-none" : ""}`}
              >
                {obrada ? (
                  <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" strokeLinecap="round" />
                  </svg>
                ) : (
                  "+"
                )}
              </label>
            )}
          </div>
          <input id={ID_UNOSA_IZMENA} ref={fileRef} type="file" accept="image/*" multiple className="sr-only" onChange={handleNoveSlike} />
          {/* Kad je maksimum dostignut, dugme „+" nestane — bez ove rečenice to
              izgleda kao da dodavanje slika ne radi, a ne kao da je popunjeno. */}
          {ukupnoSlika >= MAX_SLIKA && (
            <p className="mt-1.5 text-xs text-kolo-muted">{t("slike_popunjeno", { max: MAX_SLIKA })}</p>
          )}
          <p className="mt-1.5 text-xs text-kolo-muted">{t("slike_hint")}</p>
        </div>

        {error && <Obavestenje vrsta="greska">{error}</Obavestenje>}

        <div className="flex gap-3">
          <button type="button" onClick={onCancel}
            className={klaseDugmeta({ varijanta: "sekundarno", velicina: "lg" }) + " flex-1"}>
            {t("otkazi_btn")}
          </button>
          <button type="submit" disabled={loading || obrada}
            className={klaseDugmeta({ velicina: "lg" }) + " flex-1"}>
            {loading ? t("cuvam") : t("sacuvaj_izmene")}
          </button>
        </div>
      </form>
    </Stranica>
  );
}
