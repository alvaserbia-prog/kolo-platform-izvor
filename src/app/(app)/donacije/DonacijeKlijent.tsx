"use client";

import Link from "next/link";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import Dugme, { klaseDugmeta } from "@/components/ui/Dugme";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import Ucitavanje from "@/components/ui/Ucitavanje";
import NaslovStranice from "@/components/ui/NaslovStranice";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { useDijalog } from "@/components/ui/Dijalog";
import { useCallback, useEffect, useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import UplataDonacije from "./UplataDonacije";
import PosaljiPotvrdu from "./PosaljiPotvrdu";
import { SaZnakom, usePoen } from "@/components/Mera";

interface Donacija {
  id: string;
  amountRSD: number;
  cumulativeRSD: number;
  poenEmitted: number;
  /** Set 5.3.0: OTKAZANA = najavu je donator otkazao; NIJE_PRIMLJENA = Fondacija je utvrdila
   *  da uplata nije stigla. NA_PROVERI i PONISTENO su zatečeni zapisi ukinute donacije unapred. */
  status: "PENDING" | "NAPLACENO" | "CONFIRMED" | "NA_PROVERI" | "PONISTENO" | "OTKAZANA" | "NIJE_PRIMLJENA";
  /** Poseban poziv na broj ove donacije (donacije čl. 4 st. 3); null za stare zapise. */
  pozivNaBroj: string | null;
  potvrdaPoslata: boolean;
  /** Najava bez potvrde — donator sme da je otkaže (set 5.3.0). */
  smeOtkazati: boolean;
  /** Od kada Fondacija sme da utvrdi da donacija nije primljena (ISO), za najavu uz potvrdu. */
  javno: boolean;
  /** Ime još stoji u listi. */
  imeObjavljeno: boolean;
  /** Potvrđena javna donacija — nudi se prevođenje u anonimnu (donacije čl. 12, set 5.1.2). */
  smePrevestiUAnonimnu: boolean;
  prevedenaUAnonimnu: boolean;
  /** Zatečena javna donacija kojoj je ime povučeno po pravilu pre seta 5.1.2. */
  imePovuceno: boolean;
  imaUgovor: boolean;
  createdAt: string;
}

interface JavnaDonacija {
  id: string;
  ime: string | null;
  anonimno: boolean;
  /** Javna donacija kojoj je donator povukao ime, ili je nalog ugašen. */
  imePovuceno: boolean;
  /** 🔴 Lista nosi ime, iznos i datum — nikad pseudonim ni vezu ka profilu
   *  (donacije čl. 11, set 4.8.2); ruta šalje oba polja kao `null`. */
  pseudonim: null;
  userId: null;
  /** 🔴 Bez broja POEN-a — RSD i POEN u istom redu daju odnos (R-01). */
  amountRSD: number;
  createdAt: string;
}

export interface DonacijeData {
  kumulativRSD: number;
  racun: string | null; // iz IPS konfiguracije (18 cifara) — null dok se račun ne otvori
  donacije: Donacija[];
  listaDonacija: JavnaDonacija[];
}



export default function DonacijeKlijent({ pocetni }: { pocetni: DonacijeData | null }) {
  const locale = useLocale();
  const { poen, poenN } = usePoen();
  const t = useTranslations("donacije");
  const tc = useTranslations("common");
  const [data, setData] = useState<DonacijeData | null>(pocetni);
  const [loading, setLoading] = useState(!pocetni);
  const [javno, setJavno] = useState(true);
  const [povlacenje, setPovlacenje] = useState<string | null>(null);
  const [povlacenjeGreska, setPovlacenjeGreska] = useState<string | null>(null);
  const [potvrdaZa, setPotvrdaZa] = useState<string | null>(null);
  const { dijalog, potvrdi } = useDijalog();

  // Prolazna greška ne sklanja ono što već stoji na ekranu.
  const osvezi = useCallback(async () => {
    const r = await fetch("/api/donacije").catch(() => null);
    if (r?.ok) setData(await r.json());
  }, []);

  useEffect(() => {
    void osvezi().finally(() => setLoading(false));
  }, [osvezi]);

  // Prevođenje javne donacije u anonimnu (donacije čl. 12, set 5.1.2). Jednosmerno:
  // ime se briše iz zapisa, a doprinos po toj donaciji se poništava, i u minus
  // (Pravilnik čl. 17 st. 2 t. 8). Pre potvrde ekran kaže tačan broj POEN-a koji se
  // poništava i stanje zapisa posle toga — broj daje server (pregled), ne ekran.
  // Otkazivanje najave za koju nije poslata potvrda (set 5.3.0). Ništa nije evidentirano.
  async function otkaziNajavu(id: string) {
    if (!(await potvrdi({ poruka: t("otkazi_potvrda") }))) return;
    const r = await fetch(`/api/donacije/${id}/otkazi`, { method: "POST" });
    if (r.ok) await osvezi();
  }

  async function prevediUAnonimnu(id: string) {
    setPovlacenje(id);
    setPovlacenjeGreska(null);
    try {
      const pr = await fetch(`/api/donacije/${id}/povuci-ime`);
      if (!pr.ok) {
        setPovlacenjeGreska(id);
        return;
      }
      const pregled: { ponistava: number; stanjePosle: number } = await pr.json();
      const poruka =
        t("anonimna_potvrda_ponistenje", { iznos: poen(pregled.ponistava) }) +
        (pregled.stanjePosle < 0 ? " " + t("anonimna_potvrda_minus", { stanje: poen(pregled.stanjePosle) }) : "");
      if (!(await potvrdi({ poruka, opasno: true }))) return;
      const r = await fetch(`/api/donacije/${id}/povuci-ime`, { method: "POST" });
      if (!r.ok) {
        setPovlacenjeGreska(id);
        return;
      }
      await osvezi();
    } catch {
      setPovlacenjeGreska(id);
    } finally {
      setPovlacenje(null);
    }
  }

  if (loading) return <Stranica><Ucitavanje className="py-12 text-center" /></Stranica>;
  if (!data) return <Stranica><Obavestenje vrsta="greska">{tc("greska_ucitavanja")}</Obavestenje></Stranica>;

  return (
    <Stranica>
      {dijalog}
      {/* Zeleno zaglavlje (odluka vlasnika 02.11.2026): rečenica o nepovratnosti i
          ukupan iznos donacija, radnja vodi na izbor uplate. Nivoa nema od 18.12.2026. */}
      <NaslovStranice
        varijanta="istaknuto"
        naslov={t("naslov")}
        opis={t("objasnjenje")}
        brojke={[
          { vrednost: `${data.kumulativRSD.toLocaleString(intlTag(locale))} RSD`, oznaka: t("zaglavlje_ukupno") },
        ]}
        radnja={
          <a href="#uplata" className={klaseDugmeta({ varijanta: "sekundarno" })}>
            {t("zaglavlje_doniraj")}
          </a>
        }
      />


      {/* Udruženje ili firma doniraju kao pokrovitelji (C2, zajednica, 24.10.2026). */}
      <p className="text-sm">
        <Link href="/postani-pokrovitelj" className="inline-flex min-h-10 items-center font-semibold text-kolo-green-700 hover:underline">{t("pokrovitelj_link")}</Link>
      </p>

      {/* Vrsta donacije — javna (POEN, ime javno) ili anonimna (bez POEN). */}
      <Kartica className="space-y-2" id="uplata">
        <NaslovSekcije nivo={2}>{t("vidljivost_naslov")}</NaslovSekcije>
        <label className={`flex items-start gap-2 rounded-kontrola border p-3 cursor-pointer transition-colors ${javno ? "border-kolo-green-700/50 bg-kolo-green-100/40" : "border-kolo-border"}`}>
          <input type="radio" name="vidljivost" checked={javno} onChange={() => setJavno(true)} className="mt-0.5" />
          <span className="text-xs">
            <span className="font-semibold text-kolo-text">{t("vidljivost_javna")}</span>
            <span className="block text-kolo-muted mt-0.5">{t("vidljivost_javna_opis")}</span>
          </span>
        </label>
        <label className={`flex items-start gap-2 rounded-kontrola border p-3 cursor-pointer transition-colors ${!javno ? "border-kolo-green-700/50 bg-kolo-green-100/40" : "border-kolo-border"}`}>
          <input type="radio" name="vidljivost" checked={!javno} onChange={() => setJavno(false)} className="mt-0.5" />
          <span className="text-xs">
            <span className="font-semibold text-kolo-text">{t("vidljivost_anonimna")}</span>
            <span className="block text-kolo-muted mt-0.5">{t("vidljivost_anonimna_opis")}</span>
          </span>
        </label>
        {javno && (
          // Prvo jedna rečenica, ostatak iza „Saznaj više" (odluka vlasnika 05.12.2026);
          // pun tekst ostaje na ekranu, samo sklopljen.
          <Obavestenje vrsta="info">
            <p>{t("vidljivost_kratko")}</p>
            <details className="group mt-1">
              <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium underline [&::-webkit-details-marker]:hidden">
                {t("saznaj_vise")}
                <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
              </summary>
              <p className="mt-1">{t("vidljivost_upozorenje")}</p>
            </details>
          </Obavestenje>
        )}
      </Kartica>

      {/* Uplata (set 5.0.9): iznos, pa IPS QR ili nalog za prenos sa računa uz poseban
          poziv na broj, pa potvrda o uplati. Kartice i gotovine nema (donacije čl. 4 st. 1). */}
      <UplataDonacije javno={javno} onPromena={osvezi} />

      {/* Za svaki dinar jedan POEN (donacije čl. 8; odluka vlasnika 18.12.2026). Nivoa,
          koeficijenta i tabele nivoa više nema. */}
      <Kartica>
        <p className="text-sm text-kolo-text">{t("jedan_za_dinar")}</p>
      </Kartica>

      {/* Istorija donacija */}
      <section className="space-y-3">
        <NaslovSekcije>{t("istorija_naslov")}</NaslovSekcije>
        {data.donacije.length === 0 ? (
          <Kartica padding="nema">
            <PraznoStanje kompaktno naslov={t("nema_donacija")} />
          </Kartica>
        ) : (
          <Kartica padding="nema" className="overflow-hidden">
            {data.donacije.map((d, i) => (
              <div
                key={d.id}
                className={`px-4 py-3 flex items-center justify-between ${i < data.donacije.length - 1 ? "border-b border-kolo-border" : ""}`}
              >
                <div>
                  <p className="text-sm font-medium text-kolo-text">
                    {d.amountRSD.toLocaleString(intlTag(locale))} RSD
                  </p>
                  <p className="text-xs text-kolo-muted mt-0.5">
                    {new Date(d.createdAt).toLocaleDateString(intlTag(locale), { timeZone: "Europe/Belgrade" })}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${
                      d.status === "CONFIRMED"
                        ? "bg-kolo-green-100 text-kolo-green-700"
                        : d.status === "PONISTENO" || d.status === "OTKAZANA" || d.status === "NIJE_PRIMLJENA"
                          ? "bg-kolo-border text-kolo-muted"
                          : "bg-kolo-gold-100 text-kolo-gold-700"
                    }`}
                  >
                    {d.status === "CONFIRMED"
                      ? t("potvrdeno")
                      : d.status === "NA_PROVERI"
                        ? t("status_na_proveri")
                        : d.status === "PONISTENO"
                          ? t("status_ponisteno")
                          : d.status === "OTKAZANA"
                            ? t("status_otkazana")
                            : d.status === "NIJE_PRIMLJENA"
                              ? t("status_nije_primljena")
                          : d.potvrdaPoslata
                            ? t("status_ceka_fondaciju")
                            : t("status_ceka_uplatu")}
                  </span>
                  {d.pozivNaBroj && d.status === "PENDING" && (
                    <p className="text-xs text-kolo-muted mt-1 font-mono">{d.pozivNaBroj}</p>
                  )}
                  {/* Najava koja čeka uplatu: dva prava dugmeta jedno pored drugog (odluka vlasnika
                      07.12.2026). „Otkaži najavu” nestaje kad je potvrda poslata — tada odlučuje Fondacija. */}
                  {potvrdaZa !== d.id && ((((d.status === "PENDING" && !d.potvrdaPoslata) || d.status === "NIJE_PRIMLJENA") && d.pozivNaBroj) || d.smeOtkazati) && (
                    <div className="mt-2 flex flex-wrap justify-end gap-2">
                      {((d.status === "PENDING" && !d.potvrdaPoslata) || d.status === "NIJE_PRIMLJENA") && d.pozivNaBroj && (
                        <Dugme velicina="sm" onClick={() => setPotvrdaZa(d.id)}>
                          {d.status === "NIJE_PRIMLJENA" ? t("potvrda_ponovo") : t("potvrda_dugme")}
                        </Dugme>
                      )}
                      {d.smeOtkazati && (
                        <Dugme velicina="sm" varijanta="sekundarno" onClick={() => otkaziNajavu(d.id)}>
                          {t("otkazi_najavu")}
                        </Dugme>
                      )}
                    </div>
                  )}
                  {d.status === "PENDING" && d.potvrdaPoslata && (
                    <p className="text-xs text-kolo-muted mt-1 max-w-56">{t("ceka_fondaciju_opis")}</p>
                  )}
                  {potvrdaZa === d.id && (
                    <div className="mt-2 w-56 text-left">
                      <PosaljiPotvrdu donationId={d.id} onGotovo={() => { setPotvrdaZa(null); osvezi(); }} />
                    </div>
                  )}
                  {(d.status === "CONFIRMED" || d.status === "NA_PROVERI") && d.poenEmitted > 0 && !d.prevedenaUAnonimnu && (
                    <p className="text-xs text-kolo-green-700 mt-1">
                      +<SaZnakom>{tc("poen_n", poenN(d.poenEmitted))}</SaZnakom>
                    </p>
                  )}
                  {/* Ugovor o donaciji (donacije čl. 14) — samo za zapise koji ga imaju;
                      zatečene donacije su nastale pre uvođenja ugovora. */}
                  {d.imaUgovor && (
                    <a
                      href={`/donacije/${d.id}/ugovor`}
                      className="text-xs text-kolo-muted underline hover:text-kolo-text mt-1 inline-flex min-h-9 items-center"
                    >
                      {t("ugovor_link")}
                    </a>
                  )}
                  {d.smePrevestiUAnonimnu && (
                    <button
                      type="button"
                      onClick={() => prevediUAnonimnu(d.id)}
                      disabled={povlacenje === d.id}
                      className="block ml-auto min-h-9 text-xs text-kolo-muted underline hover:text-kolo-text disabled:opacity-50"
                    >
                      {t("prevedi_u_anonimnu")}
                    </button>
                  )}
                  {d.prevedenaUAnonimnu ? (
                    <p className="text-xs text-kolo-muted mt-1">{t("prevedena_u_anonimnu")}</p>
                  ) : d.imePovuceno ? (
                    <p className="text-xs text-kolo-muted mt-1">{t("ime_povuceno")}</p>
                  ) : null}
                  {povlacenjeGreska === d.id && (
                    <p className="text-xs text-kolo-danger mt-1">{t("anonimna_greska")}</p>
                  )}
                </div>
              </div>
            ))}
          </Kartica>
        )}
      </section>

      {/* Javna lista donacija — javni donatori imenom, anonimni bez imena */}
      <section className="space-y-3">
        <NaslovSekcije opis={t("lista_opis")}>{t("lista_naslov")}</NaslovSekcije>
        {data.listaDonacija.length === 0 ? (
          <Kartica padding="nema">
            <PraznoStanje kompaktno naslov={t("lista_prazno")} />
          </Kartica>
        ) : (
          <Kartica padding="nema" className="overflow-hidden">
            {data.listaDonacija.map((d, i) => (
              <div
                key={d.id}
                className={`px-4 py-3 flex items-center justify-between ${i < data.listaDonacija.length - 1 ? "border-b border-kolo-border" : ""}`}
              >
                <div>
                  <p className="text-sm font-medium text-kolo-text">
                    {d.anonimno
                      ? t("lista_anoniman")
                      : d.ime || (d.imePovuceno ? t("lista_ime_povuceno") : t("lista_anoniman"))}
                  </p>
                  <p className="text-xs text-kolo-muted mt-0.5">
                    {new Date(d.createdAt).toLocaleDateString(intlTag(locale), { timeZone: "Europe/Belgrade" })} · {d.amountRSD.toLocaleString(intlTag(locale))} RSD
                  </p>
                </div>
              </div>
            ))}
          </Kartica>
        )}
      </section>
    </Stranica>
  );
}
