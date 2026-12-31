/**
 * Tekstovi sistemskih ekrana (pad sistema, održavanje, 404).
 *
 * NAMERNO ODVOJENO OD `next-intl`: ovi ekrani se prikazuju upravo onda kada
 * aplikacija NE radi (npr. baza je nedostupna, pa `RootLayout` pukne pre nego
 * što stigne da postavi `NextIntlClientProvider`). Zato ovde nema ni jednog
 * `useTranslations`/`getTranslations` poziva — tekst mora da postoji i kad od
 * aplikacije ne radi ništa osim React-a.
 */

/** Isti spisak kao `src/i18n/routing.ts`, uz `JEZICI_U_PRIPREMI` — kad se tamo doda jezik, dodati i ovde. */
export type EkranJezik = "sr" | "sr-Cyrl" | "en" | "ru" | "hr" | "hu" | "bs" | "sk" | "mk" | "de" | "it" | "es" | "fr" | "el" | "sl" | "cs";

export type EkranTekst = {
  oznaka: string;
  naslov: string;
  telo: string;
  dopuna: string;
  dugme: string;
  pocetna: string;
};

type Skup = Record<EkranJezik, EkranTekst>;

/**
 * Pad sistema — NEPLANIRAN prekid (greška u renderu, baza nedostupna…).
 *
 * 🔴 Tekst mora da se razlikuje od `ODRZAVANJE`. Do 2026-08-18 su oba ekrana
 * imala istu oznaku („Radovi u toku") i skoro isti naslov, pa se kvar
 * predstavljao kao planiran rad — a nije istina i čovek nema šta da čeka.
 * Ovde se kaže da je došlo do greške; „radovi u toku" ostaje samo tamo gde
 * radovi zaista teku.
 */
export const PAD_SISTEMA: Skup = {
  sr: {
    oznaka: "Greška",
    naslov: "Nešto nije u redu",
    telo: "Došlo je do greške i ovaj deo trenutno nije dostupan.",
    dopuna: "Pogledaj ponovo malo kasnije. Tvoji zapisi su bezbedni.",
    dugme: "Pokušaj ponovo",
    pocetna: "Na početnu",
  },
  "sr-Cyrl": {
    oznaka: "Грешка",
    naslov: "Нешто није у реду",
    telo: "Дошло је до грешке и овај део тренутно није доступан.",
    dopuna: "Погледај поново мало касније. Твоји записи су безбедни.",
    dugme: "Покушај поново",
    pocetna: "На почетну",
  },
  en: {
    oznaka: "Error",
    naslov: "Something went wrong",
    telo: "An error occurred and this part is temporarily unavailable.",
    dopuna: "Check back a little later. Your records are safe.",
    dugme: "Try again",
    pocetna: "Home page",
  },
  ru: {
    oznaka: "Ошибка",
    naslov: "Что-то пошло не так",
    telo: "Произошла ошибка, и этот раздел временно недоступен.",
    dopuna: "Загляни немного позже. Твои записи в безопасности.",
    dugme: "Попробовать снова",
    pocetna: "На главную",
  },
  hr: {
    oznaka: "Greška",
    naslov: "Nešto nije u redu",
    telo: "Došlo je do greške i ovaj dio trenutno nije dostupan.",
    dopuna: "Pogledaj ponovno malo kasnije. Tvoji zapisi su sigurni.",
    dugme: "Pokušaj ponovno",
    pocetna: "Na početnu",
  },
  hu: {
    oznaka: "Hiba",
    naslov: "Valami nem stimmel",
    telo: "Hiba történt, és ez a rész átmenetileg nem érhető el.",
    dopuna: "Nézz vissza kicsit később. A bejegyzéseid biztonságban vannak.",
    dugme: "Próbáld újra",
    pocetna: "A főoldalra",
  },
  bs: {
    oznaka: "Greška",
    naslov: "Nešto nije u redu",
    telo: "Došlo je do greške i ovaj dio trenutno nije dostupan.",
    dopuna: "Pogledaj ponovo malo kasnije. Tvoji zapisi su sigurni.",
    dugme: "Pokušaj ponovo",
    pocetna: "Na početnu",
  },
  sk: {
    oznaka: "Chyba",
    naslov: "Niečo nie je v poriadku",
    telo: "Nastala chyba a táto časť je momentálne nedostupná.",
    dopuna: "Pozri sa sem znova o chvíľu. Tvoje záznamy sú v bezpečí.",
    dugme: "Skúsiť znova",
    pocetna: "Na úvodnú stránku",
  },
  mk: {
    oznaka: "Грешка",
    naslov: "Нешто не е во ред",
    telo: "Дојде до грешка и овој дел моментално не е достапен.",
    dopuna: "Погледни повторно малку подоцна. Твоите записи се безбедни.",
    dugme: "Обиди се повторно",
    pocetna: "На почетната",
  },
  de: {
    oznaka: "Fehler",
    naslov: "Etwas stimmt nicht",
    telo: "Es ist ein Fehler aufgetreten, und dieser Teil ist zurzeit nicht verfügbar.",
    dopuna: "Schau etwas später noch einmal vorbei. Deine Einträge sind sicher.",
    dugme: "Noch einmal versuchen",
    pocetna: "Zur Startseite",
  },
  it: {
    oznaka: "Errore",
    naslov: "Qualcosa non va",
    telo: "Si è verificato un errore e questa parte non è al momento disponibile.",
    dopuna: "Torna a guardare tra poco. Le tue annotazioni sono al sicuro.",
    dugme: "Riprova",
    pocetna: "Alla pagina iniziale",
  },
  es: {
    oznaka: "Error",
    naslov: "Algo no va bien",
    telo: "Se ha producido un error y esta parte no está disponible en este momento.",
    dopuna: "Vuelve a mirar un poco más tarde. Tus anotaciones están a salvo.",
    dugme: "Volver a intentarlo",
    pocetna: "Ir al inicio",
  },
  fr: {
    oznaka: "Erreur",
    naslov: "Quelque chose ne va pas",
    telo: "Une erreur s’est produite et cette partie est momentanément indisponible.",
    dopuna: "Reviens un peu plus tard. Tes données sont en sécurité.",
    dugme: "Réessayer",
    pocetna: "À l’accueil",
  },
  el: {
    oznaka: "Σφάλμα",
    naslov: "Κάτι δεν πάει καλά",
    telo: "Παρουσιάστηκε σφάλμα και αυτό το μέρος δεν είναι διαθέσιμο προς το παρόν.",
    dopuna: "Δες ξανά λίγο αργότερα. Οι εγγραφές σου είναι ασφαλείς.",
    dugme: "Δοκίμασε ξανά",
    pocetna: "Στην αρχική",
  },
  sl: {
    oznaka: "Napaka",
    naslov: "Nekaj ni v redu",
    telo: "Prišlo je do napake in ta del trenutno ni na voljo.",
    dopuna: "Poglej znova malo pozneje. Tvoji zapisi so varni.",
    dugme: "Poskusi znova",
    pocetna: "Domov",
  },
  cs: {
    oznaka: "Chyba",
    naslov: "Něco není v pořádku",
    telo: "Došlo k chybě a tato část je momentálně nedostupná.",
    dopuna: "Podívej se sem znovu o něco později. Tvoje záznamy jsou v bezpečí.",
    dugme: "Zkusit znovu",
    pocetna: "Na úvodní stránku",
  },
};

/**
 * Planirano održavanje — uključuje se ručno (env `ODRZAVANJE`).
 *
 * `dugme` je prazno namerno: ovaj ekran je serverska stranica, nema `reset()`
 * granice greške da se zakači na dugme. „Na početnu" ionako radi kao osvežavanje
 * — ponovo traži stranicu i propušta korisnika čim se održavanje isključi.
 */
export const ODRZAVANJE: Skup = {
  sr: {
    oznaka: "Radovi u toku",
    naslov: "Radovi na sistemu su u toku",
    telo: "Trenutno radimo na implementaciji i unapređenju KOLO sistema, pa platforma nakratko nije dostupna.",
    dopuna: "Pogledaj ponovo malo kasnije. Tvoji zapisi su bezbedni.",
    dugme: "",
    pocetna: "Na početnu",
  },
  "sr-Cyrl": {
    oznaka: "Радови у току",
    naslov: "Радови на систему су у току",
    telo: "Тренутно радимо на имплементацији и унапређењу КОЛО система, па платформа накратко није доступна.",
    dopuna: "Погледај поново мало касније. Твоји записи су безбедни.",
    dugme: "",
    pocetna: "На почетну",
  },
  en: {
    oznaka: "Work in progress",
    naslov: "The system is under maintenance",
    telo: "We are implementing and improving the KOLO system, so the platform is briefly unavailable.",
    dopuna: "Check back a little later. Your records are safe.",
    dugme: "",
    pocetna: "Home page",
  },
  ru: {
    oznaka: "Идут работы",
    naslov: "Ведутся технические работы",
    telo: "Сейчас мы внедряем и улучшаем систему KOLO, поэтому платформа ненадолго недоступна.",
    dopuna: "Загляни немного позже. Твои записи в безопасности.",
    dugme: "",
    pocetna: "На главную",
  },
  hr: {
    oznaka: "Radovi u tijeku",
    naslov: "Radovi na sustavu su u tijeku",
    telo: "Trenutno radimo na implementaciji i poboljšanju KOLO sustava, pa platforma nakratko nije dostupna.",
    dopuna: "Pogledaj ponovno malo kasnije. Tvoji zapisi su sigurni.",
    dugme: "",
    pocetna: "Na početnu",
  },
  hu: {
    oznaka: "Munkálatok folyamatban",
    naslov: "Karbantartás folyik a rendszeren",
    telo: "Éppen a KOLO rendszert vezetjük be és fejlesztjük, ezért a platform rövid ideig nem érhető el.",
    dopuna: "Nézz vissza kicsit később. A bejegyzéseid biztonságban vannak.",
    dugme: "",
    pocetna: "A főoldalra",
  },
  bs: {
    oznaka: "Radovi u toku",
    naslov: "Radovi na sistemu su u toku",
    telo: "Trenutno radimo na implementaciji i unapređenju KOLO sistema, pa platforma nakratko nije dostupna.",
    dopuna: "Pogledaj ponovo malo kasnije. Tvoji zapisi su sigurni.",
    dugme: "",
    pocetna: "Na početnu",
  },
  sk: {
    oznaka: "Prebiehajú práce",
    naslov: "Na systéme prebiehajú práce",
    telo: "Práve zavádzame a vylepšujeme systém KOLO, preto je platforma nakrátko nedostupná.",
    dopuna: "Pozri sa sem znova o chvíľu. Tvoje záznamy sú v bezpečí.",
    dugme: "",
    pocetna: "Na úvodnú stránku",
  },
  mk: {
    oznaka: "Работите се во тек",
    naslov: "Се работи на системот",
    telo: "Моментално го воведуваме и подобруваме системот KOLO, па платформата накратко не е достапна.",
    dopuna: "Погледни повторно малку подоцна. Твоите записи се безбедни.",
    dugme: "",
    pocetna: "На почетната",
  },
  de: {
    oznaka: "Arbeiten laufen",
    naslov: "Am System wird gearbeitet",
    telo: "Wir bauen das KOLO-System gerade aus und verbessern es, deshalb ist die Plattform kurz nicht verfügbar.",
    dopuna: "Schau etwas später noch einmal vorbei. Deine Einträge sind sicher.",
    dugme: "",
    pocetna: "Zur Startseite",
  },
  it: {
    oznaka: "Lavori in corso",
    naslov: "Sono in corso lavori sul sistema",
    telo: "Stiamo realizzando e migliorando il sistema KOLO, perciò la piattaforma non è disponibile per un breve periodo.",
    dopuna: "Torna a guardare tra poco. Le tue annotazioni sono al sicuro.",
    dugme: "",
    pocetna: "Alla pagina iniziale",
  },
  es: {
    oznaka: "Trabajos en curso",
    naslov: "Estamos trabajando en el sistema",
    telo: "Estamos mejorando el sistema KOLO, por lo que la plataforma no está disponible durante un breve tiempo.",
    dopuna: "Vuelve a mirar un poco más tarde. Tus anotaciones están a salvo.",
    dugme: "",
    pocetna: "Ir al inicio",
  },
  fr: {
    oznaka: "Travaux en cours",
    naslov: "Le système est en maintenance",
    telo: "Nous mettons en place et améliorons le système KOLO, la plateforme est donc brièvement indisponible.",
    dopuna: "Reviens un peu plus tard. Tes données sont en sécurité.",
    dugme: "",
    pocetna: "À l’accueil",
  },
  el: {
    oznaka: "Εργασίες σε εξέλιξη",
    naslov: "Γίνονται εργασίες στο σύστημα",
    telo: "Αυτή τη στιγμή εφαρμόζουμε και βελτιώνουμε το σύστημα KOLO, γι’ αυτό η πλατφόρμα δεν είναι διαθέσιμη για λίγο.",
    dopuna: "Δες ξανά λίγο αργότερα. Οι εγγραφές σου είναι ασφαλείς.",
    dugme: "",
    pocetna: "Στην αρχική",
  },
  sl: {
    oznaka: "Dela v teku",
    naslov: "Na sistemu potekajo dela",
    telo: "Trenutno uvajamo in izboljšujemo sistem KOLO, zato platforma za kratek čas ni na voljo.",
    dopuna: "Poglej znova malo pozneje. Tvoji zapisi so varni.",
    dugme: "",
    pocetna: "Domov",
  },
  cs: {
    oznaka: "Probíhají práce",
    naslov: "Na systému probíhají práce",
    telo: "Právě zavádíme a vylepšujeme systém KOLO, proto je platforma nakrátko nedostupná.",
    dopuna: "Podívej se sem znovu o něco později. Tvoje záznamy jsou v bezpečí.",
    dugme: "",
    pocetna: "Na úvodní stránku",
  },
};

/** 404 — stranica ne postoji. Nije pad sistema, pa i poruka mora da bude druga. */
export const NEMA_STRANICE: Skup = {
  sr: {
    oznaka: "Greška 404",
    naslov: "Ova stranica ne postoji",
    telo: "Adresa je možda promenjena.",
    dopuna: "Sistem radi normalno. Vrati se na početnu i nastavi odatle.",
    dugme: "",
    pocetna: "Na početnu",
  },
  "sr-Cyrl": {
    oznaka: "Грешка 404",
    naslov: "Ова страница не постоји",
    telo: "Адреса је можда промењена.",
    dopuna: "Систем ради нормално. Врати се на почетну и настави одатле.",
    dugme: "",
    pocetna: "На почетну",
  },
  en: {
    oznaka: "Error 404",
    naslov: "This page does not exist",
    telo: "The address may have changed.",
    dopuna: "The system is running normally. Go back to the home page and continue from there.",
    dugme: "",
    pocetna: "Home page",
  },
  ru: {
    oznaka: "Ошибка 404",
    naslov: "Этой страницы не существует",
    telo: "Возможно, адрес изменился.",
    dopuna: "Система работает нормально. Вернись на главную и продолжи оттуда.",
    dugme: "",
    pocetna: "На главную",
  },
  hr: {
    oznaka: "Pogreška 404",
    naslov: "Ova stranica ne postoji",
    telo: "Adresa je možda promijenjena.",
    dopuna: "Sustav radi normalno. Vrati se na početnu i nastavi odatle.",
    dugme: "",
    pocetna: "Na početnu",
  },
  hu: {
    oznaka: "404-es hiba",
    naslov: "Ez az oldal nem létezik",
    telo: "Lehet, hogy a cím megváltozott.",
    dopuna: "A rendszer rendben működik. Térj vissza a főoldalra, és onnan folytasd.",
    dugme: "",
    pocetna: "A főoldalra",
  },
  bs: {
    oznaka: "Greška 404",
    naslov: "Ova stranica ne postoji",
    telo: "Adresa je možda promijenjena.",
    dopuna: "Sistem radi normalno. Vrati se na početnu i nastavi odatle.",
    dugme: "",
    pocetna: "Na početnu",
  },
  sk: {
    oznaka: "Chyba 404",
    naslov: "Táto stránka neexistuje",
    telo: "Adresa sa možno zmenila.",
    dopuna: "Systém funguje normálne. Vráť sa na úvodnú stránku a pokračuj odtiaľ.",
    dugme: "",
    pocetna: "Na úvodnú stránku",
  },
  mk: {
    oznaka: "Грешка 404",
    naslov: "Оваа страница не постои",
    telo: "Адресата можеби е променета.",
    dopuna: "Системот работи нормално. Врати се на почетната и продолжи оттаму.",
    dugme: "",
    pocetna: "На почетната",
  },
  de: {
    oznaka: "Fehler 404",
    naslov: "Diese Seite gibt es nicht",
    telo: "Die Adresse hat sich vielleicht geändert.",
    dopuna: "Das System läuft normal. Geh zurück zur Startseite und mach von dort weiter.",
    dugme: "",
    pocetna: "Zur Startseite",
  },
  it: {
    oznaka: "Errore 404",
    naslov: "Questa pagina non esiste",
    telo: "Forse l’indirizzo è cambiato.",
    dopuna: "Il sistema funziona normalmente. Torna alla pagina iniziale e continua da lì.",
    dugme: "",
    pocetna: "Alla pagina iniziale",
  },
  es: {
    oznaka: "Error 404",
    naslov: "Esta página no existe",
    telo: "Puede que la dirección haya cambiado.",
    dopuna: "El sistema funciona con normalidad. Vuelve al inicio y continúa desde allí.",
    dugme: "",
    pocetna: "Ir al inicio",
  },
  fr: {
    oznaka: "Erreur 404",
    naslov: "Cette page n’existe pas",
    telo: "L’adresse a peut-être changé.",
    dopuna: "Le système fonctionne normalement. Reviens à l’accueil et continue à partir de là.",
    dugme: "",
    pocetna: "À l’accueil",
  },
  el: {
    oznaka: "Σφάλμα 404",
    naslov: "Αυτή η σελίδα δεν υπάρχει",
    telo: "Η διεύθυνση ίσως έχει αλλάξει.",
    dopuna: "Το σύστημα λειτουργεί κανονικά. Γύρισε στην αρχική και συνέχισε από εκεί.",
    dugme: "",
    pocetna: "Στην αρχική",
  },
  sl: {
    oznaka: "Napaka 404",
    naslov: "Ta stran ne obstaja",
    telo: "Naslov se je morda spremenil.",
    dopuna: "Sistem deluje normalno. Vrni se domov in nadaljuj od tam.",
    dugme: "",
    pocetna: "Domov",
  },
  cs: {
    oznaka: "Chyba 404",
    naslov: "Tato stránka neexistuje",
    telo: "Adresa se možná změnila.",
    dopuna: "Systém funguje normálně. Vrať se na úvodní stránku a pokračuj odtud.",
    dugme: "",
    pocetna: "Na úvodní stránku",
  },
};

export const JEZICI: EkranJezik[] = ["sr", "sr-Cyrl", "en", "ru", "hr", "hu", "bs", "sk", "mk", "de", "it", "es", "fr", "el", "sl", "cs"];

/** Tekst ekrana je spreman, a jezik još nije uključen u `routing.ts` (čeka `messages/<kod>.json`). */
export const JEZICI_U_PRIPREMI: EkranJezik[] = [];

export function normalizujJezik(vrednost: string | undefined | null): EkranJezik {
  return JEZICI.includes(vrednost as EkranJezik) ? (vrednost as EkranJezik) : "sr";
}

/**
 * Jezik iz `NEXT_LOCALE` kolačića — čita se direktno iz `document.cookie` jer
 * `next-intl` provider na ovim ekranima ne postoji. Van pretraživača vraća "sr".
 */
export function jezikIzKolacica(): EkranJezik {
  if (typeof document === "undefined") return "sr";
  const par = document.cookie
    .split("; ")
    .find((c) => c.startsWith("NEXT_LOCALE="));
  return normalizujJezik(par?.slice("NEXT_LOCALE=".length));
}

/** `lang` atribut za `<html>` na ekranima koji sami renderuju dokument. */
export function htmlLang(jezik: EkranJezik): string {
  if (jezik === "en") return "en";
  if (jezik === "ru") return "ru";
  if (jezik === "hr") return "hr";
  if (jezik === "hu") return "hu";
  if (jezik === "bs") return "bs";
  if (jezik === "sk") return "sk";
  if (jezik === "mk") return "mk";
  if (jezik === "el") return "el";
  if (jezik === "de") return "de";
  if (jezik === "it") return "it";
  if (jezik === "es") return "es";
  if (jezik === "fr") return "fr";
  if (jezik === "sl") return "sl";
  if (jezik === "cs") return "cs";
  return "sr";
}
