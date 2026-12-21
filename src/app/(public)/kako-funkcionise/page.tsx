import { Link } from "@/i18n/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { intlTag } from "@/lib/format";
import { IZNOS as IZNOS_PRVOG_OGLASA } from "@/lib/doprinos-pravila";
import { POEN_VERIFIKOVANI } from "@/lib/protokol/dokaz-stvarnosti";
import { ROK_RAZMENA_DANA } from "@/lib/prigovor-pravila";
import { PRAG_FAZE_2_POEN } from "@/lib/protokol/faza-sistema";
import {
  BLOK,
  KARTICA,
  NaslovBloka,
  NaslovKartice,
  RAZMAK_BLOKOVA,
  TekstKartice,
  VEZA,
  ZaglavljeStrane,
} from "@/components/strana/Blok";
import ZavrsniPoziv from "@/components/strana/ZavrsniPoziv";
import PreusmeriStaroSidro from "@/components/strana/PreusmeriStaroSidro";

/**
 * „Kako funkcioniše" — kratka strana od šest blokova (novi koncept sajta, A1 i K1–K10,
 * odluke vlasnika 18.12.2026; tekst: `docs/novi-koncept-sajta/tekstovi-ostalih-strana-2026-12-18.md`).
 * Do tada je ova strana nosila i mehaniku, priču o nastanku i pravnu analizu; ti delovi
 * su prešli na „POEN i ZRNO" (`/kako-sistem-radi`), „O nama" (`/o-nama`) i „Pet stvari
 * koje se ne menjaju" (`/pravna-pozicija`). Stara sidra preusmerava `PreusmeriStaroSidro`.
 * Iznosi se čitaju iz pravila (pravilo 10).
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("stranaKako");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/kako-funkcionise",
  });
}

/** Stara sidra ove strane → nova mesta (A1–A4). */
const STARA_SIDRA: Record<string, string> = {
  "kako-radi": "/kako-sistem-radi",
  arhitektura: "/kako-sistem-radi#ko-je-ko",
  "ko-stoji-iza": "/o-nama",
  prica: "/o-nama#prica",
  "sta-radimo-sada": "/o-nama#gde-smo",
  "nismo-prvi": "/o-nama#radi",
  fondacija: "/o-nama#fondacija",
  pomozi: "/podrzi-kolo#znanje",
  pravila: "/pravna-pozicija",
};

function Spisak({ stavke }: { stavke: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {stavke.map((s, i) => (
        <li key={i} className="flex gap-3 text-base text-kolo-text leading-normal">
          <span className="w-2 h-2 rounded-full bg-kolo-green-700 mt-2.5 shrink-0" aria-hidden="true" />
          <span>{s}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function KakoFunkcionisePage() {
  const t = await getTranslations("stranaKako");
  const locale = await getLocale();
  const broj = (n: number) => n.toLocaleString(intlTag(locale));
  // Prijavljenom posetiocu se „Pridruži se" ne nudi — nalog već ima.
  const sesija = await getServerSession(authOptions);
  const prijavljen = !!sesija?.user?.id && !sesija.user.oauthPending;

  const koraci = [1, 2, 3, 4].map((n) => ({ naslov: t(`k${n}_naslov`), opis: t(`k${n}_opis`) }));
  const daje = [1, 2, 3, 4].map((n) => ({ naslov: t(`daje_${n}_naslov`), opis: t(`daje_${n}_opis`) }));

  return (
    <div className={`${RAZMAK_BLOKOVA} pb-12`}>
      <PreusmeriStaroSidro mapa={STARA_SIDRA} />

      <ZaglavljeStrane naslov={t("naslov")} />

      {/* ── ČETIRI KORAKA ───────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="uradi">{t("koraci_naslov")}</NaslovBloka>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {koraci.map((k, i) => (
            <li key={k.naslov} className={`${KARTICA} p-5 md:p-6 flex gap-4 items-start`}>
              <span className="w-9 h-9 rounded-full bg-kolo-green-900 text-white inline-flex items-center justify-center text-base font-bold shrink-0">{i + 1}</span>
              <div className="flex flex-col gap-1.5">
                <NaslovKartice>{k.naslov}</NaslovKartice>
                <TekstKartice>{k.opis}</TekstKartice>
              </div>
            </li>
          ))}
        </ol>
        <div className={`${KARTICA} border-t-4 border-t-kolo-green-700 p-5 md:p-6 flex flex-col gap-1.5`}>
          <NaslovKartice>{t("clan_gost_naslov")}</NaslovKartice>
          <TekstKartice>{t("clan_gost_tekst")}</TekstKartice>
        </div>
      </section>

      {/* ── KAKO SE DAJE I PRIMA ────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("daje_naslov")}</NaslovBloka>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {daje.map((k) => (
            <div key={k.naslov} className={`${KARTICA} p-5 md:p-6 flex flex-col gap-1.5`}>
              <NaslovKartice>{k.naslov}</NaslovKartice>
              <TekstKartice>{k.opis}</TekstKartice>
            </div>
          ))}
        </div>
      </section>

      {/* ── POENI UKRATKO ───────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("poeni_naslov")}</NaslovBloka>
        <div className={`${KARTICA} p-5 md:p-8 max-w-[760px] w-full mx-auto flex flex-col gap-4`}>
          <Spisak
            stavke={[
              t("poeni_1"),
              <><strong className="text-kolo-green-900">{t("poeni_2_naslov")}</strong> {t("poeni_2_opis", { prvi: broj(IZNOS_PRVOG_OGLASA), uvodjenje: broj(POEN_VERIFIKOVANI) })}</>,
              <><strong className="text-kolo-green-900">{t("poeni_3_naslov")}</strong> {t("poeni_3_opis")}</>,
            ]}
          />
          <p>
            <Link href="/kako-sistem-radi" className={VEZA}>{t("poeni_veza")}</Link>
          </p>
        </div>
      </section>

      {/* ── ŠTA SE O TEBI VIDI ──────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("vidi_naslov")}</NaslovBloka>
        <div className={`${KARTICA} p-5 md:p-8 max-w-[760px] w-full mx-auto`}>
          <Spisak stavke={[t("vidi_1"), t("vidi_2"), t("vidi_3"), t("vidi_4")]} />
        </div>
      </section>

      {/* ── AKO NEŠTO POĐE NAOPAKO ──────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("naopako_naslov")}</NaslovBloka>
        <div className={`${KARTICA} p-5 md:p-8 max-w-[760px] w-full mx-auto`}>
          <Spisak stavke={[t("naopako_1"), t("naopako_2", { rok: ROK_RAZMENA_DANA }), t("naopako_3")]} />
        </div>
      </section>

      {/* ── PRAVILA SU ISTA ZA SVE ──────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("pravila_naslov")}</NaslovBloka>
        <div className={`${KARTICA} p-5 md:p-8 max-w-[760px] w-full mx-auto flex flex-col gap-3`}>
          <TekstKartice>{t("pravila_tekst", { prag: broj(PRAG_FAZE_2_POEN) })}</TekstKartice>
          <p className="flex flex-wrap gap-x-6">
            <Link href="/pravilnik" className={VEZA}>{t("pravila_akti")}</Link>
            <Link href="/kako-sistem-radi#ko-odlucuje" className={VEZA}>{t("pravila_poen")}</Link>
          </p>
        </div>
      </section>

      <ZavrsniPoziv prijavljen={prijavljen} />
    </div>
  );
}
