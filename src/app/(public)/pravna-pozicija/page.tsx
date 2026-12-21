import { Link } from "@/i18n/navigation";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getTranslations } from "next-intl/server";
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

/**
 * „Šta se u Kolu ne menja" (novi koncept sajta, A4 i S1–S5, odluke vlasnika
 * 18.12.2026; tekst: `docs/novi-koncept-sajta/tekstovi-ostalih-strana-2026-12-18.md`).
 * Adresa `/pravna-pozicija` ostaje. Stvari su one iz doktrine (odeljak 2), za sada
 * četiri: peta, o deci, vraća se kad dečji modul počne. Dugi pravni tekst (zakon po
 * zakon) je izašao sa sajta (vlasnik 18.12.2026: „izbaci dugački pravni tekst").
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("stranaPetStvari");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/pravna-pozicija",
  });
}

export default async function PetStvariPage() {
  const t = await getTranslations("stranaPetStvari");
  const stvari = [1, 2, 3, 4].map((n) => ({ naslov: t(`s${n}_naslov`), opis: t(`s${n}_opis`) }));
  const akti = [
    { href: "/pravilnik/kolo-sistem", label: t("gde_pravilnik") },
    { href: "/statut", label: t("gde_statut") },
    { href: "/privatnost", label: t("gde_privatnost") },
    { href: "/pravilnik", label: t("gde_svi") },
  ];

  return (
    <div className={`${RAZMAK_BLOKOVA} pb-12`}>
      <ZaglavljeStrane naslov={t("naslov")} opis={t("opis")} />

      {/* ── ČETIRI STVARI ──────────────────────────────────────────────── */}
      <ol className="flex flex-col gap-4 max-w-[760px] w-full mx-auto">
        {stvari.map((s, i) => (
          <li key={s.naslov} className={`${KARTICA} p-5 md:p-6 flex gap-4 items-start`}>
            <span className="w-9 h-9 rounded-full bg-kolo-green-900 text-white inline-flex items-center justify-center text-base font-bold shrink-0">{i + 1}</span>
            <div className="flex flex-col gap-1.5">
              <NaslovKartice>{s.naslov}</NaslovKartice>
              <TekstKartice>{s.opis}</TekstKartice>
            </div>
          </li>
        ))}
      </ol>

      {/* ── LICENCE ─────────────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("licence_naslov")}</NaslovBloka>
        <UvodBloka>{t("licence_tekst")}</UvodBloka>
        <p className="text-center">
          <Link href="/zajednicko-dobro" className={VEZA}>{t("licence_veza")}</Link>
        </p>
      </section>

      {/* ── OSTALA PRAVILA ──────────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("ostala_naslov")}</NaslovBloka>
        <UvodBloka>{t("ostala_tekst")}</UvodBloka>
        <p className="text-center">
          <Link href="/kako-sistem-radi#ko-odlucuje" className={VEZA}>{t("ostala_veza")}</Link>
        </p>
      </section>

      {/* ── GDE PIŠE DETALJNO ───────────────────────────────────────── */}
      <section className={BLOK}>
        <NaslovBloka>{t("gde_naslov")}</NaslovBloka>
        <UvodBloka>{t("gde_tekst")}</UvodBloka>
        <p className="flex flex-wrap justify-center gap-x-6 gap-y-1">
          {akti.map((a) => (
            <Link key={a.href} href={a.href} className={VEZA}>{a.label} →</Link>
          ))}
        </p>
      </section>
    </div>
  );
}
