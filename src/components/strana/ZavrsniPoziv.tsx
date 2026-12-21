import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { klaseDugmeta } from "@/components/ui/Dugme";

/** Sekundarno dugme na tamnozelenoj podlozi — `Dugme` nema tamnu varijantu. */
export const DUGME_NA_TAMNOM =
  "inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-kontrola border border-white/40 text-base font-semibold text-white hover:bg-white/10 transition-colors";

/** „Želim da me neko nazove": gost prvo otvara nalog, pa ostavlja broj (`/kontaktiraj-nas`). */
export const NAZOVI = `/registracija?callbackUrl=${encodeURIComponent("/kontaktiraj-nas")}`;

/**
 * Završni blok „Ima mesta i za tebe" — isti na početnoj, na „Kako funkcioniše" i na
 * „O nama" (novi koncept sajta, 18.12.2026). Prijavljenom se dugmad za pridruživanje
 * ne nude: nalog već ima.
 */
export default async function ZavrsniPoziv({ prijavljen = false }: { prijavljen?: boolean }) {
  const t = await getTranslations("landing");
  return (
    <section className="bg-kolo-green-700 rounded-kartica p-6 md:p-10 text-center text-white">
      <h2 className="text-2xl md:text-3xl font-bold mb-3 tracking-tight">{t("cta_naslov")}</h2>
      <p className="text-white/90 text-sm md:text-base mb-7 max-w-xl mx-auto leading-relaxed">{t("cta_opis")}</p>
      {!prijavljen && (
        // Na telefonu dugmad idu u punu širinu, da palac ne promaši.
        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link href="/registracija" className={`${klaseDugmeta({ varijanta: "zlatno", velicina: "lg" })} w-full sm:w-auto`}>
            {t("cta_priduzi")}
          </Link>
          <Link href={NAZOVI} className={`${DUGME_NA_TAMNOM} w-full sm:w-auto`}>
            {t("nazove")}
          </Link>
        </div>
      )}
      <p className="mt-5">
        <Link href="/cesto-postavljena-pitanja" className="text-sm text-white/80 hover:text-white underline underline-offset-4 transition-colors">
          {t("faq_tease_cta")}
        </Link>
      </p>
    </section>
  );
}
