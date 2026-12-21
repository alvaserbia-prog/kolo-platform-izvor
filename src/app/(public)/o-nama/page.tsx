import { Link } from "@/i18n/navigation";
import Image from "next/image";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { intlTag } from "@/lib/format";
import { PRAG_FAZE_2_POEN } from "@/lib/protokol/faza-sistema";
import {
  BLOK,
  KARTICA,
  NaslovBloka,
  RAZMAK_BLOKOVA,
  TekstKartice,
  UvodBloka,
  VEZA,
  ZaglavljeStrane,
} from "@/components/strana/Blok";
import ZavrsniPoziv from "@/components/strana/ZavrsniPoziv";
import FazeSistema from "@/components/strana/FazeSistema";

/**
 * „O nama" (novi koncept sajta, A3 i O1–O8, odluke vlasnika 18.12.2026; tekst:
 * `docs/novi-koncept-sajta/tekstovi-ostalih-strana-2026-12-18.md`). Do tada je ova
 * adresa preusmeravala na poglavlje „Ko stoji iza" strane „Kako funkcioniše".
 *
 * Imena članova Upravnog odbora smeju da stoje (vlasnik 18.12.2026). Da li se kaže u
 * kakvoj su vezi predsednica UO i direktor, otvoreno je kod vlasnika; strana to ne kaže.
 * „Organi" su prešli na „POEN i ZRNO" („Ko odlučuje"), a „Kako se uključuješ" na
 * „Podrži KOLO".
 *
 * 🔴 U „Ovo negde već radi" doslovno ostaje rečenica da WIR posluje kao banka i daje
 * kredit, a KOLO kredit ne daje.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("stranaONama");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/o-nama",
  });
}

export default async function ONamaPage() {
  const t = await getTranslations("stranaONama");
  const tn = await getTranslations("oNama");
  const ts = await getTranslations("oSistemu");
  const locale = await getLocale();
  const sesija = await getServerSession(authOptions);
  const prijavljen = !!sesija?.user?.id && !sesija.user.oauthPending;

  // Redosled primera (O7): Fureai Kippu · LETS · WIR · Sardex.
  const sistemi = [
    { naziv: ts("sistemi_fureai_naziv"), podnaslov: ts("sistemi_fureai_podnaslov"), opis: ts("nismo_fureai") },
    { naziv: ts("sistemi_lets_naziv"), podnaslov: ts("sistemi_lets_podnaslov"), opis: ts("nismo_lets") },
    { naziv: ts("sistemi_wir_naziv"), podnaslov: ts("sistemi_wir_podnaslov"), opis: ts("nismo_wir") },
    { naziv: ts("sistemi_sardex_naziv"), podnaslov: ts("sistemi_sardex_podnaslov"), opis: ts("nismo_sardex") },
  ];
  const razlike = [t("razlika_2"), t("razlika_3"), t("razlika_4")];

  return (
    <div className={`${RAZMAK_BLOKOVA} pb-12`}>
      <ZaglavljeStrane naslov={t("naslov")} opis={t("opis")} />

      {/* ── KO SMO ──────────────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="ko-smo">{t("ko_naslov")}</NaslovBloka>
        <UvodBloka>{t("ko_tekst")}</UvodBloka>
        <div className="bg-kolo-green-100 rounded-kartica p-6 md:p-8 border-l-4 border-kolo-green-700">
          <div className="max-w-[720px] mx-auto flex flex-col sm:flex-row gap-5 items-center sm:items-start">
            <div className="relative w-24 h-24 shrink-0 rounded-full overflow-hidden ring-4 ring-white">
              <Image
                src="/nikola-saric-mantil.png"
                alt="Nikola Šarić"
                fill
                sizes="96px"
                className="object-cover object-top"
                style={{ transform: "scale(1.28)", transformOrigin: "center 22%" }}
              />
            </div>
            <div>
              <blockquote className="font-citat text-base md:text-lg text-kolo-text leading-relaxed">
                <span className="text-kolo-green-700 font-bold mr-0.5">&bdquo;</span>{tn("citat_tekst")}<span className="text-kolo-green-700 font-bold ml-0.5">&ldquo;</span>
              </blockquote>
              <p className="text-sm text-kolo-muted font-medium mt-3">
                {tn("hero_potpis_ime")} · {tn("hero_potpis_uloga")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── KAKO JE NASTALO KOLO ────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="prica">{tn("prica_naslov")}</NaslovBloka>
        <div className="max-w-[680px] mx-auto flex flex-col gap-5 text-[17px] text-kolo-text leading-relaxed">
          <p>{tn("prica_p1")}</p>
          <p>{tn("prica_p2")}</p>
          <p>{tn("prica_p3")}</p>
        </div>
      </section>

      {/* ── ZAŠTO SMO KRENULI ODAVDE ────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="zasto">{t("zasto_naslov")}</NaslovBloka>
        <div className="max-w-[680px] mx-auto flex flex-col gap-5 text-[17px] text-kolo-text leading-relaxed">
          <p>{ts("zasto_p1")}</p>
          <p>{ts("zasto_p2")} {t("zasto_dodatak")}</p>
          <blockquote className="font-citat text-base md:text-lg border-l-4 border-kolo-green-700 pl-4">
            <span className="text-kolo-green-700 font-bold mr-0.5">&bdquo;</span>
            {ts("zasto_citat")}
            <span className="text-kolo-green-700 font-bold ml-0.5">&ldquo;</span>
            <span className="block text-sm text-kolo-muted font-medium mt-2">{ts("zasto_citat_izvor")}</span>
          </blockquote>
        </div>
      </section>

      {/* ── KOLO FONDACIJA ──────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="fondacija">{tn("fondacija_naslov")}</NaslovBloka>
        <div className={`${KARTICA} p-5 md:p-8 max-w-[760px] w-full mx-auto flex flex-col gap-4`}>
          <TekstKartice>{tn("stub1_tekst")}</TekstKartice>
          <p className="text-sm text-kolo-muted leading-relaxed">{t("fondacija_registar")}</p>
          <p className="text-base text-kolo-text">
            <a href="mailto:kontakt@ekolo.rs" className="font-semibold text-kolo-green-700 hover:text-kolo-green-900 transition-colors">
              kontakt@ekolo.rs
            </a>
            <span className="block text-sm text-kolo-muted mt-1">{tn("kontakt_opis")}</span>
          </p>
        </div>
      </section>

      {/* ── GDE SMO SADA ────────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="gde-smo">{tn("status_naslov")}</NaslovBloka>
        <UvodBloka>{t("gde_tekst")}</UvodBloka>
        {/* Šta radi, a šta još nije počelo (N3, vlasnik 18.12.2026). */}
        <UvodBloka>{t("gde_radi")}</UvodBloka>
        <UvodBloka>{t("gde_faze", { prag: PRAG_FAZE_2_POEN.toLocaleString(intlTag(locale)) })}</UvodBloka>
        <div className={`${KARTICA} p-5 md:p-8`}>
          <FazeSistema />
        </div>
        <p className="text-center">
          <Link href="/sistem" className={VEZA}>{t("gde_brojke")}</Link>
        </p>
      </section>

      {/* ── OVO NEGDE VEĆ RADI ──────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="radi">{ts("topla_voda_naslov")}</NaslovBloka>
        <UvodBloka>{t("radi_uvod")}</UvodBloka>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {sistemi.map((s) => (
            <div key={s.naziv} className={`${KARTICA} p-5 md:p-6`}>
              <p className="text-lg font-bold text-kolo-green-900">{s.naziv}</p>
              <p className="text-xs font-semibold tracking-widest text-kolo-muted uppercase mt-0.5 mb-2">{s.podnaslov}</p>
              <TekstKartice>{s.opis}</TekstKartice>
            </div>
          ))}
        </div>
        {/* Socijalna i solidarna ekonomija: preseljeno iz pravnog teksta (čišćenje po doktrini,
            stavka 6); ispod primera, pre razlika (urednik smisla, stavka 48). */}
        <UvodBloka>{t("radi_sse")}</UvodBloka>
        <div className={`${KARTICA} border-t-4 border-t-kolo-green-700 p-5 md:p-8 max-w-[760px] w-full mx-auto flex flex-col gap-3`}>
          <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{ts("nismo_razlike_naslov")}</h3>
          <ul className="flex flex-col gap-3">
            {razlike.map((r) => (
              <li key={r} className="flex gap-3 text-base text-kolo-text leading-normal">
                <span className="w-2 h-2 rounded-full bg-kolo-green-700 mt-2.5 shrink-0" aria-hidden="true" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ZavrsniPoziv prijavljen={prijavljen} />
    </div>
  );
}
