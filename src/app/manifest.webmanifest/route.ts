import { cookies } from "next/headers";
import { routing } from "@/i18n/routing";

/**
 * PWA manifest — ime i opis aplikacije na početnom ekranu telefona.
 *
 * Bio je statičan fajl (`public/manifest.webmanifest`) sa zakucanim srpskim
 * tekstom. Sada je ruta, jer manifest traži PREGLEDAČ korisnika i šalje kolačić
 * `NEXT_LOCALE` — pa se opis može dati na jeziku korisnika.
 *
 * (Za razliku od ovoga, OG slika se NE može lokalizovati: nju povlače pauci
 * društvenih mreža, bez kolačića. Vidi docs/i18n-ruski-plan.md.)
 */
const OPIS: Record<string, string> = {
  sr: "Zajednica ljudi koji jedni drugima pomažu",
  "sr-Cyrl": "Заједница људи који једни другима помажу",
  en: "A system of mutuality based on contribution to the community",
  ru: "Система взаимности, основанная на вкладе в сообщество",
  hr: "Sustav uzajamnosti utemeljen na doprinosu zajednici",
  hu: "A közösséghez való hozzájáruláson alapuló kölcsönösségi rendszer",
  bs: "Sistem uzajamnosti zasnovan na doprinosu zajednici",
  sk: "Systém vzájomnosti založený na príspevku pre spoločenstvo",
  mk: "Систем на заемност заснован на придонесот кон заедницата",
  de: "Eine Gemeinschaft von Menschen, die einander helfen",
  it: "Una comunità di persone che si aiutano a vicenda",
  es: "Una comunidad de personas que se ayudan unas a otras",
  fr: "Une communauté de personnes qui s’entraident",
  el: "Μια κοινότητα ανθρώπων που βοηθούν ο ένας τον άλλον",
  sl: "Skupnost ljudi, ki si med seboj pomagajo",
  cs: "Společenství lidí, kteří si navzájem pomáhají",
};

export async function GET() {
  const jar = await cookies();
  const trazen = jar.get("NEXT_LOCALE")?.value ?? routing.defaultLocale;
  const locale = routing.locales.includes(trazen as never) ? trazen : routing.defaultLocale;

  return Response.json(
    {
      name: "KOLO",
      short_name: "KOLO",
      description: OPIS[locale] ?? OPIS.sr,
      start_url: "/pocetna",
      scope: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#1b3a2b",
      lang: locale,
      icons: [
        { src: "/kolo-icon.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/kolo-icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
