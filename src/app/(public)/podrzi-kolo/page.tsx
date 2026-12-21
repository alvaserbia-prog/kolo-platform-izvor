import { Link } from "@/i18n/navigation";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getTranslations } from "next-intl/server";
import Kartica from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { dohvatiSaldoFondacije } from "@/lib/protokol/fondacija";
import { getLocale } from "next-intl/server";
import { intlTag } from "@/lib/format";
import { ZaglavljeStrane } from "@/components/strana/Blok";

// Zbir sredstava Fondacije osvežava se na deset minuta, kao vesti.
export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("podrziPage");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/podrzi-kolo",
  });
}

/**
 * Jedan javni ulaz za podršku (odluka vlasnika, 22.10.2026). Do tada je onaj ko
 * želi da pomogne nailazio na pet ulaza (Doniraj, Donacije, Firme, Postani
 * pokrovitelj, Pokrovitelji) i nije znao koji je njegov.
 *
 * 🔴 Dvoja vrata ostaju DVA ODVOJENA PUTA: donacija i pokroviteljstvo su dva
 * ugovora po dva dela akta (Pravilnik o pokroviteljstvu i donacijama). Uz
 * pokroviteljstvo ne stoji ništa što liči na reklamu ili prednost: naziv i
 * logotip na rang-listi su evidencija, ne pravo pokrovitelja (donacije čl. 26).
 * U vratima piše i „udruženje" — udruženje je pokrovitelj kao i firma.
 *
 * Stranica ništa ne obrađuje: radni ekrani (`/donacije`,
 * `/postani-pokrovitelj`) ostaju gde su i sami traže prijavu.
 */
export default async function PodrziKoloPage() {
  const t = await getTranslations("podrziPage");
  // Kuda ide novac (nalaz građana, 24.10.2026): gost vidi isto što i /api/javno/fondacija.
  const [saldo, locale] = await Promise.all([dohvatiSaldoFondacije(), getLocale()]);
  const rsd = (n: number) => `${Math.round(n).toLocaleString(intlTag(locale))} RSD`;
  const novac = [
    { naziv: t("novac_priliv"), iznos: saldo.ukupanPriliv },
    { naziv: t("novac_rad"), iznos: saldo.operativniOdliv },
    { naziv: t("novac_projekti"), iznos: saldo.projektniOdliv },
    { naziv: t("novac_stanje"), iznos: saldo.saldo },
  ];

  const vrata = [
    {
      id: "licno",
      naslov: t("licno_naslov"),
      tekst: t("licno_tekst"),
      // Dugme „Doniraj" je sklonjeno dok donacije ne počnu (N5, vlasnik 18.12.2026);
      // ekran za donaciju u aplikaciji se ne dira.
      glavno: null,
      ostalo: [],
    },
    {
      id: "firma",
      naslov: t("firma_naslov"),
      tekst: t("firma_tekst"),
      glavno: { href: "/postani-pokrovitelj", label: t("firma_dugme") },
      ostalo: [
        { href: "/pokrovitelji", label: t("firma_lista") },
        { href: "/firme", label: t("firma_firme") },
      ],
    },
  ];

  const karticaVrata = (v: (typeof vrata)[number]) => (
    <Kartica key={v.naslov} as="section" padding="lg" id={v.id} className="md:p-8 flex flex-col gap-4 border-t-4 border-t-kolo-green-700 scroll-mt-24">
      <h2 className="text-xl md:text-2xl font-bold text-kolo-green-900 tracking-tight">{v.naslov}</h2>
      <p className="text-base text-kolo-text leading-relaxed text-body flex-1">{v.tekst}</p>
      {(v.glavno || v.ostalo.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {v.glavno && (
            <Link href={v.glavno.href} className={klaseDugmeta()}>
              {v.glavno.label}
            </Link>
          )}
          {v.ostalo.map((o) => (
            <Link key={o.href} href={o.href} className="inline-flex min-h-9 items-center text-sm font-medium text-kolo-green-700 hover:text-kolo-green-900 transition-colors">
              {o.label} →
            </Link>
          ))}
        </div>
      )}
    </Kartica>
  );
  const [licno, firma] = vrata;

  // Redosled (urednik smisla, stavka 54): Znanjem i vremenom · firme · Novcem · napomena.
  // „Novcem" se prikazuje tek kad ima donacija (vlasnik 20.12.2026).
  return (
    <div className="space-y-6 pb-12">
      <ZaglavljeStrane naslov={t("naslov")} opis={t("opis")} />

      {/* Znanjem i vremenom (D5): do novog koncepta sajta je ovo bio blok „Kako se
          uključuješ" na „Kako funkcioniše"; stara veza `#pomozi` vodi ovamo. */}
      <Kartica as="section" padding="lg" id="znanje" className="md:p-8 scroll-mt-24">
        <h2 className="text-lg font-bold text-kolo-green-900 mb-2 tracking-tight">{t("znanje_naslov")}</h2>
        <p className="text-base text-kolo-text leading-relaxed mb-4">{t("znanje_tekst")}</p>
        <ul className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <li key={n} className="rounded-kontrola bg-kolo-bg p-4">
              <p className="font-bold text-kolo-green-900">{t(`znanje_${n}_naslov`)}</p>
              <p className="text-base text-kolo-text leading-normal mt-1">{t(`znanje_${n}_opis`)}</p>
            </li>
          ))}
        </ul>
        <p className="text-base text-kolo-text mt-4">
          {t("znanje_kontakt")}{" "}
          <a href="mailto:kontakt@ekolo.rs" className="font-semibold text-kolo-green-700 hover:text-kolo-green-900 transition-colors">
            kontakt@ekolo.rs
          </a>
        </p>
      </Kartica>

      {karticaVrata(firma)}

      {/* Kartica „Novcem" se ne prikazuje dok donacije ne počnu (vlasnik 20.12.2026); vraća se
          sama, kao i „Kuda ide novac", kad Fondacija primi prvu donaciju. */}
      {saldo.ukupanPriliv > 0 && karticaVrata(licno)}

      {/* Kuda ide novac: ne prikazuje se dok donacija nema (urednik smisla, stavka 56). */}
      {saldo.ukupanPriliv > 0 && (
        <Kartica as="section" padding="lg" className="md:p-8">
          <h2 className="text-lg font-bold text-kolo-green-900 mb-2 tracking-tight">{t("novac_naslov")}</h2>
          <p className="text-sm text-kolo-muted leading-relaxed text-body mb-4">{t("novac_opis")}</p>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {novac.map((n) => (
              <div key={n.naziv} className="rounded-kontrola bg-kolo-green-50 px-3 py-2">
                <dt className="text-xs text-kolo-muted">{n.naziv}</dt>
                <dd className="text-base font-semibold text-kolo-text tabular-nums">{rsd(n.iznos)}</dd>
              </div>
            ))}
          </dl>
        </Kartica>
      )}

      <p className="text-sm text-kolo-muted leading-relaxed text-center">
        {t("nalog_napomena")}{" "}
        <Link href="/pravilnik/pokroviteljstvo-donacije" className="text-kolo-green-700 hover:underline">
          {t("akt_link")}
        </Link>
      </p>
    </div>
  );
}
