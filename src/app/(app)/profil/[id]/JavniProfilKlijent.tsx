"use client";

import { useZapamcenoStanje } from "@/hooks/useZapamcenoStanje";
import { adresaSlikeOglasa } from "@/lib/slika-oglasa-pravila";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import PreporukaRed, { PreporukeSpisak, type StanjePreporuka } from "@/components/profil/PreporukaRed";
import SlikaProfila from "@/components/profil/SlikaProfila";
import SlikaOglasa from "@/components/SlikaOglasa";
import IkonaVaucera from "@/components/IkonaVaucera";
import { ikonaVaucera } from "@/lib/vaucer-ikona-pravila";
import PozoviMeni from "@/components/profil/PozoviMeni";
import type { GrubaStarost } from "@/lib/profil-aktivnost-pravila";
import { vezePoziva } from "@/lib/telefon-pravila";
import { intlTag } from "@/lib/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import IndeksSekcija from "@/components/profil/IndeksSekcija";
import OznakaStatusa from "@/components/OznakaStatusa";
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";
import Pseudonim from "@/components/Pseudonim";
import { useTranslations, useLocale } from "next-intl";
import { formatCenaGlavni, iznosZaJedinicu, prikaziJedinicuCene } from "@/lib/cena-oglas";
import { kategorijaEmoji, kategorijaKljuc } from "@/lib/kategorije";
import { profilHref } from "@/lib/profil-link";
import { klaseDugmeta } from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import UcitavanjeProfila from "./loading";

interface Transakcija {
  id: string;
  amount: number;
  type: string;
  description: string | null;
  /** Pseudonim koji opis pominje — u knjizi zapisa postaje veza ka profilu. */
  pominje?: string | null;
  izlaz?: boolean;
  createdAt: string;
  fromWallet: { user: { id: string; pseudonim: string } | null } | null;
  toWallet: { user: { id: string; pseudonim: string } | null } | null;
}

interface Oglas {
  id: string;
  title: string;
  cenaTip: string;
  price: number | null;
  cenaDo: number | null;
  category: string;
  createdAt: string;
  /** Broj fotografija oglasa; sličica ide kroz `/api/pijaca/slika/[id]/0`. */
  slike: number;
  oznakaSlike: string | null;
}

interface VaucerProfila {
  id: string;
  upisId: string | null;
  opis: string;
  vrsta: "DOBRO" | "USLUGA" | null;
  davalac: string;
  poen: number;
  preostalo: number;
}

interface ProfilData {
  id: string;
  pseudonim: string;
  /**
   * Sužen pregled (R-01, mera M-9): profil gleda član čiji je identitet utvrđen
   * na donatorskom putu, ali ga niko nije potvrdio. Vidi pseudonim, oglase i
   * dugme za kontakt; stanje POEN-a i rang, indeks i mrežu potvrda,
   * istoriju i telefon ne vidi. Odluku donosi server — ovo je samo prikaz.
   */
  suzen?: boolean;
  /**
   * Posmatrač gleda sopstveni profil. Samo tada se crta lanac potvrda: evidencija
   * lanca nije dostupna drugim korisnicima (Politika čl. 15 st. 7).
   */
  jaSam?: boolean;
  /**
   * Preporuka člana (dokaz stvarnosti čl. 20) — broj i, kad server dozvoli, spisak sa
   * autorom i tekstom (set 5.3.5).
   */
  preporuke?: StanjePreporuka | null;
  verified: boolean;
  /**
   * Status učesnika (set 4.8.2) — izvodi ga server (`ucitajStatus`).
   * Na ekranu ga imenuje samo `OznakaStatusa`.
   */
  statusUcesnika?: StatusUcesnika | null;
  verifiedAt: string | null;
  status: string;
  avatar: string | null;
  createdAt: string;
  krug: { id: string; name: string } | null;
  lokacija: string | null;
  opis: string | null;
  punoIme: string | null;
  telefon: string | null;
  bilans: number | null;
  /** Razmene i poslednja poseta, samo grubo vreme; `null` u suženom pregledu i kod deteta. */
  aktivnost?: { razmena: number; poslednjaRazmena: GrubaStarost | null; vidjen: GrubaStarost | null } | null;
  transakcije: Transakcija[];
  nextCursor: string | null;
  oglasi: Oglas[];
  /** Ukupan broj aktivnih oglasa (na profilu ih stoji najviše šest). */
  oglasiUkupno: number;
  /** Vaučeri u ponudi firme ili gazdinstva koje korisnik vodi; prazno u suženom pregledu. */
  vauceri: VaucerProfila[];
  adminOznake: {
    dolazne: { pseudonim: string; oznaka: string }[];
    odlazne: { pseudonim: string; oznaka: string }[];
  } | null;
}

// Zona je zaključana da server (UTC) i pregledač ispišu isto vreme.
const ZONA = "Europe/Belgrade";

/** Odbijanje rute, sa brojem: 401, 403 i 404 sklanjaju profil, prolazna greška ne. */
class GreskaProfila extends Error {
  constructor(poruka: string, public status: number) {
    super(poruka);
  }
}

/**
 * `pocetni` stiže sa stranom (`page.tsx`), pa profil stoji odmah; pregledač ga samo osvežava
 * u pozadini. `null` znači da server ovaj put nije uspeo da ga pročita, pa ga traži pregledač.
 *
 * `adresa` je ono što stoji u adresi (`/profil/Marko`): pseudonim, interni id ili napušten
 * pseudonim. Ovde se ništa ne razrešava, samo se prosleđuje.
 */
export default function JavniProfilKlijent({
  adresa,
  pocetni,
  procitanAt,
}: {
  adresa: string;
  pocetni: ProfilData | null;
  /** Kada je server pročitao `pocetni` (ms). */
  procitanAt: number;
}) {
  const locale = useLocale();
  const t = useTranslations("profil");
  const tPijaca = useTranslations("pijaca");
  const tVauceri = useTranslations("vauceri");
  const tc = useTranslations("common");

  const TIP_LABELA: Record<string, string> = {
    TRANSFER: t("trx_transfer"),
    EMISIJA: t("trx_emisija"),
    EMISIJA_VERIFIKACIJA: t("trx_verifikacija"),
    EMISIJA_DONACIJA: t("trx_donacija"),
    EMISIJA_POKROVITELJ: t("trx_pokroviteljstvo"),
    EMISIJA_PROGRAM: t("trx_program"),
    EMISIJA_PED: t("trx_evidencija_doprinosa"),
    EMISIJA_KRUG: t("trx_krug_bonus"),
    EMISIJA_KRUG_OSNIVANJE: t("trx_osnivanje_krugovi"),
    UPIS_ZRNO: t("trx_upis_zrno"),
    OTPIS_ZRNO: t("trx_otpis_zrno"),
    EMISIJA_NADZOR: t("trx_nadzor"),
    EMISIJA_OPERATIVNI: t("trx_operativni"),
    EMISIJA_OSNIVACKI: t("trx_osnivacki"),
    EMISIJA_SADRZAJ: t("trx_sadrzaj"),
    PONISTENJE_PREPISA: t("trx_ponistenje_prepisa"),
    EMISIJA_PRIJATELJSTVO: t("trx_prijateljstvo"),
    OTPIS_PRIJATELJSTVO: t("trx_otpis_prijateljstva"),
    OTPIS_PREVOD_U_MALOLETNI: t("trx_prevod_u_maloletni"),
    OTPIS_NABAVKA: t("trx_nabavka"),
    ISPRAVKA_NABAVKA: t("trx_ispravka_nabavke"),
    USKLADJIVANJE_POTVRDE: t("trx_uskladjivanje_potvrde"),
    PONISTENJE_ZAPISA: t("trx_ponistenje_zapisa"),
    EMISIJA_KRUG_BONUS: t("trx_krug_bonus"),
    ZADRUGA_PRIJEM: t("trx_zadruga"),
    ZADRUGA_IZDAVANJE: t("trx_zadruga"),
    ZADRUGA_DOPRINOS: t("trx_zadruga_doprinos"),
    ZADRUGA_OPREMA: t("trx_zadruga"),
    ZADRUGA_USLUGA: t("trx_zadruga"),
    ZADRUGA_USTUPANJE: t("trx_zadruga"),
    EMISIJA_GAZDINSTVO: t("trx_gazdinstvo"),
    OTPIS_GAZDINSTVO: t("trx_otpis_gazdinstva"),
    EMISIJA_POKROVITELJ_DOBRA: t("trx_pokroviteljstvo_dobra"),
    EMISIJA_PARTNERSTVO: t("trx_partnerstvo"),
    PONISTENJE_VAUCER: t("trx_vaucer"),
    ISPRAVKA_VAUCER: t("trx_ispravka_vaucera"),
    OTPIS_POKROVITELJ_DOBRA: t("trx_otpis_pokroviteljstva_dobra"),
    OTPIS_VISESTRUKI_NALOG: t("trx_otpis_visestrukog_naloga"),
    PONISTENJE_ANONIMNA_DONACIJA: t("trx_anonimna_donacija"),
    PRENOS_NEGATIVNOG_ZAPISA: t("trx_prenos_negativnog_zapisa"),
    EMISIJA_PROGRAM_HRANE: t("trx_program_hrane"),
    EMISIJA_LANAC: t("trx_lanac"),
    PONISTENJE_VAUCER_LANAC: t("trx_vaucer_programa"),
    ISPRAVKA_VAUCER_LANAC: t("trx_ispravka_vaucera_programa"),
    OTPIS_NEPREUZETO_PROGRAM: t("trx_otpis_nepreuzeto"),
  };

  const [ucitavamJos, setUcitavamJos] = useState(false);
  // Redovi dopisani dugmetom „Prikaži više", uz profil na koji se odnose; povratak ih zatiče.
  const [dopisano, setDopisano] = useZapamcenoStanje<{ za: string; redovi: Transakcija[]; cursor: string | null } | null>(
    `profil-knjiga:${adresa}`,
    null,
  );
  // Preporuke: broj i dugme stoje u boksu, spisak ispod — oba dela čitaju isto stanje.
  const [preporuke, setPreporuke] = useState<StanjePreporuka | null>(pocetni?.preporuke ?? null);
  const [opisCeo, setOpisCeo] = useZapamcenoStanje(`profil-opis:${adresa}`, false);
  // „Prikaži više" samo kad je opis zaista odsečen (zavisi od širine ekrana, ne od dužine).
  const opisRef = useRef<HTMLParagraphElement>(null);
  const [opisOdsecen, setOpisOdsecen] = useState(false);
  const [knjigaOtvorena, setKnjigaOtvorena] = useState(false);

  const {
    data: profil = null,
    isLoading: ucitavam,
    error: upit_greska,
  } = useQuery({
    queryKey: ["profil", adresa],
    queryFn: async (): Promise<ProfilData> => {
      const r = await fetch(`/api/profil/${encodeURIComponent(adresa)}`);
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        // Bez tvrdog redirecta (router.push) — to je ranije bacalo korisnika
        // na drugu stranicu i prikazivalo treperenje njenog stanja.
        // Umesto toga prikaži jasnu poruku na samoj profil stranici.
        throw new GreskaProfila(
          r.status === 403 ? t("pristup_samo_verifikovani")
            : r.status === 404 ? t("profil_nije_pronadjen")
            : (body.error ?? t("greska_ucitavanja")),
          r.status,
        );
      }
      return body;
    },
    retry: false,
    initialData: pocetni ?? undefined,
    initialDataUpdatedAt: procitanAt,
  });

  // Profil otvoren ponovo u istoj poseti: u kešu pregledača je stariji od onog koji je upravo
  // stigao sa stranom, a `initialData` važi samo za prazan keš.
  const upiti = useQueryClient();
  useEffect(() => {
    const kljuc = ["profil", adresa];
    if (pocetni && (upiti.getQueryState(kljuc)?.dataUpdatedAt ?? 0) < procitanAt)
      upiti.setQueryData(kljuc, pocetni, { updatedAt: procitanAt });
  }, [upiti, adresa, pocetni, procitanAt]);

  // Prolazna greška pri osvežavanju ne sklanja profil koji već stoji na ekranu; ko više ne
  // sme da ga vidi, ili ga više nema, ne vidi ga.
  const nemaPristup = upit_greska instanceof GreskaProfila && [401, 403, 404].includes(upit_greska.status);
  const greska = upit_greska && (!profil || nemaPristup) ? (upit_greska as Error).message : "";

  // Adresu svedi na aktuelni pseudonim kad je otvorena preko internog id-a ili preko
  // ranijeg pseudonima. `replaceState` (a ne router) — samo prepisuje ono što piše u
  // traci, bez novog učitavanja i bez unosa u istoriju pregledača.
  useEffect(() => {
    if (!profil?.pseudonim) return;
    const kanonska = `/profil/${encodeURIComponent(profil.pseudonim)}`;
    if (window.location.pathname !== kanonska) {
      window.history.replaceState(null, "", kanonska);
    }
  }, [profil?.pseudonim]);

  // Prva strana stiže uz profil, a dopisani redovi idu iza nje.
  const dodatak = dopisano?.za === adresa ? dopisano : null;
  const sveTrx = useMemo(() => {
    const prva = profil?.transakcije ?? [];
    const vec = new Set(prva.map((x) => x.id));
    return [...prva, ...(dodatak?.redovi ?? []).filter((x) => !vec.has(x.id))];
  }, [profil, dodatak]);
  const cursor = dodatak ? dodatak.cursor : (profil?.nextCursor ?? null);

  useEffect(() => {
    if (profil) {
      setPreporuke(profil.preporuke ?? null);
    }
  }, [profil]);

  useEffect(() => {
    const el = opisRef.current;
    if (!el) return;
    const proveri = () => setOpisOdsecen(el.scrollHeight > el.clientHeight + 1);
    proveri();
    window.addEventListener("resize", proveri);
    return () => window.removeEventListener("resize", proveri);
  }, [profil?.opis]);

  const ucitajJos = useCallback(async () => {
    if (!cursor || ucitavamJos) return;
    setUcitavamJos(true);
    const res = await fetch(`/api/profil/${encodeURIComponent(adresa)}?cursor=${cursor}`);
    const data = await res.json();
    setDopisano((pre) => ({
      za: adresa,
      redovi: [...(pre?.za === adresa ? pre.redovi : []), ...data.transakcije],
      cursor: data.nextCursor,
    }));
    setUcitavamJos(false);
  }, [adresa, cursor, ucitavamJos, setDopisano]);

  if (ucitavam) return <UcitavanjeProfila />;

  if (greska || !profil) {
    return (
      <Stranica>
        <Kartica>
          <PraznoStanje naslov={greska || t("profil_nije_pronadjen")} />
        </Kartica>
      </Stranica>
    );
  }

  // Redizajn tuđeg profila (odluka vlasnika 09.12.2026, pregled stručnjaka): pseudonim gore;
  // slika levo, svi podaci u boksu desno; ispod u dve kolone oglasi (sličice + Pijaca sa
  // filterom) i knjiga zapisa koja se otvara klikom; oznake verifikatora na dnu. Na
  // telefonu slika stoji pored statusa i opisa, a podaci idu ispod punom širinom.
  // Stanje POEN-a je red u boksu. Kandidat Kola stanje ne vidi (Uslovi čl. 16 st. 3), pa
  // mu se red ne prikazuje — nula bi bila netačan podatak o tuđem stanju.
  const imaOglase = profil.oglasi.length > 0;
  const imaKnjigu = !profil.suzen;
  const imaPreporuke = preporuke !== null;
  const telefonHref = profil.telefon
    ? (vezePoziva(profil.telefon)?.telefon ?? `tel:${profil.telefon.replace(/[^\d+]/g, "")}`)
    : null;
  // Grubo vreme na jeziku čitaoca („danas", „pre 3 dana", „pre 2 nedelje"…).
  const grubo = (g: GrubaStarost) =>
    g.jedinica === "danas" ? t("vreme_danas")
      : g.jedinica === "juce" ? t("vreme_juce")
      : g.jedinica === "dana" ? t("vreme_dana", { n: g.n })
      : g.jedinica === "nedelja" ? t("vreme_nedelja", { n: g.n })
      : g.jedinica === "meseci" ? t("vreme_meseci", { n: g.n })
      : t("vreme_godina");

  // Činjenice (korisnik od, razmene, poslednja poseta) i desni blok (POEN, telefon) se crtaju
  // na dva mesta, zavisno od toga da li profil ima opis — vidi boks ispod.
  const imaDesno = profil.bilans !== null || !!telefonHref;
  const cinjenice = (
    <>
    <div>
    <dt className="text-xs text-kolo-muted">{t("clan_od")}</dt>
    <dd className="text-sm font-medium text-kolo-text">
      {new Date(profil.createdAt).toLocaleDateString(intlTag(locale), { year: "numeric", month: "long", timeZone: ZONA })}
    </dd>
    </div>
    {profil.aktivnost && (
    <div>
      <dt className="text-xs text-kolo-muted">{t("razmene_oznaka")}</dt>
      <dd className="text-sm font-medium text-kolo-text">
        {profil.aktivnost.razmena > 0 ? (
          <>
            {profil.aktivnost.razmena}
            {profil.aktivnost.poslednjaRazmena && (
              <span className="font-normal text-kolo-muted"> · {grubo(profil.aktivnost.poslednjaRazmena)}</span>
            )}
          </>
        ) : (
          t("razmena_nema")
        )}
      </dd>
    </div>
    )}
    {profil.aktivnost?.vidjen && (
    <div>
      <dt className="text-xs text-kolo-muted">{t("poslednja_poseta_oznaka")}</dt>
      <dd className="text-sm font-medium text-kolo-text">{grubo(profil.aktivnost.vidjen)}</dd>
    </div>
    )}
    </>
  );
  const desnoBlok = imaDesno ? (
    <div className="flex flex-col gap-2 min-w-0">
      {profil.bilans !== null && (
        <div className="flex flex-col items-start gap-1 rounded-kartica border border-kolo-green-200 bg-kolo-green-50 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-kolo-green-700">{tc("poen")}</span>
          <span className="text-3xl sm:text-4xl font-bold leading-none tabular-nums text-kolo-green-900">
            {profil.bilans.toLocaleString(intlTag(locale))}
          </span>
        </div>
      )}
      {profil.telefon && telefonHref && <PozoviMeni telefon={profil.telefon} />}
    </div>
  ) : null;

  return (
    <Stranica sirina="siroka">
      {/* Ime i prezime i mesto (ako ih je vlasnik profila otvorio) u opisu. */}
      <NaslovStranice naslov={<Pseudonim>{profil.pseudonim}</Pseudonim>} />

      {/* Sužen pregled — ekran mora da objasni zašto, inače izgleda kao kvar. */}
      {profil.suzen && (
        <Obavestenje vrsta="info">{t("suzen_opis")}</Obavestenje>
      )}

      {/* Boks: slika levo, podaci desno. Na telefonu (ispod `sm`) slika je manja i stoji
          pored statusa i opisa, a podaci i dugmad idu ispod, punom širinom. */}
      <Kartica>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[9rem_minmax(0,1fr)] md:grid-cols-[11rem_minmax(0,1fr)] gap-x-4 sm:gap-x-6 gap-y-4">
          <div className="flex flex-col items-center gap-1.5 sm:row-span-2 self-start">
            <SlikaProfila src={profil.avatar} pseudonim={profil.pseudonim} className="size-24 sm:size-36 md:size-44" />
            {profil.statusUcesnika && <OznakaStatusa status={profil.statusUcesnika} />}
            {profil.status === "SUSPENDED" && (
              <span className="text-xs font-semibold px-2.5 py-1 bg-kolo-danger-light text-kolo-danger rounded-full text-center leading-tight">
                {t("status_suspendovan")}
              </span>
            )}
          </div>

          <div className="min-w-0 flex flex-col gap-2 self-center sm:self-start">
            {(profil.punoIme || profil.lokacija) && (
              <div>
                {profil.punoIme && <p className="text-base font-semibold text-kolo-text">{profil.punoIme}</p>}
                {profil.lokacija && <p className="text-sm text-kolo-muted">{profil.lokacija}</p>}
              </div>
            )}
            {profil.opis && (
              <div className="text-sm text-kolo-text">
                <p ref={opisRef} className={`whitespace-pre-line break-words ${opisCeo ? "" : "line-clamp-5"}`}>{profil.opis}</p>
                {(opisOdsecen || opisCeo) && (
                  <button
                    type="button"
                    onClick={() => setOpisCeo((v) => !v)}
                    className="mt-0.5 min-h-8 text-sm font-semibold text-kolo-green-700 hover:underline"
                  >
                    {opisCeo ? t("opis_manje") : t("opis_vise")}
                  </button>
                )}
              </div>
            )}

            {/* Bez opisa, na sopstvenom profilu: podsetnik da opis olakšava drugima da se jave. */}
            {!profil.opis && profil.jaSam && (
              <p className="text-sm text-kolo-muted">
                {t("opis_podsetnik")}{" "}
                <Link href="/profil#polje2-profil-2" className="font-semibold text-kolo-green-700 hover:underline">
                  {t("opis_podsetnik_dugme")}
                </Link>
              </p>
            )}
            {/* Bez opisa (redizajn 10.12.2026): prostor pored slike ne ostaje prazan — tu staje
                POEN sa telefonom, a kad ni njih nema (kandidat Kola), činjenice. */}
            {!profil.opis && desnoBlok}
            {!profil.opis && !imaDesno && <dl className="space-y-2.5">{cinjenice}</dl>}

          </div>

          <div className="col-span-2 sm:col-span-1 sm:col-start-2 min-w-0 space-y-3">
            {/* Podaci (odluka vlasnika 10.12.2026): levo činjenice jedna ispod druge (korisnik od,
                razmene, poslednja poseta), desno POEN i ispod njega dugme sa brojem telefona.
                POEN je svetlozelena pločica sa krupnim brojem — ne puna zelena, da ne liči na
                dugme „Pošalji poruku". Kandidat Kola ne vidi ni stanje ni aktivnost ni telefon,
                pa mu ostaje samo leva kolona. Razmene i poseta su samo grubo vreme (DPIA 5.26). */}
            {profil.opis ? (
              <div className={`grid gap-x-4 gap-y-3 items-start ${imaDesno ? "grid-cols-2" : "grid-cols-1"}`}>
                <dl className="space-y-2.5 min-w-0">{cinjenice}</dl>
                {desnoBlok}
              </div>
            ) : imaDesno ? (
              // Bez opisa POEN stoji pored slike, a činjenice idu u jedan red ispod.
              <dl className="grid grid-cols-3 gap-x-3 gap-y-2">{cinjenice}</dl>
            ) : null}

            {/* POEN ekran čita `plati` (i `primalac`), ne `prima`; pseudonim ide
                kodiran, jer sme da nosi tačku, razmak i slova sa kvačicom. */}
            <KontaktRadnje
              userId={profil.id}
              prepisHref={`/novcanik?plati=${encodeURIComponent(profil.pseudonim)}`}
              imaOglase={imaOglase}
            />
          </div>
        </div>
      </Kartica>

      {/* Lanac potvrda (mini stablo) samo na sopstvenom profilu: evidencija lanca potvrda
          nije dostupna drugim korisnicima (Politika čl. 15 st. 7; Pravilnik čl. 30 st. 5,
          čl. 56 st. 3). */}
      {profil.jaSam && !profil.suzen && (
        <IndeksSekcija korisnikId={profil.id} prikaziIndeks={false} />
      )}

      {/* Oglasi punom širinom (na računaru jedan red), ispod u dve kolone (od `lg`):
          levo preporuke, desno knjiga zapisa. Kad postoji samo jedna, ide punom širinom. */}
      {imaOglase && (
            <Kartica id="oglasi" padding="nema" className="scroll-mt-20">
              <div className="px-5 py-3 border-b border-kolo-border">
                <NaslovSekcije radnja={<span className="text-sm text-kolo-muted">{profil.oglasiUkupno}</span>}>
                  {t("aktivni_oglasi")}
                </NaslovSekcije>
              </div>
              {/* Sličice: tri na telefonu, šest od `sm`, u jednom redu od `lg`. Cela slika (`ispuna`). */}
              <ul className="grid grid-cols-3 lg:grid-cols-6 gap-2 p-3">
                {profil.oglasi.map((oglas, i) => (
                  <li key={oglas.id} className={i >= 3 ? "hidden sm:block" : ""}>
                    <Link href={`/pijaca/${oglas.id}`} className="block rounded-kontrola hover:bg-kolo-bg">
                      <div className="relative aspect-square overflow-hidden rounded-kontrola bg-kolo-bg flex items-center justify-center">
                        {oglas.slike > 0 ? (
                          <SlikaOglasa
                            src={adresaSlikeOglasa(oglas.id, 0, oglas.oznakaSlike)}
                            alt={oglas.title}
                            fill
                            sizes="(max-width: 640px) 33vw, 180px"
                            ispuna
                            rezerva={<span className="text-3xl" aria-hidden="true">{kategorijaEmoji(oglas.category)}</span>}
                          />
                        ) : (
                          <span className="text-3xl" aria-hidden="true">{kategorijaEmoji(oglas.category)}</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-kolo-text line-clamp-2 break-words">{oglas.title}</p>
                      <p className="text-xs font-semibold text-kolo-green-700">
                        {formatCenaGlavni(oglas, t("cena_po_dogovoru"))}{prikaziJedinicuCene(oglas) ? ` ${tc("poen_jedinica", { n: iznosZaJedinicu(oglas) })}` : ""}
                      </p>
                      <span className="sr-only">{tPijaca(`kategorija_${kategorijaKljuc(oglas.category)}`)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {/* Svi oglasi ovog korisnika otvaraju se na Pijaci, sa filterom po oglašivaču. */}
              <div className="px-3 pb-3">
                <Link
                  href={`/pijaca?oglasivac=${encodeURIComponent(profil.pseudonim)}`}
                  className={klaseDugmeta({ varijanta: "sekundarno", punaSirina: true })}
                >
                  {t("oglasi_svi", { n: profil.oglasiUkupno })}
                </Link>
              </div>
            </Kartica>
          )}


      {/* Vaučeri firme ili gazdinstva koje korisnik vodi (zahtev vlasnika 26.12.2026). Veza vodi
          na Pijacu, na ponudu tog davaoca; vlasnika profila na njegov upis, jer svoje vaučere
          na Pijaci ne vidi (donacije čl. 36). 🔴 Uz POEN se dinarska vrednost ne prikazuje. */}
      {profil.vauceri.length > 0 && (
        <Kartica id="vauceri" padding="nema" className="scroll-mt-20">
          <div className="px-5 py-3 border-b border-kolo-border">
            <NaslovSekcije>{tPijaca("tab_vauceri")}</NaslovSekcije>
          </div>
          <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2 p-3">
            {profil.vauceri.map((v) => (
              <li key={v.id}>
                <Link
                  href={
                    profil.jaSam
                      ? (v.upisId ? `/postani-pokrovitelj/${v.upisId}` : "/postani-pokrovitelj")
                      : `/pijaca?tip=VAUCERI${v.upisId ? `&upis=${v.upisId}` : ""}`
                  }
                  className="flex items-center gap-3 rounded-kontrola p-2 hover:bg-kolo-bg"
                >
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-kontrola bg-kolo-gold-100 text-kolo-green-700">
                    <IkonaVaucera ikona={ikonaVaucera(v.opis, v.vrsta)} velicina={32} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-kolo-text line-clamp-2 break-words">{v.opis}</span>
                    <span className="block truncate text-xs text-kolo-muted">{v.davalac}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold text-kolo-green-700">{tVauceri("poen_po_vauceru_n", { n: v.poen })}</span>
                    <span className="block text-xs text-kolo-muted">{tVauceri("preostalo", { broj: v.preostalo })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Kartica>
      )}

      {(imaPreporuke || imaKnjigu) && (
        <div className={`grid grid-cols-1 ${imaPreporuke && imaKnjigu ? "lg:grid-cols-2" : ""} gap-4 items-start`}>
          {/* Preporuke (dokaz stvarnosti čl. 20): zaglavlje sa brojem i „Preporuči", prve dve
              otvorene (pregled stručnjaka 10.12.2026). Kandidat Kola vidi samo broj. */}
          {preporuke && (
            <Kartica>
              <PreporukaRed adresa={adresa} stanje={preporuke} onPromena={setPreporuke} />
              <PreporukeSpisak stanje={preporuke} className="mt-3" />
            </Kartica>
          )}

          {imaKnjigu && (
                <Kartica padding="nema">
                  <details onToggle={(e) => setKnjigaOtvorena(e.currentTarget.open)}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                      <h2 className="text-base font-semibold text-kolo-text">{t("transakcije_naslov")}</h2>
                      <span className="text-sm font-semibold text-kolo-green-700">
                        {knjigaOtvorena ? t("knjiga_zatvori") : t("knjiga_otvori")}{" "}
                        <span aria-hidden="true">{knjigaOtvorena ? "▴" : "▾"}</span>
                      </span>
                    </summary>
                    <div className="border-t border-kolo-border max-h-[460px] overflow-y-auto">
                      {sveTrx.length === 0 ? (
                        <p className="px-5 py-6 text-center text-sm text-kolo-muted">{t("nema_transakcija")}</p>
                      ) : (
                        <ul className="divide-y divide-kolo-border">
                          {sveTrx.map((trx) => {
                            const jeIzlaz = trx.izlaz ?? trx.fromWallet?.user?.id === profil.id;
                            // Prepis i njegovo poništenje su jedini zapisi između dva člana: red
                            // imenuje smer i drugu stranu. Ostali zapisi su zapisi Protokola i
                            // nose svoj opis („Potvrda člana X", „Prvi oglas"…), bez oznake tipa.
                            const medjuClanovima = trx.type === "TRANSFER" || trx.type === "PONISTENJE_PREPISA";
                            const prepisKljuc =
                              trx.type === "PONISTENJE_PREPISA"
                                ? (jeIzlaz ? "ponisten_prepis_ka" : "ponisten_prepis_od")
                                : (jeIzlaz ? "prepis_ka" : "prepis_od");
                            const drugaStrana = jeIzlaz ? trx.toWallet?.user : trx.fromWallet?.user;
                            return (
                              <li key={trx.id} className="px-5 py-3 flex items-center justify-between gap-4">
                                <div className="min-w-0">
                                  <p className="text-sm text-kolo-text truncate">
                                    {medjuClanovima ? (
                                      <>
                                        {t(prepisKljuc)}{" "}
                                        {drugaStrana ? (
                                          <Link href={profilHref(drugaStrana)} className="text-kolo-green-700 hover:underline">
                                            <Pseudonim>{drugaStrana.pseudonim}</Pseudonim>
                                          </Link>
                                        ) : "—"}
                                      </>
                                    ) : (
                                      <OpisSaVezom
                                        tekst={trx.description || (TIP_LABELA[trx.type] ?? t("protokol"))}
                                        pseudonim={trx.pominje ?? null}
                                      />
                                    )}
                                  </p>
                                  <p className="text-xs text-kolo-muted mt-0.5">
                                    {new Date(trx.createdAt).toLocaleString(intlTag(locale), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: ZONA })}
                                  </p>
                                  {/* Napomena uz prepis, sitno ispod — kao na ekranu POEN. */}
                                  {medjuClanovima && trx.description && (
                                    <p className="mt-1 text-xs text-kolo-muted/70 truncate" title={trx.description}>{trx.description}</p>
                                  )}
                                </div>
                                <span className={`text-sm font-semibold shrink-0 ${jeIzlaz ? "text-kolo-danger" : "text-kolo-green-700"}`}>
                                  {jeIzlaz ? "−" : "+"}{trx.amount.toLocaleString(intlTag(locale))}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {cursor && (
                        <div className="px-5 py-3 border-t border-kolo-border">
                          <button
                            onClick={ucitajJos}
                            disabled={ucitavamJos}
                            className={klaseDugmeta({ varijanta: "tiho", punaSirina: true })}
                          >
                            {ucitavamJos ? t("ucitavam") : t("prikazi_vise")}
                          </button>
                        </div>
                      )}
                    </div>
                  </details>
                </Kartica>
              )}

        </div>
      )}

      {/* Oznake verifikatora — vidi samo UO Fondacije (admin). Nije javno. Na dnu stranice. */}
      {profil.adminOznake &&
        (profil.adminOznake.dolazne.length > 0 || profil.adminOznake.odlazne.length > 0) && (
          <Kartica padding="nema">
            <div className="px-6 py-4 border-b border-kolo-border">
              <NaslovSekcije
                radnja={
                  <span className="text-xs px-2 py-0.5 rounded-full bg-kolo-gold-100 text-kolo-gold-700">
                    samo UO Fondacije
                  </span>
                }
              >
                Oznake verifikatora
              </NaslovSekcije>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-kolo-border">
              <div className="p-5">
                <p className="text-sm font-semibold text-kolo-muted mb-2">
                  Kako su ga označili verifikatori
                </p>
                {profil.adminOznake.dolazne.length === 0 ? (
                  <p className="text-sm text-kolo-muted">—</p>
                ) : (
                  <ul className="space-y-1.5">
                    {profil.adminOznake.dolazne.map((o, i) => (
                      <li key={i} className="text-sm text-kolo-text">
                        <span className="font-medium">„{o.oznaka}"</span>{" "}
                        <span className="text-kolo-muted text-xs">
                          — <Link href={profilHref(o)} className="text-kolo-green-700 hover:underline">@<Pseudonim>{o.pseudonim}</Pseudonim></Link>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="p-5">
                <p className="text-sm font-semibold text-kolo-muted mb-2">
                  Kako je on označio one koje je verifikovao
                </p>
                {profil.adminOznake.odlazne.length === 0 ? (
                  <p className="text-sm text-kolo-muted">—</p>
                ) : (
                  <ul className="space-y-1.5">
                    {profil.adminOznake.odlazne.map((o, i) => (
                      <li key={i} className="text-sm text-kolo-text">
                        <span className="text-kolo-muted text-xs">
                          <Link href={profilHref(o)} className="text-kolo-green-700 hover:underline">@<Pseudonim>{o.pseudonim}</Pseudonim></Link> —
                        </span>{" "}
                        <span className="font-medium">„{o.oznaka}"</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Kartica>
        )}
    </Stranica>
  );
}

/**
 * Opis zapisa u knjizi zapisa u kome je pseudonim koji opis pominje veza ka profilu
 * („Potvrda člana [Marko]"). Kad pseudonima nema ili ga tekst ne sadrži, ostaje običan tekst.
 */
function OpisSaVezom({ tekst, pseudonim }: { tekst: string; pseudonim: string | null }) {
  const i = pseudonim ? tekst.indexOf(pseudonim) : -1;
  if (!pseudonim || i < 0) return <>{tekst}</>;
  return (
    <>
      {tekst.slice(0, i)}
      <Link href={profilHref({ pseudonim })} className="text-kolo-green-700 hover:underline">
        <Pseudonim>{pseudonim}</Pseudonim>
      </Link>
      {tekst.slice(i + pseudonim.length)}
    </>
  );
}

/**
 * „Prepiši POEN" i kontakt sa profila.
 *
 * Korisnik (punoletan, niko ga nije uveo u Kolo) prvi piše samo oglašivaču, sa
 * stranice njegovog oglasa (Uslovi čl. 14 st. 2; `smeNovRazgovor`). Ruta bi mu bez
 * oglasa vratila 403, pa mu se umesto dugmeta koje ne može da uspe nudi put do
 * oglasa ovog čoveka: odeljak oglasa na profilu, a kad ih nema, Pijaca. Pravilo ne
 * živi ovde — odlučuje `POST /api/poruke`; ekran samo ne nudi radnju koja pada.
 * Svima ostalima dugme ostaje, a odbijanje rute se ispisuje, ne guta.
 */
function KontaktRadnje({ userId, prepisHref, imaOglase }: { userId: string; prepisHref: string; imaOglase: boolean }) {
  const t = useTranslations("profil");
  const router = useRouter();
  const { data: sesija } = useSession();
  const [loading, setLoading] = useState(false);
  const [greska, setGreska] = useState("");
  const samoSaOglasa = Boolean(sesija?.user && !sesija.user.verified);

  async function otvoriPoruku() {
    setLoading(true);
    setGreska("");
    try {
      const res = await fetch("/api/poruke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.konverzacijaId) {
        router.push(`/poruke?k=${data.konverzacijaId}`);
        return;
      }
      setGreska(typeof data.error === "string" && data.error ? data.error : t("poruka_greska"));
    } catch {
      setGreska(t("poruka_greska"));
    } finally {
      setLoading(false);
    }
  }

  // Pre razmene se razgovara, pa je „Pošalji poruku" glavno dugme, a „Prepiši POEN"
  // sporedno (redizajn 09.12.2026).
  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap gap-2">
        {samoSaOglasa ? (
          <Link href={imaOglase ? "#oglasi" : "/pijaca"} className={klaseDugmeta() + " grow basis-36 min-h-12 sm:grow-0 sm:min-w-44"}>
            {imaOglase ? t("poruka_vidi_oglase") : t("poruka_otvori_pijacu")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={otvoriPoruku}
            disabled={loading}
            className={klaseDugmeta() + " grow basis-36 min-h-12 sm:grow-0 sm:min-w-44"}
          >
            {loading ? "..." : t("posalji_poruku")}
          </button>
        )}
        <Link href={prepisHref} className={klaseDugmeta({ varijanta: "sekundarno" }) + " grow basis-36 min-h-12 sm:grow-0 sm:min-w-44"}>
          {t("upisi_poen")}
        </Link>
      </div>
      {samoSaOglasa && <p className="text-xs text-kolo-muted">{t("poruka_samo_sa_oglasa")}</p>}
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
    </div>
  );
}
