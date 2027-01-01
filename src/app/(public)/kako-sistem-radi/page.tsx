import { Link } from "@/i18n/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { intlTag } from "@/lib/format";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { IZNOS as IZNOS_PRVOG_OGLASA } from "@/lib/doprinos-pravila";
import { POEN_VERIFIKOVANI } from "@/lib/protokol/dokaz-stvarnosti";
import { IZNOS_DOMACA_HRANA, MIN_OGLASA_DOMACE_HRANE } from "@/lib/domaca-hrana-pravila";
import { MINIMUM_POEN_ZA_UPIS_ZRNA, procenatUpisaZaPrikaz, UKUPNO_ZRNA, vazeciPromilUpisa } from "@/lib/protokol/zrno";
import { prisma } from "@/lib/prisma";
import { PRAG_FAZE_2_POEN } from "@/lib/protokol/faza-sistema";
import {
  BLOK,
  KARTICA,
  NaslovBloka,
  NaslovKartice,
  RAZMAK_BLOKOVA,
  TekstKartice,
  UvodBloka,
  VEZA,
  ZaglavljeStrane,
} from "@/components/strana/Blok";
import ArhitekturaSistema from "../kako-funkcionise/ArhitekturaSistema";

/**
 * „POEN i ZRNO" (novi koncept sajta, A2 i P1–P8, odluke vlasnika 18.12.2026; tekst:
 * `docs/novi-koncept-sajta/tekstovi-ostalih-strana-2026-12-18.md`). Do tada je ova
 * adresa preusmeravala na poglavlje „Kako radi" strane „Kako funkcioniše".
 *
 * Kanali iz Pravilnika čl. 19 su poređani po tri toka: daješ ljudima, daješ zajednici,
 * zajednica daje onima kojima je teže. 🔴 Ne pisati „POENI se upisuju svakog dana",
 * „ne može se kupiti" ni reč „kupovina" (odluke vlasnika 16–17.12.2026). Iznosi se
 * čitaju iz pravila (pravilo 10).
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("stranaPoen");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/kako-sistem-radi",
  });
}

function Spisak({ stavke, znak = "zeleni" }: { stavke: ReactNode[]; znak?: "zeleni" | "zlatni" }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {stavke.map((s, i) => (
        <li key={i} className="flex gap-3 text-base text-kolo-text leading-normal">
          <span className={`w-2 h-2 rounded-full mt-2.5 shrink-0 ${znak === "zlatni" ? "bg-kolo-gold-600" : "bg-kolo-green-700"}`} aria-hidden="true" />
          <span>{s}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function PoenIZrnoPage() {
  const t = await getTranslations("stranaPoen");
  const locale = await getLocale();
  const broj = (n: number) => n.toLocaleString(intlTag(locale));
  const [session, kanal] = await Promise.all([
    sesija(),
    prisma.zrnoKanal.findUnique({ where: { id: "singleton" }, select: { promilUpisa: true } }),
  ]);
  const procenatUpisa = procenatUpisaZaPrikaz(vazeciPromilUpisa(kanal), intlTag(locale));
  const prijavljen = !!session?.user?.id && !session.user.oauthPending;
  const prag = broj(PRAG_FAZE_2_POEN);

  return (
    <div className={`${RAZMAK_BLOKOVA} pb-12`}>
      <ZaglavljeStrane naslov={t("naslov")} opis={t("opis")} />

      {/* ── ŠTA JE POEN ─────────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="poen">{t("sta_naslov")}</NaslovBloka>
        <UvodBloka>{t("sta_tekst")}</UvodBloka>
      </section>

      {/* ── ODAKLE POENI: TRI TOKA ──────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="kanali">{t("tokovi_naslov")}</NaslovBloka>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <div className={`${KARTICA} border-t-4 border-t-kolo-green-700 p-5 md:p-6 flex flex-col gap-2`}>
            <NaslovKartice>{t("tok1_naslov")}</NaslovKartice>
            <TekstKartice>{t("tok1_opis")}</TekstKartice>
          </div>
          <div className={`${KARTICA} border-t-4 border-t-kolo-green-700 p-5 md:p-6 flex flex-col gap-3`}>
            <NaslovKartice>{t("tok2_naslov")}</NaslovKartice>
            <TekstKartice>{t("tok2_opis")}</TekstKartice>
            <Spisak
              stavke={[
                t("tok2_oglas", { iznos: broj(IZNOS_PRVOG_OGLASA) }),
                t("tok2_ulazak", { iznos: broj(POEN_VERIFIKOVANI) }),
                t("tok2_domaca_hrana", { iznos: broj(IZNOS_DOMACA_HRANA), broj: MIN_OGLASA_DOMACE_HRANE }),
                t("tok2_zadaci"),
                t("tok2_donacija"),
                t("tok2_pokroviteljstvo"),
                <>
                  {t("tok2_osnivacki")}{" "}
                  <Link href="/osnivacki-doprinos" className="font-semibold text-kolo-green-700 hover:text-kolo-green-900">{t("tok2_osnivacki_veza")}</Link>
                </>,
              ]}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div className={`${KARTICA} border-t-4 border-t-kolo-gold-400 p-5 md:p-6 flex flex-col gap-2`}>
              <NaslovKartice>{t("tok3_naslov")}</NaslovKartice>
              <TekstKartice>{t("tok3_opis")}</TekstKartice>
            </div>
          </div>
        </div>
        {/* Šta još nije počelo (N2, vlasnik 18.12.2026): pravila u spisku ostaju u
            sadašnjem vremenu, a ova rečenica kaže da se to još ne radi. O deci se na
            sajtu kaže samo da je dečji modul u pripremi. */}
        <p className="text-base text-kolo-text leading-normal max-w-[680px] mx-auto text-left md:text-center">{t("nije_pocelo")}</p>
      </section>

      {/* ── ZRNO ────────────────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="zrno">{t("zrno_naslov")}</NaslovBloka>
        <UvodBloka>{t("zrno_uvod", { prag })}</UvodBloka>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className={`${KARTICA} p-5 md:p-6 flex flex-col gap-3`}>
            <NaslovKartice>{t("zrno_upis_naslov")}</NaslovKartice>
            <Spisak
              znak="zlatni"
              stavke={[
                t("zrno_upis_1", { min: broj(MINIMUM_POEN_ZA_UPIS_ZRNA), procenat: procenatUpisa }),
                t("zrno_upis_2", { ukupno: broj(UKUPNO_ZRNA) }),
                t("zrno_upis_3"),
                t("zrno_upis_4"),
              ]}
            />
          </div>
          <div className={`${KARTICA} p-5 md:p-6 flex flex-col gap-3`}>
            <NaslovKartice>{t("zrno_koristi_naslov")}</NaslovKartice>
            <Spisak
              znak="zlatni"
              stavke={[t("zrno_koristi_1"), t("zrno_koristi_2"), t("zrno_koristi_3"), t("zrno_koristi_4")]}
            />
          </div>
        </div>
      </section>

      {/* ── KO ODLUČUJE ─────────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="ko-odlucuje">{t("odlucuje_naslov")}</NaslovBloka>
        <UvodBloka>{t("odlucuje_tekst", { prag })}</UvodBloka>
        <p className="flex flex-wrap justify-center gap-x-6">
          <Link href="/pravna-pozicija" className={VEZA}>{t("odlucuje_pet")}</Link>
          <Link href="/pravilnik" className={VEZA}>{t("odlucuje_akti")}</Link>
        </p>
      </section>

      {/* ── KO JE KO U SISTEMU ──────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka id="ko-je-ko">{t("ko_naslov")}</NaslovBloka>
        <UvodBloka>{t("ko_uvod")}</UvodBloka>
        {/* Napomena ispod crteža („Novac ulazi samo u Fondaciju…") je deo crteža. */}
        <div className={`${KARTICA} p-5 md:p-8 flex flex-col gap-4`}>
          <ArhitekturaSistema />
          <p className="text-base text-kolo-text leading-normal max-w-[680px] mx-auto text-center">
            {t("zajednicko_dobro")}{" "}
            <Link href="/zajednicko-dobro" className={VEZA}>{t("zajednicko_dobro_veza")}</Link>
          </p>
        </div>
      </section>

      {/* ── ZAVRŠETAK ───────────────────────────────────────────────── */}
      <section className="flex flex-col items-center gap-4">
        <p className="flex flex-wrap justify-center gap-x-6">
          <Link href="/kako-funkcionise" className={VEZA}>{t("kraj_kako")}</Link>
          <Link href="/cesto-postavljena-pitanja" className={VEZA}>{t("kraj_pitanja")}</Link>
        </p>
        {!prijavljen && (
          <Link href="/registracija" className={klaseDugmeta({ varijanta: "zlatno", velicina: "lg" })}>
            {t("kraj_pridruzi")}
          </Link>
        )}
      </section>
    </div>
  );
}
