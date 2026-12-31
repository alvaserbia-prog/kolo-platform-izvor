import { promises as fs } from "fs";
import path from "path";

const BAZA = path.join(process.cwd(), "dokumentacija 4.1");

/**
 * 🔴 Akti postoje SAMO na srpskom (koren foldera) i engleskom (`en/`). Odluka vlasnika
 * 23.12.2026, stalno pravilo: na ostale jezike se prevodi samo sajt. Zato se nov jezik
 * sajta ovde NE dopisuje; dovoljno je da postoji u `src/i18n/routing.ts`.
 *
 * Čitaocima ovih jezika prikazuje se srpski original, jer ga razumeju. Svi ostali, i
 * svaki budući jezik, dobijaju engleski prevod. Ćirilica se izvodi transliteracijom u
 * prikazu (CirilicaProvider), iz istog fajla.
 */
const CITAJU_SRPSKI = new Set(["sr", "sr-Cyrl", "hr", "bs", "mk"]);

/**
 * Jedna rečenica na jeziku čitaoca, na vrhu akta: bez nje bi tekst na drugom jeziku
 * izgledao kao greška na sajtu. Jezik bez svoje rečenice dobija englesku.
 */
const NAPOMENA_O_JEZIKU: Record<string, string> = {
  en: "> **The acts are available in Serbian and English.** The English translation is shown below. The Serbian original is legally binding.",
  hr: "> **Akti su dostupni na srpskom i engleskom jeziku.** Niže je srpski izvornik, koji je pravno obvezujući.",
  bs: "> **Akti su dostupni na srpskom i engleskom jeziku.** Ispod je srpski original, koji je pravno obavezujući.",
  ru: "> **Акты доступны на сербском и английском языках.** Ниже приведён английский перевод. Юридически обязывающим является сербский оригинал.",
  hu: "> **Az aktusok szerb és angol nyelven érhetők el.** Alább az angol fordítás olvasható. Jogilag a szerb eredeti a kötelező.",
  sk: "> **Akty sú dostupné v srbčine a angličtine.** Nižšie je anglický preklad. Právne záväzný je srbský originál.",
  de: "> **Die Akte sind auf Serbisch und Englisch verfügbar.** Unten steht die englische Übersetzung. Rechtlich verbindlich ist das serbische Original.",
  it: "> **Gli atti sono disponibili in serbo e in inglese.** Qui sotto trovi la traduzione inglese. Giuridicamente vincolante è l’originale serbo.",
  es: "> **Los documentos están disponibles en serbio y en inglés.** A continuación se muestra la traducción al inglés. El original en serbio es el jurídicamente vinculante.",
  fr: "> **Les actes sont disponibles en serbe et en anglais.** La traduction anglaise est affichée ci-dessous. L’original serbe est juridiquement contraignant.",
  el: "> **Οι πράξεις είναι διαθέσιμες στα σερβικά και στα αγγλικά.** Πιο κάτω εμφανίζεται η αγγλική μετάφραση. Νομικά δεσμευτικό είναι το σερβικό πρωτότυπο.",
  sl: "> **Akti so na voljo v srbščini in angleščini.** Spodaj je angleški prevod. Pravno zavezujoč je srbski izvirnik.",
  cs: "> **Akty jsou dostupné v srbštině a angličtině.** Níže je anglický překlad. Právně závazný je srbský originál.",
  mk: "> **Актите се достапни на српски и на англиски јазик.** Подолу е српскиот оригинал, кој е правно обврзувачки.",
};

/** Ide umesto gornje kad engleski prevod akta nedostaje, pa se prikazuje srpski original. */
const NAPOMENA_BEZ_PREVODA =
  "> **Translation not yet published.** The translation of this version of the act has not been published yet, so the Serbian original is shown below. The Serbian original is in any case the legally binding version.";

/**
 * Učitava pravni markdown dokument za dati jezik sajta.
 *
 * Stranica nikad ne puca: kad engleski prevod nedostaje, ide srpski original, ali
 * obeležen na vrhu i zabeležen u logu (pad bi značio 500 na javnoj pravnoj stranici).
 */
export async function ucitajPravniDokument(file: string, locale: string): Promise<string> {
  if (CITAJU_SRPSKI.has(locale)) {
    const original = await fs.readFile(path.join(BAZA, file), "utf-8");
    const napomena = NAPOMENA_O_JEZIKU[locale];
    return napomena ? `${napomena}\n\n${original}` : original;
  }

  let prevod: string;
  try {
    prevod = await fs.readFile(path.join(BAZA, "en", file), "utf-8");
  } catch {
    console.warn(`[pravni-dokument] nedostaje prevod en/${file} — serviran srpski original`);
    const original = await fs.readFile(path.join(BAZA, file), "utf-8");
    return `${NAPOMENA_BEZ_PREVODA}\n\n${original}`;
  }
  // Engleski prevod već na vrhu nosi napomenu da je merodavan srpski original.
  if (locale === "en") return prevod;
  return `${NAPOMENA_O_JEZIKU[locale] ?? NAPOMENA_O_JEZIKU.en}\n\n${prevod}`;
}
