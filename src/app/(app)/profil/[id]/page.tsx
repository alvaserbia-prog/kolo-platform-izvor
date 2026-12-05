"use client";

import { useEffect, useState, useCallback, type CSSProperties } from "react";
import PreporukaRed from "@/components/profil/PreporukaRed";
import { intlTag } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import IndeksSekcija from "@/components/profil/IndeksSekcija";
import OznakaStatusa from "@/components/OznakaStatusa";
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";
import type { NaStaSeCeka } from "@/lib/deca-pravila";
import Pseudonim from "@/components/Pseudonim";
import { useTranslations, useLocale } from "next-intl";
import { formatCenaGlavni, iznosZaJedinicu, prikaziJedinicuCene } from "@/lib/cena-oglas";
import { kategorijaKljuc } from "@/lib/kategorije";
import { profilHref } from "@/lib/profil-link";
import PrijavaRoditeljstva from "@/components/deca/PrijavaRoditeljstva";
import { klaseDugmeta } from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";

interface Transakcija {
  id: string;
  amount: number;
  type: string;
  description: string | null;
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
}

/**
 * Zatvoren prikaz maloletnog naloga (Pravilnik o učešću dece — član o pristupu
 * profilu maloletnog korisnika). Kad server vrati ovo umesto profila, stranica
 * NE renderuje ništa od profila — vidi `ZatvorenProfil`.
 */
interface ZatvorenProfil {
  pseudonim: string;
  roditelji: { id: string; pseudonim: string }[];
  razlog: "PUNOLETAN" | "NIJE_PRIJATELJ";
}

interface ProfilData {
  id: string;
  pseudonim: string;
  /** Škola maloletnog korisnika (deca čl. 26). Punoletan nalog je nema. */
  skola: { sifra: string; naziv: string; mesto: string } | null;
  /** Veza roditelj–dete je javna u oba smera (odluka vlasnika, 18.08.2026). */
  roditelji: { id: string; pseudonim: string }[];
  deca: { id: string; pseudonim: string; avatar: string | null }[];
  zatvoren?: ZatvorenProfil;
  /**
   * Sužen pregled (R-01, mera M-9): profil gleda član čiji je identitet utvrđen
   * na donatorskom putu, ali ga niko nije potvrdio. Vidi pseudonim, oglase i
   * dugme za kontakt; stanje POEN-a i rang, indeks i mrežu potvrda,
   * istoriju i telefon ne vidi. Odluku donosi server — ovo je samo prikaz.
   */
  suzen?: boolean;
  /** Maloletni korisnik (Modul Deca) — bez indeksa i bez lanca potvrda. */
  maloletan?: boolean;
  /** Posmatrač je roditelj ovog deteta — vidi dugme ka podešavanjima deteta. */
  jaSamRoditelj?: boolean;
  /**
   * Posmatrač gleda sopstveni profil. Samo tada se crta lanac potvrda: evidencija
   * lanca nije dostupna drugim korisnicima (Politika čl. 15 st. 7).
   */
  jaSam?: boolean;
  /** Preporuka člana (dokaz stvarnosti čl. 20) — samo broj; `null` kod maloletnog. */
  preporuke?: { broj: number; moja: boolean; smem: boolean } | null;
  verified: boolean;
  /**
   * Status učesnika (set 4.8.2) — izvodi ga server (`ucitajStatus`), dete prvo.
   * Na ekranu ga imenuje samo `OznakaStatusa`.
   */
  statusUcesnika?: StatusUcesnika | null;
  /** Dete: na šta nalog čeka (deca čl. 5 st. 4). `null` kod deteta Kola. */
  naStaSeCeka?: NaStaSeCeka | null;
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
  rangDonacija: number | null;
  transakcije: Transakcija[];
  nextCursor: string | null;
  oglasi: Oglas[];
  adminOznake: {
    dolazne: { pseudonim: string; oznaka: string }[];
    odlazne: { pseudonim: string; oznaka: string }[];
  } | null;
}

export default function JavniProfilPage() {
  const locale = useLocale();
  const t = useTranslations("profil");
  const tPijaca = useTranslations("pijaca");
  const tc = useTranslations("common");
  const params = useParams();
  // U adresi stoji pseudonim (`/profil/Marko`); API prima i njega i interni id i
  // napušteni pseudonim, pa se ovde ništa ne razrešava — samo prosleđuje.
  const adresa = params.id as string;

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
  const [cursor, setCursor] = useState<string | null>(null);
  const [sveTrx, setSveTrx] = useState<Transakcija[]>([]);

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
        throw new Error(
          r.status === 403 ? t("pristup_samo_verifikovani")
            : r.status === 404 ? t("profil_nije_pronadjen")
            : (body.error ?? t("greska_ucitavanja"))
        );
      }
      return body;
    },
    retry: false,
  });

  const greska = upit_greska ? (upit_greska as Error).message : "";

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

  // Iniciraj lokalnu listu transakcija/kursor iz učitanog profila (paginacija ih dalje proširuje).
  useEffect(() => {
    if (profil) {
      setSveTrx(profil.transakcije);
      setCursor(profil.nextCursor);
    }
  }, [profil]);

  const ucitajJos = useCallback(async () => {
    if (!cursor || ucitavamJos) return;
    setUcitavamJos(true);
    const res = await fetch(`/api/profil/${encodeURIComponent(adresa)}?cursor=${cursor}`);
    const data = await res.json();
    setSveTrx((prev) => [...prev, ...data.transakcije]);
    setCursor(data.nextCursor);
    setUcitavamJos(false);
  }, [adresa, cursor, ucitavamJos]);

  if (ucitavam) {
    return (
      <Stranica sirina="siroka">
        <div className="h-4 w-32 bg-kolo-border rounded animate-pulse" />
        <Kartica padding="lg" className="space-y-4">
          <div className="flex gap-4">
            <div className="w-16 h-16 rounded-full bg-kolo-border animate-pulse shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-5 w-40 bg-kolo-border rounded animate-pulse" />
              <div className="h-4 w-24 bg-kolo-border rounded animate-pulse" />
            </div>
          </div>
        </Kartica>
      </Stranica>
    );
  }

  // 🔴 Zatvoren prikaz ide PRE svake druge grane. Odluka je doneta na serveru
  // (`pristupProfiluDeteta`); ovde se samo iscrtava ono što je poslao. Ekran mora
  // da uradi tri stvari, inače izgleda kao kvar: kaže zašto, imenuje roditelja
  // kome se čovek obraća (deca čl. 25 st. 1), i pokaže jedini dozvoljeni put — oglas.
  if (profil?.zatvoren) {
    const z = profil.zatvoren;
    return (
      <Stranica>
      <Kartica padding="lg">
        <p className="text-lg font-semibold text-kolo-text">
          <Pseudonim>{z.pseudonim}</Pseudonim>
        </p>
        <p className="mt-1 text-sm text-kolo-muted">{t("zatvoren_naslov")}</p>

        <p className="mt-5 text-sm text-kolo-text">
          {z.razlog === "NIJE_PRIJATELJ" ? t("zatvoren_prijatelj") : t("zatvoren_opis")}
        </p>

        {z.razlog === "PUNOLETAN" && z.roditelji.length > 0 && (
          <p className="mt-4 text-sm text-kolo-text">
            {t("zatvoren_roditelj")}{" "}
            {z.roditelji.map((r, i) => (
              <span key={r.id}>
                {i > 0 && ", "}
                <Link href={profilHref(r)} className="font-medium text-kolo-green-700 hover:underline">
                  <Pseudonim>{r.pseudonim}</Pseudonim>
                </Link>
              </span>
            ))}
          </p>
        )}

        {z.razlog === "PUNOLETAN" && (
          <p className="mt-4 text-sm text-kolo-muted">{t("zatvoren_oglas")}</p>
        )}

        {/* Prijava lažnog roditeljstva — bilo koji učesnik (deca čl. 17 st. 1).
            Nudi se samo tamo gde je roditelj već imenovan; zatvoren prikaz ne
            otvara ništa od profila. */}
        {z.razlog === "PUNOLETAN" && z.roditelji.length > 0 && (
          <div className="mt-6">
            <PrijavaRoditeljstva deteId={adresa} roditelji={z.roditelji} varijanta="trece" />
          </div>
        )}
      </Kartica>
      </Stranica>
    );
  }

  if (greska || !profil) {
    return (
      <Stranica>
        <Kartica>
          <PraznoStanje naslov={greska || t("profil_nije_pronadjen")} />
        </Kartica>
      </Stranica>
    );
  }

  const inicijali = profil.pseudonim.slice(0, 2).toUpperCase();

  const poenTekst = profil.bilans !== null ? profil.bilans.toLocaleString(intlTag(locale)) : "—";
  // Veličina slova se izvodi iz dužine zapisa (vidi `.broj-kartica` u
  // globals.css) — inače „13.400" izlazi iz kartice na telefonu.
  const znakovaStil = { "--znakova": String(poenTekst.length) } as CSSProperties;

  return (
    <Stranica sirina="siroka">
      {/* Naslov sa avatarom; ime i mesto (ako ih je vlasnik profila otvorio) u opisu. */}
      <NaslovStranice
        naslov={<Pseudonim>{profil.pseudonim}</Pseudonim>}
        slika={
          profil.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profil.avatar}
              alt={profil.pseudonim}
              className="size-16 rounded-full object-cover border-2 border-kolo-border"
            />
          ) : (
            <div className="size-16 rounded-full bg-kolo-green-100 flex items-center justify-center border-2 border-kolo-border">
              <span className="text-2xl font-bold text-kolo-green-700">{inicijali}</span>
            </div>
          )
        }
        opis={[profil.punoIme, profil.lokacija].filter(Boolean).join(" · ") || undefined}
      />

      {/* Sužen pregled — ekran mora da objasni zašto, inače izgleda kao kvar. */}
      {profil.suzen && (
        <Obavestenje vrsta="info">{t("suzen_opis")}</Obavestenje>
      )}

      {/* Gornji raspored: levo manja pseudonim kartica, desno statistike + indeks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEVO — pseudonim kartica (ista visina kao lanac/transakcije) */}
        <Kartica className="lg:col-span-6 flex flex-col">
          <div className="flex flex-col items-start">
            <div className="flex flex-wrap gap-1.5">
              {/* Status (set 4.8.2): jedna komponenta za ceo sistem. Dete je dete
                  (na čekanju, sa roditeljem, dete Kola), nikad „korisnik". */}
              {profil.statusUcesnika && <OznakaStatusa status={profil.statusUcesnika} />}
              {profil.status === "SUSPENDED" && (
                <span className="text-xs font-semibold px-2.5 py-1 bg-kolo-danger-light text-kolo-danger rounded-full">
                  {t("status_suspendovan")}
                </span>
              )}
            </div>

            {profil.opis && (
              <p className="text-sm text-kolo-muted mt-2 line-clamp-3">{profil.opis}</p>
            )}

            {profil.jaSamRoditelj && (
              <Link
                href={`/deca/${profil.id}`}
                className={klaseDugmeta({ varijanta: "sekundarno" }) + " mt-3"}
              >
                {t("podesavanja_deteta")}
              </Link>
            )}
          </div>

          {/* Info red */}
          <dl className="mt-4 space-y-2.5 text-sm border-t border-kolo-border pt-4">
            {profil.preporuke && (
              <PreporukaRed adresa={adresa} pocetno={profil.preporuke} />
            )}
            {/* Škola maloletnog korisnika (deca čl. 26). Ovaj profil vide samo roditelj,
                prijatelj i Fondacija — punoletnom članu se uopšte ne otvara. */}
            {profil.skola && (
              <div className="flex justify-between gap-2">
                <dt className="text-kolo-muted">{t("skola")}</dt>
                <dd className="text-right">
                  <Link
                    href={`/skole/${encodeURIComponent(profil.skola.sifra)}`}
                    className="text-kolo-green-700 hover:underline"
                  >
                    {profil.skola.naziv}
                  </Link>
                  <span className="block text-xs text-kolo-muted">{profil.skola.mesto}</span>
                </dd>
              </div>
            )}
            {/* Veza roditelj–dete je javna u OBA smera (odluka vlasnika). Sa deteta
                se vidi roditelj, sa roditelja ko su mu deca. Klik na dete vodi na
                zatvoren prikaz — spisak nije vrata. */}
            {profil.roditelji.length > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-kolo-muted">{t("roditelji")}</dt>
                <dd className="text-right">
                  {profil.roditelji.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ", "}
                      <Link href={profilHref(r)} className="text-kolo-green-700 hover:underline">
                        <Pseudonim>{r.pseudonim}</Pseudonim>
                      </Link>
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {profil.deca.length > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-kolo-muted">{t("deca")}</dt>
                <dd className="text-right">
                  {profil.deca.map((d, i) => (
                    <span key={d.id}>
                      {i > 0 && ", "}
                      <Link href={profilHref(d)} className="text-kolo-green-700 hover:underline">
                        <Pseudonim>{d.pseudonim}</Pseudonim>
                      </Link>
                    </span>
                  ))}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="text-kolo-muted">{t("clan_od")}</dt>
              <dd className="text-kolo-muted">
                {new Date(profil.createdAt).toLocaleDateString(intlTag(locale), { year: "numeric", month: "long" })}
              </dd>
            </div>
            {profil.telefon && (
              <div className="flex justify-between gap-2">
                <dt className="text-kolo-muted">{t("telefon_label")}</dt>
                <dd className="text-kolo-text">{profil.telefon}</dd>
              </div>
            )}
            {profil.rangDonacija !== null && (
              <div className="flex justify-between gap-2">
                <dt className="text-kolo-muted">{t("toggle_rang_donacija")}</dt>
                <dd className="text-kolo-text font-medium">#{profil.rangDonacija}</dd>
              </div>
            )}
          </dl>

          {/* Akcijska dugmad — na dnu kartice kad je desna kolona viša.
              POEN ekran čita `plati` (i `primalac`), ne `prima`; pseudonim ide
              kodiran, jer sme da nosi tačku, razmak i slova sa kvačicom. */}
          <KontaktRadnje
            userId={profil.id}
            prepisHref={`/novcanik?plati=${encodeURIComponent(profil.pseudonim)}`}
            imaOglase={profil.oglasi.length > 0}
          />
        </Kartica>

        {/* DESNO — gore stanje POEN-a, dole indeks stvarnosti.

            ZRNO je sklonjeno (odluka vlasnika, 18.10.2026): ZRNO ekran je
            privremeno uklonjen i nijedan nalog nema zapis ZRNA, pa je kartica
            kod svakoga pokazivala nulu. */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex-1">
            <Kartica className="broj-kartica h-full text-center flex flex-col justify-center">
              <p className="text-base font-medium text-kolo-muted mb-1">{tc("poen")}</p>
              <p className="broj-kartica-vrednost font-bold text-kolo-text" style={znakovaStil}>
                {poenTekst}
              </p>
            </Kartica>
          </div>

          {/* Kartica koja je ovde nosila samo oznaku statusa uklonjena je (pregled
              izgleda 22.10.2026): status već stoji ispod pseudonima, a kartica od
              ~320 px sa jednom pilulom izgledala je kao greška. */}
          {/* Profil deteta (vide ga roditelj, prijatelj i Fondacija): status i na
              šta se čeka (deca čl. 5 st. 4). */}
          {profil.maloletan && profil.statusUcesnika && (
            <OznakaStatusa
              varijanta="kartica"
              status={profil.statusUcesnika}
              naStaSeCeka={profil.naStaSeCeka ?? null}
            />
          )}
        </div>
      </div>

      {/* Prijava lažnog roditeljstva sa profila deteta (deca čl. 17 st. 1) —
          drugi učesnik koji vidi ko je upisan kao roditelj. Roditelj prijavljuje
          drugog roditelja iz podešavanja deteta, pa mu se ovde ne nudi. */}
      {profil.maloletan && !profil.jaSamRoditelj && profil.roditelji.length > 0 && (
        <PrijavaRoditeljstva deteId={profil.id} roditelji={profil.roditelji} varijanta="trece" />
      )}

      {/* Red 50/50: levo lanac verifikacija, desno transakcije. Ceo red otpada u
          suženom pregledu (R-01) — prazna kartica „nema transakcija" nije isto
          što i „ne vidiš istoriju", a druga stvar je ono što se ovde dešava. */}
      {!profil.suzen && (
      <div className={`grid grid-cols-1 ${profil.jaSam && !profil.maloletan ? "lg:grid-cols-2" : ""} gap-4 items-stretch`}>
        {/* LEVO — lanac potvrda (mini stablo), samo na sopstvenom profilu: evidencija
            lanca potvrda nije dostupna drugim korisnicima (Politika čl. 15 st. 7;
            Pravilnik čl. 30 st. 5, čl. 56 st. 3). Dete u lancu ne postoji. */}
        {profil.jaSam && !profil.maloletan && !profil.suzen && (
          <IndeksSekcija korisnikId={profil.id} prikaziIndeks={false} ispuniVisinu />
        )}

        {/* DESNO — transakcije (fiksna visina + skrol) */}
        {/* Gornja granica visine (ne fiksna visina): lista se skroluje u kartici,
            a kraća lista ne ostavlja praznu belinu. */}
        <Kartica padding="nema" className="flex flex-col lg:max-h-[460px]">
        <div className="px-6 py-4 border-b border-kolo-border shrink-0">
          <NaslovSekcije>{t("transakcije_naslov")}</NaslovSekcije>
        </div>
        <div className="flex-1 overflow-y-auto">
        {sveTrx.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-kolo-muted">{t("nema_transakcija")}</p>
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
                <li key={trx.id} className="px-6 py-3 flex items-center justify-between gap-4">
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
                      ) : (trx.description || (TIP_LABELA[trx.type] ?? t("protokol")))}
                    </p>
                    <p className="text-xs text-kolo-muted mt-0.5">
                      {new Date(trx.createdAt).toLocaleString(intlTag(locale), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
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
          <div className="px-6 py-4 border-t border-kolo-border">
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
        </Kartica>
      </div>
      )}

      {/* Oznake verifikatora — vidi samo UO Fondacije (admin). Nije javno. */}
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
                          — @<Pseudonim>{o.pseudonim}</Pseudonim>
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
                          @<Pseudonim>{o.pseudonim}</Pseudonim> —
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

      {/* Oglasi */}
      {profil.oglasi.length > 0 && (
        <Kartica id="oglasi" padding="nema" className="scroll-mt-20">
          <div className="px-6 py-4 border-b border-kolo-border">
            <NaslovSekcije>{t("aktivni_oglasi")}</NaslovSekcije>
          </div>
          <ul className="divide-y divide-kolo-border">
            {profil.oglasi.map((oglas) => (
              <li key={oglas.id}>
                <Link
                  href={`/pijaca/${oglas.id}`}
                  className="flex items-center justify-between px-6 py-3 hover:bg-kolo-bg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-kolo-text font-medium truncate">{oglas.title}</p>
                    <p className="text-xs text-kolo-muted mt-0.5">{tPijaca(`kategorija_${kategorijaKljuc(oglas.category)}`)}</p>
                  </div>
                  <span className="text-sm font-semibold text-kolo-green-700 shrink-0 ml-4">
                    {formatCenaGlavni(oglas, t("cena_po_dogovoru"))}{prikaziJedinicuCene(oglas) ? ` ${tc("poen_jedinica", { n: iznosZaJedinicu(oglas) })}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Kartica>
      )}
    </Stranica>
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
  const samoSaOglasa = Boolean(sesija?.user && !sesija.user.maloletan && !sesija.user.verified);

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

  return (
    <div className="mt-auto space-y-2 pt-4">
      <div className="flex gap-2">
        <Link href={prepisHref} className={klaseDugmeta() + " flex-1"}>
          {t("upisi_poen")}
        </Link>
        {samoSaOglasa ? (
          <Link href={imaOglase ? "#oglasi" : "/pijaca"} className={klaseDugmeta({ varijanta: "sekundarno" }) + " flex-1"}>
            {imaOglase ? t("poruka_vidi_oglase") : t("poruka_otvori_pijacu")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={otvoriPoruku}
            disabled={loading}
            className={klaseDugmeta({ varijanta: "sekundarno" }) + " flex-1"}
          >
            {loading ? "..." : t("posalji_poruku")}
          </button>
        )}
      </div>
      {samoSaOglasa && <p className="text-xs text-kolo-muted">{t("poruka_samo_sa_oglasa")}</p>}
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
    </div>
  );
}
