/**
 * Koje oblasti tekstova (`messages/*.json`) stižu u pregledač, po delu sajta.
 *
 * `NextIntlClientProvider` upisuje svoje poruke u HTML svake strane. Dok je jedan
 * provajder nosio skoro sve oblasti, i prijava i javne strane su nosile oko 375 KB
 * tekstova unutrašnjosti i admin panela (merenje 26.12.2026,
 * `docs/brzina-sajta-2026-12-26.md`). Zato svaki deo sajta ima svoj spisak.
 *
 * 🔴 Ugnežđen provajder ZAMENJUJE poruke za svoje podstablo, ne dopunjuje ih, pa svaki
 * spisak sadrži i oblasti okvira (zaglavlje, meni, podnožje) koji stoji unutar njega.
 * 🔴 Komponenta bez svoje oblasti ispisuje ime ključa umesto teksta. Kad klijentska
 * komponenta zatraži novu oblast, dopisati je delu u kome stoji; koja i gde nedostaje
 * kaže brana `__tests__/oblasti-klijenta-izvor.test.ts`. Tekst koji čita samo server
 * (`getTranslations`) ovde ne ide.
 */

/** Korenski raspored i strane bez svog rasporeda: naslovna, `/odrzavanje`, `/uskoro`. */
const KOREN = ["common", "javneKomponente", "kolacici"] as const;

/** Javno zaglavlje i podnožje. */
const JAVNI_OKVIR = ["common", "javneKomponente", "kolacici"] as const;

/** `AppShell`: meni, zaglavlje, podnožje i prekrivači prijavljenog. */
const OKVIR_PRIJAVLJENOG = [
  "common", "drzava", "header", "javneKomponente", "kolacici", "mestoPotrebno", "nav", "pocetak",
  "pojam", "politikaPrihvati", "pozivnica", "push", "registracija", "spisak",
] as const;

const MAPA = ["gazdinstva", "sistem"] as const;
const PIJACA = ["domaca_hrana", "drzava", "lanac", "pijaca", "push", "transakcije", "vauceri", "verifikacija"] as const;
const SISTEM = ["firme", "korisnici", "nabavke", "pokazatelji_sistema", "sistem"] as const;
const ZADRUGE = ["pocetak", "sistem", "zadruge"] as const;

export const OBLASTI_KLIJENTA = {
  koren: KOREN,
  // Mapa na naslovnoj, jedini njen deo kome treba `sistem`.
  mapaNaslovne: ["common", "sistem"],
  javno: [...JAVNI_OKVIR, "cestoPage"],
  prijava: [
    ...JAVNI_OKVIR, "dobrodosli", "login", "odjavaObavestenja", "potvrdiEmail", "pozivnica",
    "registracija", "resetLozinka", "zaboravljenaLozinka",
  ],
  oauth: [...JAVNI_OKVIR, "oauthDovrsi", "registracija"],
  // Jedan spisak za celu unutrašnjost: raspored se pri prelasku sa strane na stranu ne
  // šalje ponovo, pa se ovo preuzima jednom po otvaranju sajta.
  unutrasnjost: [
    ...OKVIR_PRIJAVLJENOG,
    "bagovi", "dobrodosli", "domaca_hrana", "donacije", "doprinosOglasi", "gazdinstva", "glasanje",
    "kontakt", "korisnici", "lanac", "nabavke", "nadzor", "novcanik", "pijaca", "pocetna", "poruke",
    "postaniPokrovitelj", "pristanak", "profil", "programi", "status", "timKola", "vauceri",
    "verifikacija", "zrno",
  ],
  // Samo sadržaj admin strana; okvir oko njih dobija spisak unutrašnjosti.
  admin: ["admin", "common", "gazdinstva", "lanac", "nadzor", "postaniPokrovitelj", "status", "timKola"],
  mapaGost: [...JAVNI_OKVIR, ...MAPA],
  mapaPrijavljen: [...OKVIR_PRIJAVLJENOG, ...MAPA],
  pijacaGost: [...JAVNI_OKVIR, ...PIJACA],
  pijacaPrijavljen: [...OKVIR_PRIJAVLJENOG, ...PIJACA],
  sistemGost: [...JAVNI_OKVIR, ...SISTEM],
  sistemPrijavljen: [...OKVIR_PRIJAVLJENOG, ...SISTEM],
  zadrugeGost: [...JAVNI_OKVIR, ...ZADRUGE],
  zadrugePrijavljen: [...OKVIR_PRIJAVLJENOG, ...ZADRUGE],
} as const satisfies Record<string, readonly string[]>;

export type DeoSajta = keyof typeof OBLASTI_KLIJENTA;

/** Poruke samo onih oblasti koje dati deo sajta koristi u pregledaču. */
export function porukeZaDeo<T extends Record<string, unknown>>(poruke: T, deo: DeoSajta): Partial<T> {
  const oblasti = new Set<string>(OBLASTI_KLIJENTA[deo]);
  return Object.fromEntries(Object.entries(poruke).filter(([ns]) => oblasti.has(ns))) as Partial<T>;
}
