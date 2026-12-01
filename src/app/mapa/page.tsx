import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { gazdinstvaZaMapu } from "@/lib/protokol/gazdinstvo";
import { pokroviteljiZaMapu, mestaPredajeZaMapu } from "@/lib/protokol/upis-pokrovitelja";
import { sastaviTacke } from "@/lib/mapa-pravila";
import MapeKola from "@/components/MapeKola";
import { prisma } from "@/lib/prisma";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { mestaZaMapu } from "@/lib/mapa-korisnika-pravila";
import NaslovStranice from "@/components/ui/NaslovStranice";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mapa");
  return { title: `${t("naslov")} — KOLO`, description: t("meta_opis") };
}

/**
 * Mapa — jedna mapa gazdinstava i pokrovitelja (Pravilnik o gazdinstvima čl. 19;
 * donacije čl. 26 st. 2), sa sopstvenim mestom u meniju odmah ispod Pijace i
 * Vaučera (odluka vlasnika 20.10.2026). Spisak gazdinstava i prijava ostaju na
 * `/gazdinstva`, koja mapu više ne ponavlja.
 *
 * Maloletni nalog se vraća na početnu iz istog razloga kao kod gazdinstava:
 * kartice vode na oglase i vaučere punoletnih.
 */
export default async function MapaPage({ searchParams }: { searchParams: Promise<{ prikaz?: string }> }) {
  const session = await sesija();
  if (session?.user.maloletan) redirect("/pocetna");
  const t = await getTranslations("mapa");
  const tg = await getTranslations("gazdinstva");
  // Natpisi dugmadi su isti kao na naslovnoj; namespace `landing` se ne šalje
  // pregledaču, pa tekst ide sa servera.
  const tl = await getTranslations("landing");
  const { prikaz } = await searchParams;

  // Pokrovitelj na adresi iz upisa dok je upisan, a pokrovitelj dobrima i na
  // mestima predaje dok ima vaučere koji važe (donacije čl. 18 st. 4, set 5.1.2).
  // Mapa korisnika (odluka vlasnika 01.12.2026): samo zbir po mestu živih punoletnih
  // naloga, sabran na serveru — pregledaču ne ide nijedan red po licu.
  const [gazdinstva, pokrovitelji, mestaPredaje, ljudi] = await Promise.all([
    gazdinstvaZaMapu(), pokroviteljiZaMapu(), mestaPredajeZaMapu(),
    prisma.user.findMany({ where: { ...USLOV_CLANA_U_SPISKU, maloletan: false }, select: { location: true } }),
  ]);

  return (
    <div className="max-w-siroka mx-auto w-full pb-16 space-y-4">
      <NaslovStranice naslov={t("naslov")} opis={t("uvod")} />
      {/* Stranica otvara firme i gazdinstva (na nju vode veze sa naslovne, Vaučera i
          gazdinstava); `?prikaz=korisnici` otvara mapu korisnika. */}
      <MapeKola
        mesta={mestaZaMapu(ljudi).mesta}
        tacke={sastaviTacke(gazdinstva, [...pokrovitelji, ...mestaPredaje])}
        pocetni={prikaz === "korisnici" ? "KORISNICI" : "GAZDINSTVA"}
        filterFirmi
        prijavljen={!!session}
        tekst={{
          oznaka: tl("mape_oznaka"),
          korisnici: tl("mape_gde_smo"),
          firme: tl("mape_gazdinstva_firme"),
          korisniciOpis: tl("mape_gde_smo_opis"),
          firmeOpis: tl("mape_gazdinstva_opis"),
        }}
      />
      <p className="text-xs text-kolo-muted">{tg("mapa_napomena")}</p>
      <p className="text-sm">
        <Link href="/gazdinstva" className="font-medium text-kolo-green-700 hover:underline">
          {t("link_gazdinstva")}
        </Link>
      </p>
    </div>
  );
}
