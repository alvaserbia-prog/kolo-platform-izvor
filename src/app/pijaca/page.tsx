import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { pageMetadata } from "@/lib/seo";
import { parsirajKatParam } from "@/lib/kategorije";
import PijacaKlijent from "@/app/(app)/pijaca/PijacaKlijent";
import { ucitajOglasePijace, vidljivOglasivac } from "@/lib/pijaca-spisak";
import { brojVauceraUPonudi } from "@/lib/protokol/ponuda-vaucera";
import { vauceriPrograma } from "@/lib/protokol/lanac";
import { spisakVaucera } from "@/lib/protokol/vauceri-spisak";
import { pocetni } from "@/lib/pocetni";
import { davaociZaposlenog } from "@/lib/protokol/pokroviteljstvo-dobrima";
import { mojiUpisi } from "@/lib/protokol/upis-pokrovitelja";
import { deoOtvorenZaMesto, drzavaMesta } from "@/lib/drzava-pravila";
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
  searchParams: Promise<{ kat?: string; oglasivac?: string; tip?: string }>;
}) {
  const session = await sesija();
  const t = await getTranslations("pijaca");

  // Predizabrane kategorije iz URL-a (?kat=slug1,slug2) — deljivi linkovi, SSR.
  const { kat, oglasivac: oglasivacParam, tip } = await searchParams;
  const initialKat = parsirajKatParam(kat);

  const isVerified = session?.user?.verified ?? false;

  // Prva strana i „Pokaži još" (`GET /api/pijaca/jos`) idu kroz isti upit, `ucitajOglasePijace`.
  // Oglasi jednog korisnika (?oglasivac=<pseudonim ili id>) — veza „Pogledaj sve oglase
  // ovog korisnika" sa profila (09.12.2026). Proveru (`vidljivOglasivac`) deli sa „Pokaži još".
  const naVaucerima = tip === "VAUCERI";

  // Spisak čeka samo oglašivača; ostalo se čita uporedo sa njima.
  const spisakOglasa = async () => {
    const oglasivacFilter = await vidljivOglasivac(oglasivacParam);
    return { oglasivacFilter, ...(await ucitajOglasePijace({ oglasivacId: oglasivacFilter?.id ?? null })) };
  };

  const [{ oglasivacFilter, oglasi, imaJos, poKategoriji }, brojVaucera, upisi, davaoci, korisnik, imaOglas, pocetniVauceri, pocetniProgram] = await Promise.all([
    spisakOglasa(),
    brojVauceraUPonudi(session?.user.id ?? null),
    session ? mojiUpisi(session.user.id) : [],
    session ? davaociZaposlenog(session.user.id) : [],
    // Praćene kategorije (čip „Samo praćene") + lokacija iz profila
    // (početna referenca za filter udaljenosti).
    session
      ? prisma.user.findUnique({
          where: { id: session.user.id },
          select: { location: true, praceneKategorije: { select: { category: true } } },
        })
      : null,
    // Traka „Postavi svoj prvi oglas" stoji samo dok korisnik nema nijedan oglas
    // (29.11.2026: ostajala je i posle objave).
    session && !isVerified
      ? prisma.marketplaceListing.count({ where: { sellerId: session.user.id } }).then((n) => n > 0)
      : true,
    // Ko je došao pravo na tab Vaučeri, dobija ih sa stranom; ostalima se ne čitaju.
    naVaucerima ? pocetni("vauceri", spisakVaucera(session?.user.id ?? null)) : null,
    naVaucerima && session ? pocetni("lanac", vauceriPrograma(session.user.id)) : null,
  ]);
  const pracene = korisnik?.praceneKategorije.map((p) => p.category) ?? [];
  // Dugme „Očitaj vaučer“ (425, Z14) vide ko vodi odobren upis i radnik koga je odredio.
  // Ovlašćenje i dalje proverava server.
  const ocitavaVaucere = upisi.some((u) => u.status === "ODOBREN" && !u.obrisanAt) || davaoci.length > 0;
  // Lice iz države kojoj vaučeri nisu otvoreni vidi napomenu na tabu (Pravilnik čl. 53 st. 4).
  const vauceriZatvoreni =
    session && !deoOtvorenZaMesto("VAUCERI", korisnik?.location) ? drzavaMesta(korisnik?.location) : null;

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
        poKategoriji={poKategoriji}
        brojVaucera={brojVaucera}
        ocitavaVaucere={ocitavaVaucere}
        vauceriZatvoreni={vauceriZatvoreni}
        oglasivacId={oglasivacFilter?.id ?? null}
        isVerified={isVerified}
        prijavljen={!!session?.user}
        imaOglas={imaOglas}
        initialKat={initialKat}
        pracene={pracene}
        mojaLokacija={korisnik?.location ?? null}
        pocetniVauceri={pocetniVauceri}
        pocetniProgram={pocetniProgram}
      />
    </Stranica>
  );
}
