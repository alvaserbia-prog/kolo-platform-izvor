import { adresaSlikeOglasa, oznakaSlike } from "@/lib/slika-oglasa-pravila";
import type { Metadata } from "next";
import { intlTag } from "@/lib/format";
import Image from "next/image";
import SlikaOglasa from "@/components/SlikaOglasa";
import { kategorijaEmoji } from "@/lib/kategorije";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { Link } from "@/i18n/navigation";
import PublicHeader from "@/components/PublicHeader";
import PublicFooter from "@/components/PublicFooter";
import { KomeIkonaSvg, type KomeIkona } from "@/components/KomeKartice";
import { prisma } from "@/lib/prisma";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { getTranslations, getLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { formatCenaGlavni, iznosZaJedinicu, prikaziJedinicuCene } from "@/lib/cena-oglas";
import { KATEGORIJE } from "@/lib/kategorije";
import { klaseDugmeta } from "@/components/ui/Dugme";
import MapaNaslovne from "@/components/MapaNaslovne";
import TekstoviDela from "@/components/TekstoviDela";
import { KARTICA as kartica, VEZA, NaslovBloka, UvodBloka } from "@/components/strana/Blok";
import ZavrsniPoziv, { DUGME_NA_TAMNOM, NAZOVI } from "@/components/strana/ZavrsniPoziv";
import { mestaZaMapu } from "@/lib/mapa-korisnika-pravila";
import { mojaMera } from "@/lib/mera";
import { SaZnakom } from "@/components/Mera";

/**
 * Oglasi na naslovnoj samo iz ovih kategorija (novi koncept, U21, odluka vlasnika
 * 18.12.2026: šest; „Časovi i učenje" su izdvojeni iz znanja 27.12.2026, pa i dalje ulaze). Pravilo po kategoriji, a ne ručni izbor, da niko ne odlučuje čiji oglas
 * ide na početnu.
 */
const KATEGORIJE_NASLOVNE = [
  "hrana-i-pice",
  "za-decu",
  "popravke-i-gradjevina",
  "pomoc-u-kuci",
  "znanje-i-kreativa",
  "casovi-i-ucenje",
  "rucni-rad-i-pokloni",
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/",
  });
}

async function getPijacaPreview() {
  try {
    const listings = await prisma.marketplaceListing.findMany({
      // Samo oglasi ljudi koji su u Kolu (U21).
      where: {
        status: "ACTIVE",
        category: { in: [...KATEGORIJE_NASLOVNE] },
        seller: { verified: true },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: {
        id: true,
        title: true,
        cenaTip: true,
        price: true,
        cenaDo: true,
        category: true,
        location: true,
        createdAt: true,
        images: true,
      },
    });

    // Najnoviji oglas iz svake kategorije, pa dopuna najnovijim do šest.
    const seen = new Set<string>();
    const result = [];
    for (const l of listings) {
      if (!seen.has(l.category) && result.length < 6) {
        seen.add(l.category);
        result.push(l);
      }
    }
    for (const l of listings) {
      if (result.length >= 6) break;
      if (!result.find((r) => r.id === l.id)) result.push(l);
    }
    // Prikaz ide redom kojim su kategorije nabrojane u `KATEGORIJE`.
    const redosled = (k: string) => {
      const i = (KATEGORIJE as readonly string[]).indexOf(k);
      return i === -1 ? KATEGORIJE.length : i;
    };
    result.sort((a, b) => redosled(a.category) - redosled(b.category));
    return result;
  } catch {
    return [];
  }
}

// Naslovnu vidi samo gost (prijavljeni se preusmeravaju na /dashboard). Po
// gradiranoj vidljivosti (Politika čl. 11 st. 4), gost vidi SAMO agregate — ne
// pojedinačne transakcije ni pseudonime. Na naslovnoj su dva broja (U23, U26):
// korisnici i oglasi; ostali pokazatelji su na strani „KOLO u brojkama" (`/sistem`).
async function getAgregati() {
  try {
    const [brojKorisnika, brojOglasa] = await Promise.all([
      // 🔴 Samo živo stanje (CLAUDE.md, pravilo 19; `docs/merenje-stanja.md`): aktivni
      // nalozi (U26). Ne mora da se slaže sa zbirom na mapi, jer na mapu ne
      // staje nalog bez unetog ili prepoznatog mesta.
      prisma.user.count({ where: USLOV_CLANA_U_SPISKU }),
      // Isti uslov kao spisak na Pijaci (`src/lib/pijaca-spisak.ts`).
      prisma.marketplaceListing.count({ where: { status: "ACTIVE" } }),
    ]);
    return { brojKorisnika, brojOglasa };
  } catch {
    return { brojKorisnika: 0, brojOglasa: 0 };
  }
}

export default async function Home() {
  const session = await sesija();
  if (session) redirect("/dashboard");

  const locale = await getLocale();
  const mera = await mojaMera();
  const t = await getTranslations("landing");
  const tCommon = await getTranslations("common");

  const [pijacaOglasi, agregati, mestaKorisnika] = await Promise.all([
    getPijacaPreview(),
    getAgregati(),
    // Mapa „Gde smo sada": samo mesto živih naloga, sabrano po mestu na
    // serveru — pregledaču ne ide nijedan red po licu.
    prisma.user.findMany({ where: USLOV_CLANA_U_SPISKU, select: { location: true } }),
  ]);
  const naMapi = mestaZaMapu(mestaKorisnika).mesta;

  const prica = [1, 2, 3].map((n) => ({ naslov: t(`prica_${n}_naslov`), opis: t(`prica_${n}_opis`) }));

  const staKartice = [
    { naslov: t("sta_1_naslov"), opis: <>{t("sta_1_opis")}</> },
    {
      naslov: t("sta_2_naslov"),
      opis: (
        <>
          {t("sta_2_opis_start")}
          <strong className="text-kolo-green-900">{t("sta_2_istakni")}</strong>
          {t("sta_2_opis_end")}
        </>
      ),
    },
    { naslov: t("sta_3_naslov"), opis: <>{t("sta_3_opis")}</> },
  ];

  // Ikone su iz seta u `KomeKartice`; jezički su neutralne i ostaju u kodu.
  const pruzi: { ikona: KomeIkona; n: number }[] = [
    { ikona: "vreme", n: 3 },
    { ikona: "klica", n: 1 },
    { ikona: "alat", n: 2 },
    { ikona: "kuvanje", n: 4 },
    { ikona: "porodica", n: 5 },
    { ikona: "pocetak", n: 6 },
  ];

  return (
    <div className="min-h-screen bg-kolo-bg">

      <PublicHeader />

      {/* Isti okvir kao aplikacija i ostale javne stranice: široka mera, centriran.
          Redosled i tekst: novi koncept sajta, stavke U1–U27 (odluke vlasnika
          18.12.2026, `docs/novi-koncept-sajta/ocena-i-urednik-2026-12-18.md`). Između
          blokova isti razmak. */}
      <div className="max-w-[68rem] mx-auto px-4 md:px-8 py-8 pb-20 flex flex-col gap-[52px] md:gap-[72px]">

        {/* ── 1. PRVI EKRAN ─────────────────────────────────────────── */}
        <section id="pocetna-prvi-ekran" className="bg-kolo-green-900 rounded-kartica p-6 md:p-12 text-white">
          <div className="grid md:grid-cols-[1fr_360px] gap-10 items-center">
            <div className="max-w-xl">
              <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-4 tracking-tight">
                {t("hero_naslov")}
              </h1>
              <p className="text-white/90 text-lg md:text-xl leading-relaxed mb-7">
                {t("hero_podnaslov")}
              </p>
              {/* Glavni poziv je pridruživanje (zlatno, puno); „Kako to radi" vodi na
                  stranu „Kako funkcioniše" (U2). */}
              <div className="flex flex-wrap gap-3">
                <Link href="/registracija" className={klaseDugmeta({ varijanta: "zlatno", velicina: "lg" })}>
                  {t("hero_cta_priduzi")}
                </Link>
                <Link href="/kako-funkcionise" className={DUGME_NA_TAMNOM}>
                  {t("hero_cta_saznaj")} →
                </Link>
              </div>
              <p className="mt-3 text-sm text-white/70 leading-relaxed">
                {t("hero_besplatno")}
              </p>
            </div>
            {/* Na telefonu znak KOLA ne stoji u zelenom bloku (U5). */}
            <div className="hidden md:flex items-center justify-center">
              <Image
                src="/kolo-hero-logo.png"
                alt="KOLO"
                width={385}
                height={403}
                priority
                sizes="385px"
                style={{ height: "auto", opacity: 0.97 }}
              />
            </div>
          </div>
        </section>

        {/* ── 2. PRIČA O ANI ────────────────────────────────────────── */}
        <section className="flex flex-col gap-5 md:gap-7">
          <NaslovBloka>{t("prica_naslov")}</NaslovBloka>

          {/* Telefon: koraci jedan ispod drugog, sa malim brojem levo. */}
          <ol className="md:hidden flex flex-col gap-[22px]">
            {prica.map((k, i) => (
              <li key={k.naslov} className="flex gap-3.5 items-start">
                <span className="w-8 h-8 rounded-full bg-kolo-green-900 text-white inline-flex items-center justify-center text-[15px] font-bold shrink-0 mt-px">{i + 1}</span>
                <div>
                  <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{k.naslov}</h3>
                  <p className="text-base text-kolo-text leading-normal mt-1.5">{k.opis}</p>
                </div>
              </li>
            ))}
          </ol>

          {/* Računar: stupci povezani strelicama. Kartice preuzimaju redove reda kroz
              `subgrid`, pa naslovi i tekstovi počinju na istoj visini. */}
          <div className="hidden md:grid md:grid-cols-[1fr_auto_1fr_auto_1fr] md:grid-rows-[auto_auto_1fr] gap-3">
            {prica.map((k, i) => (
              <div key={k.naslov} className="contents">
                <div className={`${kartica} p-6 grid grid-rows-subgrid row-span-3 justify-items-center text-center gap-3`}>
                  <span className="w-14 h-14 rounded-full bg-kolo-green-100 text-kolo-green-700 inline-flex items-center justify-center text-2xl font-bold">{i + 1}</span>
                  <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{k.naslov}</h3>
                  <p className="text-base text-kolo-text leading-normal">{k.opis}</p>
                </div>
                {i < prica.length - 1 && (
                  <div className="flex items-center justify-center text-kolo-muted row-span-3 self-center">
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </div>
                )}
              </div>
            ))}
          </div>

          <UvodBloka>{t("prica_zavrsna")}</UvodBloka>
        </section>

        {/* ── 3. ŠTA JE KOLO ────────────────────────────────────────── */}
        <section className="flex flex-col gap-5 md:gap-7">
          <NaslovBloka>{t("sta_naslov")}</NaslovBloka>
          <UvodBloka>{t("sta_uvod")}</UvodBloka>
          {/* Telefon: bez okvira, odeljeno linijom; računar: tri kartice. */}
          <div className="flex flex-col gap-[18px] md:grid md:grid-cols-3 md:gap-4">
            {staKartice.map((k, i) => (
              <div
                key={k.naslov}
                className={`${i > 0 ? "border-t border-kolo-border pt-[18px]" : ""} md:pt-6 md:p-6 md:border md:border-kolo-border md:border-t-4 md:border-t-kolo-green-700 md:bg-kolo-surface md:rounded-kartica md:shadow-kartica md:text-center flex flex-col gap-1.5 md:gap-3`}
              >
                <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{k.naslov}</h3>
                <p className="text-base text-kolo-text leading-normal">{k.opis}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 4. KAKO SE ULAZI U KOLO ───────────────────────────────── */}
        <section className="flex flex-col gap-5 md:gap-7">
          <NaslovBloka>{t("ulaz_naslov")}</NaslovBloka>
          <UvodBloka>{t("ulaz_uvod")}</UvodBloka>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { naslov: t("ulaz_1_naslov"), opis: t("ulaz_1_opis"), dugme: <Link href="/registracija" className={`${klaseDugmeta({ varijanta: "zlatno" })} min-h-11`}>{t("hero_cta_priduzi")}</Link> },
              { naslov: t("ulaz_2_naslov"), opis: t("ulaz_2_opis"), dugme: <Link href={NAZOVI} className={`${klaseDugmeta({ varijanta: "sekundarno" }).replace("border-kolo-border", "border-kolo-green-700")} min-h-11`}>{t("nazove")}</Link> },
            ].map((k) => (
              <div key={k.naslov} className={`${kartica} border-t-4 border-t-kolo-green-700 p-6 flex flex-col gap-3 text-center`}>
                <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{k.naslov}</h3>
                <p className="text-base text-kolo-text leading-normal">{k.opis}</p>
                <div className="mt-auto pt-4 flex justify-center">{k.dugme}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── 5. SVAKO IMA ŠTA DA PRUŽI ─────────────────────────────── */}
        <section className="flex flex-col gap-5 md:gap-7">
          <NaslovBloka>{t("pruzi_naslov")}</NaslovBloka>
          <UvodBloka>{t("pruzi_uvod")}</UvodBloka>
          {/* Svih šest kartica vidljivo i na telefonu (U19); na telefonu bez okvira. */}
          <div className="flex flex-col gap-4 sm:grid sm:grid-cols-2 md:grid-cols-3 sm:gap-3">
            {pruzi.map((k, i) => (
              <div
                key={k.n}
                className={`flex flex-row sm:flex-col gap-3 sm:gap-2 ${i > 0 ? "border-t border-kolo-border pt-4" : ""} sm:pt-5 sm:p-5 sm:border sm:border-kolo-border sm:bg-kolo-surface sm:rounded-kartica sm:shadow-kartica`}
              >
                <KomeIkonaSvg ikona={k.ikona} className="mt-0.5 sm:mt-0" />
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h3 className="text-lg leading-snug font-bold text-kolo-green-900 tracking-tight">{t(`kome_${k.n}_naslov`)}</h3>
                  <p className="text-base text-kolo-text leading-normal">{t(`kome_${k.n}_opis`)}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="flex flex-wrap items-center justify-center gap-x-[18px] gap-y-1 text-[15px] text-kolo-text">
            <span>{t("pruzi_organizacije")}</span>
            <Link href="/zadruge" className={VEZA}>{t("pruzi_udruzenja")} →</Link>
            <Link href="/pijaca?domace=1" className={VEZA}>{t("pruzi_gazdinstva")} →</Link>
            <Link href="/podrzi-kolo#firma" className={VEZA}>{t("pruzi_firme")} →</Link>
          </p>
        </section>

        {/* ── 6. ŠTA LJUDI U KOLU NUDE ──────────────────────────────── */}
        {pijacaOglasi.length >= 3 && (
          <section className="flex flex-col gap-5 md:gap-7">
            <NaslovBloka>{t("pijaca_naslov")}</NaslovBloka>
            <UvodBloka>{t("pijaca_uvod")}</UvodBloka>
            {/* Telefon: dve kolone; iznos ispod naslova. Oglas deteta se ovde ne
                prikazuje, a oglašivač je uvek u Kolu (U21), pa oznake „Još nije u Kolu" nema. */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {pijacaOglasi.map((oglas) => (
                <Link
                  key={oglas.id}
                  href={`/pijaca/${oglas.id}`}
                  className={`${kartica} overflow-hidden hover:shadow-md transition-shadow flex flex-col group min-w-0`}
                >
                  <div className="relative w-full h-28 md:h-44 bg-kolo-bg overflow-hidden">
                    {oglas.images.length > 0 ? (
                      <SlikaOglasa
                        src={adresaSlikeOglasa(oglas.id, 0, oznakaSlike(oglas.images[0]))}
                        alt={oglas.title}
                        fill
                        sizes="(max-width: 768px) 50vw, 300px"
                        ispuna
                        className="group-hover:scale-105 transition-transform duration-300"
                        rezerva={
                          <div className="w-full h-full flex items-center justify-center text-4xl" aria-hidden="true">
                            {kategorijaEmoji(oglas.category)}
                          </div>
                        }
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-kolo-muted/30">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                          <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex flex-col md:flex-row md:items-start md:justify-between gap-1 md:gap-2">
                    <p className="font-semibold text-kolo-text text-sm leading-snug group-hover:text-kolo-green-700 transition-colors line-clamp-2 [overflow-wrap:anywhere]">
                      {oglas.title}
                    </p>
                    <span className="text-sm font-bold text-kolo-green-700 shrink-0 whitespace-nowrap">
                      <SaZnakom>{formatCenaGlavni(oglas, t("cena_po_dogovoru"), mera, locale)}</SaZnakom>{prikaziJedinicuCene(oglas) ? ` ${tCommon("poen_jedinica", { n: iznosZaJedinicu(oglas, mera) })}` : ""}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            <p className="text-center">
              <Link href="/pijaca" className={VEZA}>{t("pijaca_cta")} →</Link>
            </p>
          </section>
        )}

        {/* ── 7. ODAKLE POLAZIMO ────────────────────────────────────── */}
        <section className="flex flex-col gap-5 md:gap-7">
          <NaslovBloka>{t("odakle_naslov")}</NaslovBloka>
          <div className="max-w-[680px] w-full mx-auto border-l-4 border-kolo-green-700 pl-[18px] md:pl-[26px] py-1 flex flex-col gap-[26px] md:gap-8">
            {[1, 2, 3, 4].map((n) => (
              <div key={n}>
                <p className="text-xl md:text-[22px] leading-tight font-bold text-kolo-green-900 tracking-tight">{t(`odakle_${n}_naslov`)}</p>
                <p className="text-base text-kolo-text leading-normal mt-2">{t(`odakle_${n}_opis`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 8. KO JE POKRENUO KOLO ────────────────────────────────── */}
        <section className={`${kartica} p-5 md:p-6 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left`}>
          <div className="relative w-24 h-24 shrink-0 rounded-full overflow-hidden ring-4 ring-kolo-green-100">
            <Image
              src="/nikola-saric-mantil.png"
              alt="Nikola Šarić"
              fill
              sizes="96px"
              className="object-cover object-top"
              style={{ transform: "scale(1.28)", transformOrigin: "center 22%" }}
            />
          </div>
          <div className="flex-1">
            <h2 className="text-xs font-semibold tracking-wide uppercase text-kolo-muted">{t("ko_stoji_naslov")}</h2>
            <p className="text-kolo-green-900 font-bold text-lg leading-tight mt-1">
              Nikola Šarić <span className="font-normal text-kolo-muted text-base">· {t("ko_stoji_lokacija")}</span>
            </p>
            <p className="text-base text-kolo-text leading-normal mt-2">{t("ko_stoji_citat")}</p>
          </div>
          <Link href="/kako-funkcionise#ko-stoji-iza" className={VEZA}>
            {t("ko_stoji_fondacija")} →
          </Link>
        </section>

        {/* ── 9. GDE SMO SADA ───────────────────────────────────────────
            Dva broja i mapa (U23); pločica broji aktivne punoletne naloge (U26).
            Na računaru brojevi u uskoj levoj koloni, mapa široka. */}
        <section className="flex flex-col gap-5 md:gap-7">
          <NaslovBloka>{t("statistike_naslov")}</NaslovBloka>
          <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] md:gap-6 md:items-stretch">
            <div className={`${kartica} p-5 md:p-8`}>
              <div className="grid grid-cols-2 md:grid-cols-1 gap-4 text-center">
                {[
                  { broj: agregati.brojKorisnika, oznaka: t("statistike_korisnika") },
                  { broj: agregati.brojOglasa, oznaka: t("statistike_oglas") },
                ].map((p) => (
                  <div key={p.oznaka} className="bg-kolo-bg rounded-kontrola py-5">
                    <div className="text-2xl md:text-3xl font-bold text-kolo-green-700 tabular-nums">
                      {p.broj.toLocaleString(intlTag(locale))}
                    </div>
                    <div className="text-sm text-kolo-text mt-1 px-2.5 leading-snug">{p.oznaka}</div>
                  </div>
                ))}
              </div>
              <p className="text-[15px] text-kolo-text leading-normal mt-4">{t("statistike_faza")}</p>
              <p className="mt-2.5">
                <Link href="/sistem" className={VEZA}>{t("statistike_brojke")}</Link>
              </p>
            </div>
            {naMapi.length > 0 && (
              <div className={`${kartica} p-4 sm:p-6 md:p-8 flex flex-col gap-4`}>
                <p className="text-base text-kolo-text leading-normal">{t("mape_uvod")}</p>
                <TekstoviDela deo="mapaNaslovne">
                  <MapaNaslovne mesta={naMapi} />
                </TekstoviDela>
              </div>
            )}
          </div>
        </section>

        {/* ── 10. IMA MESTA I ZA TEBE ───────────────────────────────── */}
        <ZavrsniPoziv />

      </div>

      <PublicFooter />

    </div>
  );
}
