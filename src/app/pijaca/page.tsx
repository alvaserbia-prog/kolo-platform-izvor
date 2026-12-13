import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pageMetadata } from "@/lib/seo";
import { parsirajKatParam } from "@/lib/kategorije";
import PijacaKlijent from "@/app/(app)/pijaca/PijacaKlijent";
import { smeSaOdraslima, ucitajUcesnika } from "@/lib/protokol/deca";
import { odobrenoGazdinstvo, ucitajOglasePijace, vidljivOglasivac } from "@/lib/pijaca-spisak";
import Link from "next/link";
import Dugme from "@/components/ui/Dugme";
import Kartica from "@/components/ui/Kartica";
import Stranica from "@/components/ui/Stranica";
import Pseudonim from "@/components/Pseudonim";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pijaca");
  return pageMetadata({
    title: t("meta_title"),
    description: t("meta_desc"),
    path: "/pijaca",
  });
}

export default async function PijacaPage({
  searchParams,
}: {
  searchParams: Promise<{ kat?: string; gazdinstvo?: string; oglasivac?: string }>;
}) {
  const session = await getServerSession(authOptions);
  const t = await getTranslations("pijaca");

  // Predizabrane kategorije iz URL-a (?kat=slug1,slug2) — deljivi linkovi, SSR.
  const { kat, gazdinstvo: gazdinstvoParam, oglasivac: oglasivacParam } = await searchParams;
  // Oglasi u ime jednog gazdinstva (?gazdinstvo=<id>) — veza „Pijaca" sa kartice na
  // mapi (Pravilnik o gazdinstvima čl. 19). Samo odobreno gazdinstvo; oznaku nosi
  // samo odobren član, kao na profilu gazdinstva (čl. 18 st. 2).
  const gazdinstvoFilter = await odobrenoGazdinstvo(gazdinstvoParam);
  const initialKat = parsirajKatParam(kat);

  // Praćene kategorije (čip „Samo praćene") + lokacija iz profila
  // (početna referenca za filter udaljenosti).
  const korisnik = session
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { location: true, praceneKategorije: { select: { category: true } } },
      })
    : null;
  const pracene = korisnik?.praceneKategorije.map((p) => p.category) ?? [];

  // Vidljivost oglasa maloletnog korisnika (Pravilnik o učešću dece čl. 24).
  //
  // 🔴 Filter mora da stoji na serveru, a ne samo u `GET /api/pijaca`: `PijacaKlijent`
  // spisak dobija kroz props i dalje filtrira samo u pretraživaču. Prva strana i
  // „Pokaži još" (`GET /api/pijaca/jos`) idu kroz isti upit, `ucitajOglasePijace`.
  const posmatrac = session ? await ucitajUcesnika(session.user.id) : null;

  // Oglasi jednog korisnika (?oglasivac=<pseudonim ili id>) — veza „Pogledaj sve oglase
  // ovog korisnika" sa profila (09.12.2026). Proveru (`vidljivOglasivac`) deli sa „Pokaži još".
  const oglasivacFilter = gazdinstvoFilter ? null : await vidljivOglasivac(oglasivacParam, posmatrac);

  const { oglasi, imaJos, ukupno } = await ucitajOglasePijace({
    posmatrac,
    gazdinstvoId: gazdinstvoFilter?.id ?? null,
    oglasivacId: oglasivacFilter?.id ?? null,
  });

  const isVerified = session?.user?.verified ?? false;
  // Traka „Postavi svoj prvi oglas" stoji samo dok korisnik nema nijedan oglas
  // (29.11.2026: ostajala je i posle objave).
  const imaOglas =
    session && !isVerified
      ? (await prisma.marketplaceListing.count({ where: { sellerId: session.user.id } })) > 0
      : true;

  // Dete sa roditeljem piše samo prijateljima (Pravilnik o učešću dece čl. 5 st. 1 t. 2).
  const deteSaRoditeljem = !!posmatrac?.maloletan && posmatrac.stanje === "POVEZANO";

  return (
    <Stranica sirina="siroka">
      {!session && (
        <Kartica ton="zelena" padding="nema" className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-kolo-green-900">
            {t("gost_tekst")}
          </p>
          <div className="flex gap-2 shrink-0">
            <Dugme href="/login" varijanta="sekundarno">
              {t("prijavi_se")}
            </Dugme>
            <Dugme href="/registracija" varijanta="zlatno">
              {t("registruj_se")}
            </Dugme>
          </div>
        </Kartica>
      )}
      {gazdinstvoFilter && (
        <Kartica padding="nema" className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-kolo-text">{t("filter_gazdinstvo", { naziv: gazdinstvoFilter.naziv })}</span>
          <Link href="/pijaca" className="inline-flex min-h-10 items-center font-medium text-kolo-green-700 hover:underline">{t("filter_gazdinstvo_sve")}</Link>
        </Kartica>
      )}
      {oglasivacFilter && (
        <Kartica padding="nema" className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-kolo-text">
            {t.rich("filter_oglasivac", { pseudonim: () => <Pseudonim className="font-semibold">{oglasivacFilter.pseudonim}</Pseudonim> })}
          </span>
          <Link href="/pijaca" className="inline-flex min-h-10 items-center font-medium text-kolo-green-700 hover:underline">{t("filter_gazdinstvo_sve")}</Link>
        </Kartica>
      )}
      <PijacaKlijent
        listings={oglasi}
        imaJos={imaJos}
        ukupno={ukupno}
        gazdinstvoId={gazdinstvoFilter?.id ?? null}
        oglasivacId={oglasivacFilter?.id ?? null}
        isVerified={isVerified}
        prijavljen={!!session?.user}
        imaOglas={imaOglas}
        posmatracMaloletan={posmatrac?.maloletan ?? false}
        // Dete Kola piše po deca čl. 22; dete sa roditeljem samo prijateljima.
        detePise={!!posmatrac?.maloletan && posmatrac.stanje === "AKTIVNO"}
        deteSaRoditeljem={deteSaRoditeljem}
        deteSmeSaOdraslima={
          // 🔴 Uz prekidač ide i uzrasna granica (deca čl. 22 st. 4): do 15 dete sa
          // punoletnima ne komunicira, pa mu se dugme „Kontaktiraj" na tuđem
          // oglasu ne sme nuditi ni kad je prekidač uključen.
          !!posmatrac && smeSaOdraslima(posmatrac) && posmatrac.dozvolaOdrasli
        }
        initialKat={initialKat}
        pracene={pracene}
        mojaLokacija={korisnik?.location ?? null}
      />
    </Stranica>
  );
}
