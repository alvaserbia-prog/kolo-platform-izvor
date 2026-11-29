/**
 * Pravila ulaza (prijava, registracija, Google) — ČISTE funkcije, bez Prisme i
 * bez pretraživača. Uvoze ih proxy, obrasci za prijavu i registraciju i
 * `/oauth/dovrsi`, pa svi isto čitaju odredište i grešku.
 */

/**
 * Koliko dugo proxy smatra token svežim (vreme od poslednjeg čitanja naloga iz
 * baze, `token.osvezenoAt`).
 *
 * 🔴 Ne sme biti duže od `OSVEZI_INTERVAL_MS` u `src/lib/auth.ts`. Proxy ne čita
 * bazu, pa prijavljen nalog sa ulazne stranice šalje dalje samo dok mu je token
 * svež: tada ni stranica na koju ga šalje ne čita bazu iznova i prihvata isti
 * token. Stariji token (nalog je možda u međuvremenu obrisan ili isključen)
 * prolazi do obrasca, pa ne nastaje kružno preusmeravanje. Brana:
 * `__tests__/prijava-pravila.test.ts`.
 */
export const SVEZ_TOKEN_MS = 5 * 60 * 1000;

export function tokenJeSvez(osvezenoAt: unknown, sada = Date.now()): boolean {
  return typeof osvezenoAt === "number" && sada - osvezenoAt >= 0 && sada - osvezenoAt <= SVEZ_TOKEN_MS;
}

/**
 * Ugrađeni pregledač Instagrama i Facebook-a. Google u njemu prijavu često
 * odbija ili je usred toka prebaci u Chrome/Safari, pa kolačić stanja ostane u
 * prvom pregledaču („State cookie was missing").
 */
export function jeUgradjeniPregledac(userAgent: string | null | undefined): boolean {
  return !!userAgent && /Instagram|FBAN|FBAV|FB_IAB/.test(userAgent);
}

/**
 * Greške NextAuth-a koje nastaju u samom toku Google prijave (povratak sa
 * Google-a, kolačić stanja). `AccessDenied` (nalog nije aktivan) i ostale ovde
 * nisu: savet da se stranica otvori u drugom pregledaču tu ne pomaže.
 */
const GRESKE_OAUTH_TOKA = new Set(["OAuthSignin", "OAuthCallback", "Callback", "OAuthCreateAccount"]);

export function jeGreskaOAuthToka(kod: string | null | undefined): boolean {
  return !!kod && GRESKE_OAUTH_TOKA.has(kod);
}

/** Ulazne stranice: sa njih se prijavljen nalog vraća dalje, i one nisu odredište. */
export const ULAZNE_RUTE = ["/login", "/registracija"];

const naPutanji = (putanja: string, rute: string[]) =>
  rute.some((r) => putanja === r || putanja.startsWith(r + "/"));

export function jeUlaznaRuta(putanja: string): boolean {
  return naPutanji(putanja, ULAZNE_RUTE);
}

/**
 * Odredište iz `callbackUrl`, svedeno na putanju unutar sajta — ili `null` kad
 * odredišta nema.
 *
 *  - Pun URL (NextAuth ga posle neuspele Google prijave šalje kao
 *    `https://ekolo.rs/oauth/dovrsi`) svodi se na putanju; tuđi domen time
 *    postaje putanja na našem, pa preusmeravanje van sajta nije moguće.
 *  - `/oauth/dovrsi` nije odredište nego korak Google prijave: ko se posle
 *    greške prijavi mejlom, ne sme da završi tamo (i odatle na `/sistem`). Ako
 *    nosi sopstveno odredište (`?callbackUrl=/doniraj`), ono se zadržava.
 *  - Početna strana sajta (`/`) je podrazumevano odredište NextAuth-a kad
 *    kolačića nema — ne znači ništa.
 *  - Ulazne stranice nisu odredište (inače bi prijava vodila nazad na prijavu).
 */
export function ocistiOdrediste(callbackUrl: string | null | undefined, dubina = 0): string | null {
  if (!callbackUrl || dubina > 2) return null;
  // Prima se putanja sajta („/…", ne „//…" ni „/\…") ili pun http(s) URL.
  const relativna = callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") && !callbackUrl.startsWith("/\\");
  if (!relativna && !/^https?:\/\//i.test(callbackUrl)) return null;
  let u: URL;
  try {
    // Baza služi samo da se razreši putanja; od punog URL-a ostaje putanja.
    u = new URL(callbackUrl, "http://kolo.invalid");
  } catch {
    return null;
  }
  const putanja = u.pathname;
  if (putanja === "/oauth" || putanja.startsWith("/oauth/")) {
    return ocistiOdrediste(u.searchParams.get("callbackUrl"), dubina + 1);
  }
  if (putanja === "/" || jeUlaznaRuta(putanja)) return null;
  return putanja + u.search + u.hash;
}
