import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { jeAdmin, jeZadruzniAdmin } from "@/lib/dozvole";
import { ocistiOdrediste, tokenJeSvez } from "@/lib/prijava-pravila";

/**
 * Stranice koje nose JEDNOKRATNI TOKEN u putanji i moraju da rade BEZ prijave.
 *
 * 🔴 Ovo nije popuštanje nego ispravka: sve tri stranice su i napravljene za
 * čoveka koji u tom trenutku nije prijavljen — roditelja koji tek dobija poruku o
 * detetu, dete koje otvara poštu na tuđem telefonu, primaoca koji hoće da se
 * odjavi. Dok su bile van ovog spiska, proxy ih je slao na `/login` pre nego što
 * se stranica iscrta, pa su:
 *  - „Ovo nije moje dete" i „Obriši nalog" (Pravilnik o učešću dece čl. 10 st. 4)
 *    bili nedostupni upravo osobi kojoj su namenjeni — onome ko nije član a čiju
 *    je adresu dete pogrešno unelo;
 *  - uputstvo „Ako još niste na KOLU" stajalo na stranici koju neregistrovan
 *    roditelj nikad nije video;
 *  - potvrda imejl adrese deteta padala u najčešćem slučaju (pošta se otvara na
 *    uređaju na kome nalog nije prijavljen).
 *
 * Pristup ostaje zatvoren tamo gde treba: sam token je dokaz da čovek drži poruku,
 * a radnje koje traže nalog (preuzimanje deteta) proveravaju sesiju u SVOJOJ ruti,
 * ne u proxy-ju — `POST /api/deca/poziv/[token]` vraća 401 za `preuzmi`, a
 * propušta `odbij` i `obrisi`.
 *
 * Sve tri su uz to `noindex` (v. `app/(auth)/layout.tsx`) i u `robots.txt`.
 */
const JAVNE_TOKEN_RUTE = ["/dete-poziv", "/potvrdi-email", "/odjava-obavestenja"];

export const JAVNE_RUTE = [
  ...JAVNE_TOKEN_RUTE,
  "/", "/pijaca", "/kako-funkcionise", "/kako-sistem-radi", "/pravna-pozicija", "/vesti", "/uslovi",
  "/privatnost", "/m", "/politika-prihvati", "/pokrovitelji", "/o-nama", "/o-sistemu",
  "/cesto-postavljena-pitanja", "/pravilnik", "/statut", "/odluke", "/uskoro", "/odrzavanje",
  "/whitepaper", "/dpia", "/radnje-obrade", "/rizici", "/osnivacki-doprinos", "/zajednicko-dobro",
  // Jedan javni ulaz za podršku (donacija i pokroviteljstvo); radni ekrani traže prijavu.
  "/podrzi-kolo",
  // Mapa i profili gazdinstava su javni (Pravilnik o gazdinstvima čl. 19); prijava
  // i upravljanje traže sesiju i to proveravaju same stranice i rute.
  "/gazdinstva",
  // Jedna mapa gazdinstava i pokrovitelja (donacije čl. 26 st. 2) — javna kao i gazdinstva.
  "/mapa",
  // Spisak firmi sa vaučerima — javan kao mapa (donacije čl. 26 st. 2).
  "/firme",
];

/**
 * Rute koje su javne SAMO na tačnoj putanji — podrute im ostaju zatvorene.
 *
 * 🔴 Zašto zaseban spisak: `JAVNE_RUTE` se poklapa i po prefiksu (`r + "/"`), pa
 * bi `/skole` upisano tamo otvorilo i `/skole/<šifra>`. Pravilnik o učešću dece
 * čl. 26 (st. 2 i 3) razlikuje dva pregleda i daje im različit obim: zbirni pregled je čist
 * zbir bez ijednog podatka o ličnosti, dok se pojedinačna škola — gde se vide
 * pseudonimi dece te škole — daje „prijavljenima". Jedan spisak sa poklapanjem
 * po prefiksu ne ume da napravi tu razliku.
 *
 * Do ove ispravke su OBA pregleda bila zatvorena: `src/app/skole/layout.tsx` ima
 * granu za gosta sa `PublicHeader`, ali je proxy slao na `/login` pre nego što
 * se stranica iscrta, pa ta grana nikad nije dolazila na red.
 *
 * `/zadruge` je ista podela: spisak mesta je zbir bez imena i javan je, a stranica
 * zadruge nosi zapise i zadrugare pod pseudonimom i vide je redovni članovi
 * (Pravilnik o zadrugama čl. 21).
 */
// `/sistem` (odluka vlasnika, 24.10.2026): kartice i zbirovi su javni, a spiskove
// gostu stranica ni ne čita (Politika privatnosti čl. 11 st. 4).
// `/sistem/zdravlje` (Kretanje pokazatelja sistema, 15.11.2026): pokazatelji su zbir, javni kao `/sistem`.
export const JAVNE_TACNE_RUTE = ["/skole", "/zadruge", "/sistem", "/sistem/zdravlje"];

/**
 * Prvi segment svake stranice koja postoji u `src/app` (uključujući one u
 * grupama ruta). Gost na adresi čiji prvi segment NIJE ovde dobija stranicu
 * 404 umesto forme za prijavu — pogrešno prepisan link iz poruke inače izgleda
 * kao da traži nalog. Zatvorene stranice i dalje vode na `/login`.
 *
 * 🔴 Nova stranica na vrhu → dopisati segment. Brana:
 * `__tests__/proxy-nepoznata-ruta-izvor.test.ts` poredi spisak sa `src/app`.
 */
export const POZNATI_SEGMENTI = [
  "admin", "bagovi", "cesto-postavljena-pitanja", "dashboard", "deca", "dete-poziv",
  "dobrodosli", "donacije", "doniraj", "doprinos-oglasi", "dpia", "firme", "gazdinstva",
  "glasanje", "kako-funkcionise", "kako-sistem-radi", "kontaktiraj-nas", "kutija-zelja", "login", "m",
  "mapa", "nabavke", "nadzor", "novcanik", "o-nama", "o-sistemu", "oauth",
  "odjava-obavestenja", "odluke", "odrzavanje", "osnivacki-doprinos", "pijaca", "pocetna",
  "podrzi-kolo", "pokrovitelji", "politika-prihvati", "pomoc", "poruke", "postani-pokrovitelj", "potvrdi-email",
  "pravilnik", "pravilnik-prihvati", "pravna-pozicija", "prijatelji", "privatnost",
  "profil", "programi", "radnje-obrade", "registracija", "reset-lozinka", "rizici",
  "sistem", "skole", "statut", "tabla-jemstva", "tim-kola", "uskoro", "uslovi", "vauceri",
  "verifikacija", "vesti", "whitepaper", "zaboravljena-lozinka", "zadruge",
  "zajednicko-dobro", "zrno",
];

/**
 * Ulazne stranice sa kojih se PRIJAVLJEN nalog šalje dalje (na odredište iz
 * `callbackUrl`, inače na Početnu). Po zapisima aktivnosti (26–28.11.2026) četiri
 * prijavljena čoveka su se dugmetom „Nazad" vratila na obrazac za registraciju.
 *
 * Namerno samo ove dve: `/oauth/dovrsi` sam odlučuje kuda posle Google prijave
 * (vodič ili Početna), a zaboravljena lozinka i reset rade i prijavljenom (link
 * iz pošte otvoren na uređaju na kome je nalog prijavljen).
 */
const ZAKLJUCANE_ULAZNE_RUTE = ["/login", "/registracija"];

/** Ostale ulazne stranice: prolaze bez provere, kao i ranije. */
const OSTALE_ULAZNE_RUTE = ["/oauth", "/zaboravljena-lozinka", "/reset-lozinka"];

/**
 * Šta vidi nedovršena Google registracija (`oauthPending`: pseudonim još nije
 * izabran, nalog u bazi ne postoji). Sve ostalo — i javne stranice — vodi na
 * `/oauth/dovrsi`: sesija bez naloga na Pijaci je pravila kvar na „Novi oglas".
 *  - `/oauth`: sam korak dovršavanja (`/api/auth`, `/api/oauth` i statički
 *    fajlovi su van proxy-ja, v. `matcher` i `PRESKOCI`);
 *  - akti uz kvačice obrasca (`/uslovi`, `/rizici`, `/privatnost`);
 *  - `/login` i `/registracija`: tamo NextAuth vraća grešku Google prijave
 *    (`?error=`), i odatle se bira drugi Google nalog ili prijava mejlom — bez
 *    njih bi nedovršena sesija bila zaključana na jednom ekranu;
 *  - `/odrzavanje`.
 * Nijedna od ovih ne vodi nazad na `/oauth/dovrsi`, pa kruga nema.
 */
const PROPUSTENO_NEDOVRSENOJ = [
  "/oauth", "/login", "/registracija", "/uslovi", "/rizici", "/privatnost", "/odrzavanje",
];

const naPutanji = (pathname: string, rute: string[]) =>
  rute.some((r) => pathname === r || pathname.startsWith(r + "/"));

/**
 * Prekidač za PLANIRANO održavanje. Uključuje se env varijablom `ODRZAVANJE=1`
 * (Vercel → Environment Variables, scope Production) + redeploy — env se
 * primenjuje tek na sledeći build.
 *
 * Namerno je env varijabla, a NE zapis u bazi: održavanje se najčešće uključuje
 * upravo zbog radova na bazi, pa prekidač ne sme da zavisi od nje.
 *
 * Za NEPLANIRAN pad ovo se ne dira — tada nastupa `app/global-error.tsx`.
 */
const ODRZAVANJE_UKLJUCENO = process.env.ODRZAVANJE === "1";

// Ulazne stranice (`/login`, `/registracija`, `/oauth`…) više nisu ovde: o njima
// se odlučuje tek pošto se pročita token (v. ispod).
const PRESKOCI = [
  "/api/", "/_next", "/favicon.ico", "/icon.png",
  "/kolo-logo.png", "/kolo-icon.png", "/kolo-hero-logo.png", "/nikola-saric.png", "/nikola-saric-mantil.png", "/flags/",
  // SEO/metadata rute — moraju biti javno dostupne pretraživačima (inače bi
  // bot pri pristupu /sitemap.xml ili /robots.txt bio preusmeren na /login).
  "/sitemap.xml", "/robots.txt", "/opengraph-image", "/twitter-image", "/manifest.webmanifest",
];

/**
 * Vraća odgovor za režim održavanja, ili `null` ako zahtev treba pustiti dalje.
 *
 * Šta NE zaključava:
 * - `/api/*`, `_next/*` i statičke fajlove — isključeni su na nivou `matcher`-a,
 *   pa cron rute (noćna emisija, istek table jemstva) rade i tokom održavanja,
 *   a sam ekran može da učita logo i CSS;
 * - admine (UO) — inače vlasnik ne bi mogao da proveri sajt dok traju radovi.
 *   Provera ide preko JWT-a (`getToken`), bez upita u bazu, pa važi i kad je
 *   baza ta koja je nedostupna;
 * - `/login` i `/oauth` — bez njih bi admin koji NIJE već prijavljen ostao
 *   zaključan napolju čim uključi održavanje, jer se obilaznica oslanja na
 *   postojeći kolačić sesije. Običan korisnik se sme prijaviti, ali ga posle
 *   prijave svejedno dočeka ekran održavanja.
 *
 * ⚠️ Odgovor je HTTP 200, ne 503: `NextResponse.rewrite` preuzima status
 * odredišne rute i ne može ga nadjačati. Zato stranica nosi `noindex`
 * (metadata + `X-Robots-Tag`), da privremeni ekran ne uđe u indeks umesto
 * pravog sadržaja. `Retry-After` ostaje kao signal keševima i botovima.
 */
async function odrzavanjeOdgovor(req: NextRequest, pathname: string) {
  const propusti =
    pathname === "/odrzavanje" ||
    pathname === "/login" ||
    pathname.startsWith("/oauth");
  if (propusti) return null;

  // Ako čitanje tokena pukne (npr. nedostaje `NEXTAUTH_SECRET`), NE puštamo
  // grešku iz middleware-a — ona bi oborila SVAKI zahtev i umesto lepog ekrana
  // dala Vercel-ovu stranicu greške. Neuspela provera znači „nije admin".
  let token = null;
  try {
    token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  } catch (greska) {
    console.error("[odrzavanje] provera admina neuspela", greska);
  }
  if (jeAdmin({ admin: token?.admin as string | undefined })) return null;

  const url = req.nextUrl.clone();
  url.pathname = "/odrzavanje";
  url.search = "";
  const odgovor = NextResponse.rewrite(url);
  odgovor.headers.set("Retry-After", "3600");
  odgovor.headers.set("Cache-Control", "no-store");
  odgovor.headers.set("X-Robots-Tag", "noindex");
  return odgovor;
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (ODRZAVANJE_UKLJUCENO) {
    const odgovor = await odrzavanjeOdgovor(req, pathname);
    if (odgovor) return odgovor;
  }

  if (PRESKOCI.some((r) => pathname.startsWith(r))) {
    return NextResponse.next();
  }

  // Token se čita PRE javnih ruta: nedovršena Google registracija ne sme da
  // prođe kroz njih. Bez kolačića sesije `getToken` vraća `null` bez dešifrovanja.
  // Neuspelo čitanje (npr. nedostaje `NEXTAUTH_SECRET`) ne obara javne stranice —
  // tada je posetilac gost, kao i ranije.
  let token: Awaited<ReturnType<typeof getToken>> = null;
  try {
    token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  } catch (greska) {
    console.error("[proxy] čitanje tokena neuspelo", greska);
  }

  // Nedovršena OAuth registracija (nalog još ne postoji u bazi, nema token.id):
  // ide PRVA, pre javnih ruta — do 29.11.2026 je bila iza njih, pa je sesija bez
  // naloga šetala Pijacom i pucala na „Novi oglas". Prolazi samo ono iz
  // `PROPUSTENO_NEDOVRSENOJ`, sve ostalo vodi na izbor pseudonima.
  if (token?.oauthPending) {
    if (naPutanji(pathname, PROPUSTENO_NEDOVRSENOJ)) return NextResponse.next();
    return NextResponse.redirect(new URL("/oauth/dovrsi", req.url));
  }

  // Prijavljen nalog na prijavi ili registraciji ide dalje. Samo dok je token
  // svež (`tokenJeSvez`): tada ga i stranica na koju ide prihvata bez novog
  // čitanja baze, pa nalog obrisan ili isključen u međuvremenu ne može da kruži
  // između obrasca i Početne — on prolazi do obrasca.
  if (naPutanji(pathname, ZAKLJUCANE_ULAZNE_RUTE)) {
    if (token?.id && tokenJeSvez(token.osvezenoAt)) {
      const dalje = ocistiOdrediste(req.nextUrl.searchParams.get("callbackUrl")) ?? "/pocetna";
      return NextResponse.redirect(new URL(dalje, req.url));
    }
    return NextResponse.next();
  }
  if (naPutanji(pathname, OSTALE_ULAZNE_RUTE)) return NextResponse.next();

  const isJavna =
    JAVNE_RUTE.some((r) => pathname === r || pathname.startsWith(r + "/")) ||
    JAVNE_TACNE_RUTE.includes(pathname);
  if (isJavna) return NextResponse.next();

  if (!token) {
    const prviSegment = pathname.split("/")[1] ?? "";
    if (!POZNATI_SEGMENTI.includes(prviSegment)) return NextResponse.next();
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Fallback na POCETNI tip za stare JWT-ove (pre uvođenja `admin` polja);
  // ukloniti u koraku 7 kad svi tokeni nose `admin`.
  const adminPristup =
    jeAdmin({ admin: token.admin as string | undefined }) ||
    token.tipKorisnika === "POCETNI";
  // Zadružni admin (U2) prolazi samo na `/admin/zadruga`; stranica i rute same
  // proveravaju da radi u svojoj zadruzi.
  const zadruzniPristup =
    jeZadruzniAdmin({ admin: token.admin as string | undefined }) &&
    (pathname === "/admin/zadruga" || pathname.startsWith("/admin/zadruga/"));
  if (pathname.startsWith("/admin") && !adminPristup && !zadruzniPristup) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  // Isključi iz proxy-ja sve što on ionako samo propušta (NextResponse.next):
  // API rute, Next interne fajlove, statičke medije (png/svg/woff…) i SEO/metadata
  // rute (manifest/robots/sitemap/og-image). Ranije ih je matcher hvatao, pa ih je
  // funkcija kratko-spajala kroz PRESKOCI — ali se PRE toga IZVRŠAVALA i trošila
  // Fluid Active CPU (proxy je bio najveći potrošač: /api/pijaca/slika/… i
  // /manifest.webmanifest su nepotrebno išli kroz runtime). Isključenjem na nivou
  // matchera funkcija se za njih UOPŠTE ne poziva. Bezbedno: auth na /api rutama je
  // u samim handlerima, ne u proxy-ju (proxy je za /api ionako vraćao next()).
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|manifest.webmanifest|opengraph-image|twitter-image|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|avif|woff|woff2)$).*)",
  ],
};
