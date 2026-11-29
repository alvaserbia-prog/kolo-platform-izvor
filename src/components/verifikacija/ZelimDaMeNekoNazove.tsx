"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Dugme, { klaseDugmeta } from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { intlTag } from "@/lib/format";
import { rokPoziva } from "@/lib/potvrda-clana-pravila";

export type MojZahtevNaSpisku = {
  osnov: string;
  telefon: string;
  createdAt?: string;
  /** Upisnik ZRNA koji traži potvrdu — kraći rok (dokaz stvarnosti čl. 11 st. 2). */
  upisnikZrna?: boolean;
} | null;

/**
 * „Na spisku si od … Član Kola će te nazvati najkasnije do …" — ista rečenica na
 * Potvrdama i na obrascu „Želim da me neko nazove". Rok se izvodi iz pravila
 * (`rokPoziva`, čl. 11), ne prepisuje se. Kad rok prođe, rečenica to kaže, bez
 * ikakvog traga o tome da li je neko otvorio ime i broj (to se podnosiocu ne javlja).
 * Datum po srpskom vremenu, da server i pretraživač ispišu isti dan.
 */
export function StanjeNaSpisku({
  od,
  radiPotvrde = false,
  upisnikZrna = false,
}: {
  od: string;
  radiPotvrde?: boolean;
  upisnikZrna?: boolean;
}) {
  const t = useTranslations("spisak");
  const locale = useLocale();
  const pocetak = new Date(od);
  const rok = rokPoziva(pocetak, upisnikZrna);
  const datum = (d: Date) => d.toLocaleDateString(intlTag(locale), { timeZone: "Europe/Belgrade" });
  const prosao = rok.getTime() < Date.now();
  const kljuc = prosao
    ? radiPotvrde ? "na_spisku_rok_prosao_potvrda" : "na_spisku_rok_prosao"
    : radiPotvrde ? "na_spisku_od_potvrda" : "na_spisku_od";
  return <p className="text-sm text-kolo-text">{t(kljuc, { od: datum(pocetak), rok: datum(rok) })}</p>;
}

/**
 * „Želim da me neko nazove" — kartica za KORISNIKA (dokaz stvarnosti čl. 8
 * i 9; set 4.8.2). Zamenjuje karticu „Tvoj put do potvrde": potvrda uplatom i
 * izvodom iz registra je ukinuta, pa su ovde samo spisak za poziv i njegovi osnovi.
 *
 * - `osnovi`: osnovi van zahteva koje je Fondacija utvrdila (DONACIJA,
 *   POKROVITELJSTVO, GAZDINSTVO_RPG — `osnoviZaSpisak`); po njima se na spisak ulazi
 *   samo sa brojem i pristankom.
 * - `mojZahtev`: upis na spisku, ako postoji (`mojZahtev`).
 *
 * Pre ulaska korisnik se obaveštava ko će ga zvati i šta će taj videti (čl. 9 st.
 * 4); pristanak se daje u obrascu na `/kontaktiraj-nas`. Povlačenje je ovde.
 *
 * `radiPotvrde` (set 4.8.3; čl. 16): ista kartica za ČLANA BEZ POTVRDE — „Želim da me
 * neko nazove radi potvrde". Zove čuvar Kola. Kad uslovi iz čl. 16 st. 1 nisu
 * ispunjeni, kartica kaže koji uslov nedostaje i od kog dana će biti ispunjen.
 */
export type UslovPrikaz = { ok: true } | { ok: false; uslov: string; odDana: string | null };

export default function ZelimDaMeNekoNazove({
  osnovi,
  mojZahtev,
  radiPotvrde = false,
  uslov,
  dokCekas = false,
}: {
  osnovi: string[];
  mojZahtev: MojZahtevNaSpisku;
  radiPotvrde?: boolean;
  uslov?: UslovPrikaz;
  /** Korisnik koga niko nije uveo: red „Dok čekaš" sa vezom ka novom oglasu. */
  dokCekas?: boolean;
}) {
  const t = useTranslations("spisak");
  const router = useRouter();
  const [moj, setMoj] = useState<MojZahtevNaSpisku>(mojZahtev);
  const [radi, setRadi] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [greska, setGreska] = useState<string | null>(null);

  async function povuci() {
    setRadi(true);
    setGreska(null);
    const r = await fetch("/api/zahtev-razgovor", { method: "DELETE" });
    setRadi(false);
    if (!r.ok) {
      setGreska(t("nazove_greska"));
      return;
    }
    setMoj(null);
    setPoruka(t("nazove_povucen"));
    router.refresh();
  }

  const dodatni = osnovi.filter((o) => o !== "ZAHTEV");
  const zakljucano = radiPotvrde && uslov && !uslov.ok ? uslov : null;

  return (
    <Kartica id="nazove" className="space-y-3 scroll-mt-20">
      <NaslovSekcije opis={radiPotvrde ? t("nazove_potvrda_opis") : t("nazove_opis")}>
        {radiPotvrde ? t("nazove_potvrda_naslov") : t("nazove_naslov")}
      </NaslovSekcije>
      {/* 🔴 Obavezni elementi pre ulaska (dokaz stvarnosti čl. 9 st. 1, čl. 11, 12):
          ko zove, šta vidi, da se beleži ko je otvorio, rok, da spisak sam po sebi ne
          uvodi u Kolo i rečenica protiv prevare — uvek vidljivi, IZNAD dugmeta, nikad
          samo u sklopivom delu. Ostatak je u „Šta treba da znaš" ispod. */}
      <p className="text-sm text-kolo-text">
        {radiPotvrde ? t("nazove_potvrda_obavestenje") : t("nazove_obavestenje")}
      </p>
      <p className="text-xs text-kolo-muted">
        {radiPotvrde ? t("nazove_potvrda_ne_potvrdjuje") : t("nazove_ne_potvrdjuje")}
      </p>
      {zakljucano && (
        <Obavestenje vrsta="info">
          {zakljucano.uslov === "TRIDESET_DANA" && zakljucano.odDana
            ? t("nazove_potvrda_uslov_dani", { datum: new Date(zakljucano.odDana).toLocaleDateString("sr-RS") })
            : t(`nazove_potvrda_uslov_${zakljucano.uslov.toLowerCase()}`)}
        </Obavestenje>
      )}

      {moj ? (
        <div className="space-y-2 rounded-kontrola bg-kolo-green-50 px-4 py-3">
          {moj.createdAt && (
            <StanjeNaSpisku od={moj.createdAt} radiPotvrde={radiPotvrde} upisnikZrna={moj.upisnikZrna} />
          )}
          <p className="text-sm text-kolo-muted">{t("nazove_ostavljen_broj", { telefon: moj.telefon })}</p>
          <div className="flex flex-wrap gap-2">
            {/* `izmena=1` otvara obrazac odmah — na `/kontaktiraj-nas` je inače sklopljen
                ispod iste kartice stanja. */}
            <Link
              href={moj.osnov === "ZAHTEV" ? "/kontaktiraj-nas?izmena=1" : `/kontaktiraj-nas?osnov=${moj.osnov}&izmena=1`}
              className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
            >
              {t("nazove_izmeni")}
            </Link>
            <Dugme varijanta="sekundarno" velicina="sm" onClick={povuci} disabled={radi}>
              {t("nazove_povuci")}
            </Dugme>
          </div>
        </div>
      ) : zakljucano ? null : (
        <div className="space-y-3">
          {dodatni.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-kolo-muted">{t("nazove_osnovi")}</p>
              <ul className="flex flex-wrap gap-2">
                {dodatni.map((o) => (
                  <li key={o}>
                    <Link
                      href={`/kontaktiraj-nas?osnov=${o}`}
                      className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
                    >
                      {t(`osnov_${o.toLowerCase()}`)} →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link
            href="/kontaktiraj-nas"
            className={klaseDugmeta()}
          >
            {radiPotvrde ? t("nazove_potvrda_dugme") : t("nazove_dugme")}
          </Link>
        </div>
      )}
      {/* Dok čeka, korisnik već sme da objavi ponudu i potražnju (Uslovi čl. 14). */}
      {dokCekas && (
        <p className="text-sm text-kolo-text">
          {t("nazove_dok_cekas")}{" "}
          <Link href="/pijaca/novi-oglas" className="font-semibold text-kolo-green-700 hover:underline">
            {t("nazove_dok_cekas_link")}
          </Link>
        </p>
      )}
      {/* Pun tekst o spisku stoji samo ovde, na Potvrdama (odluka vlasnika 02.11.2026). */}
      <details className="rounded-kontrola bg-kolo-bg px-4 py-2">
        <summary className="flex min-h-10 cursor-pointer items-center text-sm font-semibold text-kolo-green-700">
          {t("nazove_vise_naslov")}
        </summary>
        <ul className="mt-1 list-disc space-y-1.5 pb-2 pl-5 text-sm text-kolo-text">
          <li>{t("nazove_vise_podaci")}</li>
          <li>{t("nazove_vise_otvaranje")}</li>
          <li>{t("nazove_vise_zapis")}</li>
          <li>{t("nazove_vise_poredjenje")}</li>
          <li>{radiPotvrde ? t("nazove_vise_posle_potvrda") : t("nazove_vise_posle")}</li>
          <li>{t("nazove_vise_brisanje")}</li>
        </ul>
      </details>
      {poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
    </Kartica>
  );
}
