import { jeDomace } from "@/lib/domaca-hrana-pravila";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { SITE_NAME, SITE_DESCRIPTION, absoluteUrl } from "@/lib/seo";
import OglasDetalj from "../../(app)/pijaca/[id]/OglasDetalj";
import { pocetakDana } from "@/lib/potvrde-dnevno-pravila";
import { smeDaSalje } from "@/lib/doprinos-pravila";
import { jeNadoknada, raspolozivo } from "@/lib/protokol/nadoknada";
import { smePokrenutiRazgovor } from "@/lib/nov-clan-pravila";

// og:image se ovde NE navodi — obezbeđuje ga susedni `opengraph-image.tsx`
// (1200×630 PNG sa fotografijom oglasa, uz og:image:width/height/type), jedini
// oblik koji Viber i Messenger pouzdano prikazuju pri PRVOM deljenju linka.
// Twitter/X bez sopstvene slike pada nazad na og:image.

/** Oglas, jednom po zahtevu: isti red treba i naslovu kartice (`generateMetadata`) i strani. */
const ucitajOglas = cache(async (id: string) =>
  prisma.marketplaceListing.findUnique({
    where: { id },
    include: {
      seller: { select: { id: true, pseudonim: true, verified: true, proizvodjacHrane: { select: { status: true } } } },
    },
  }),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await ucitajOglas(id);
  if (!listing) return {};

  // Opis sa kartice (početni deo), fallback na opšti opis sistema.
  const opis = (listing.description?.trim() || SITE_DESCRIPTION).slice(0, 200);
  const putanja = `/pijaca/${id}`;

  return {
    title: { absolute: `${listing.title} — ${SITE_NAME}` },
    description: opis,
    alternates: { canonical: putanja },
    openGraph: {
      type: "website",
      url: absoluteUrl(putanja),
      siteName: SITE_NAME,
      title: listing.title,
      description: opis,
    },
    twitter: {
      card: "summary_large_image",
      title: listing.title,
      description: opis,
    },
  };
}

/** Da li par već ima razgovor — u njemu nov član sme da piše bez novog limita. */
async function imaRazgovor(a: string, b: string): Promise<boolean> {
  const [user1Id, user2Id] = [a, b].sort();
  const k = await prisma.konverzacija.findUnique({
    where: { user1Id_user2Id: { user1Id, user2Id } },
    select: { id: true },
  });
  return k !== null;
}

/** Koliko je novih razgovora posmatrač danas pokrenuo (dnevni limit novog člana). */
async function pokrenutihDanas(userId: string): Promise<number> {
  return prisma.konverzacija.count({ where: { pokrenuoId: userId, createdAt: { gte: pocetakDana() } } });
}

export default async function OglasPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await sesija();
  const { id } = await params;

  const posmatracId = session?.user?.id ?? null;
  const uKolu = session?.user?.verified ?? false;

  // Podaci o posmatraču ne čekaju oglas.
  const [listing, ja, danasPokrenuto] = await Promise.all([
    ucitajOglas(id),
    posmatracId
      ? prisma.user.findUnique({
          where: { id: posmatracId },
          select: { tipKorisnika: true, wallet: { select: { id: true, balance: true } } },
        })
      : null,
    // Dnevni limit važi samo za onoga ko nije u Kolu.
    posmatracId && !uKolu ? pokrenutihDanas(posmatracId) : 0,
  ]);

  if (!listing) notFound();

  const prodavac = listing.seller;

  /**
   * Sme li posmatrač da pokrene razgovor povodom oglasa. Ista funkcija odlučuje i u
   * ruti `POST /api/poruke`, pa se dugme i ruta ne mogu razići.
   */
  const razgovor = posmatracId
    ? smePokrenutiRazgovor(
        uKolu || (await imaRazgovor(posmatracId, prodavac.id)),
        // Nov član sa stranice oglasa: povod je ovaj oglas (Uslovi čl. 14 st. 2).
        { povodOglasom: true, pokrenutihDanas: danasPokrenuto },
      )
    : ({ ok: false, razlog: "", status: 403 } as const);

  /**
   * Sme li posmatrač da prepiše POEN oglašivaču — ista pravila kojima odlučuje
   * `/api/transfer` (`smeDaSalje`; nadoknada zatvara prepis). Dugme je samo prečica, odluku i dalje donosi ruta.
   *
   * Nudi se samo kad posmatrač ima šta da prepiše: raspoloživo stanje umanjeno za
   * ograničeni iznos (donacije čl. 6 st. 7), isto kao u `izvrsiPrepis`. Pri stanju 0
   * `jeNadoknada` je `false`, pa je dugme stajalo i onome ko nema nijedan POEN.
   */
  const smePrepisati = (() => {
    if (!posmatracId || posmatracId === prodavac.id) return false;
    if (!ja?.wallet) return false;
    if (!smeDaSalje(ja.tipKorisnika)) return false;
    if (jeNadoknada(ja.wallet.balance)) return false;
    return raspolozivo(ja.wallet.balance) > 0;
  })();

  return (
    <OglasDetalj
      oglas={{
        id: listing.id,
        title: listing.title,
        description: listing.description,
        tip: listing.tip,
        cenaTip: listing.cenaTip,
        price: listing.price,
        cenaDo: listing.cenaDo,
        category: listing.category,
        images: listing.images,
        location: listing.location ?? null,
        dodatnaMesta: listing.dodatnaMesta ?? [],
        // Kontakt (telefon) se ne šalje klijentu osim verifikovanima (Politika čl. 12 st. 2) —
        // ne sme „procuriti" kroz props ni za neverifikovane, čak i da se ne renderuje.
        phone: session?.user?.verified ? (listing.phone ?? null) : null,
        status: listing.status,
        createdAt: listing.createdAt.toISOString(),
        sellerId: listing.seller.id,
        sellerPseudonim: listing.seller.pseudonim,
        sellerVerified: listing.seller.verified,
        domace: jeDomace(listing),
        domacaHrana: listing.domacaHranaAt !== null,
        isMine: listing.seller.id === session?.user?.id,
        pregledi: listing.pregledi,
        // Razlog uklanjanja se saopštava vlasniku (Uslovi čl. 29 st. 2), ne javnosti.
        uklonjenRazlog:
          listing.seller.id === session?.user?.id ? (listing.uklonjenRazlog ?? null) : null,
      }}
      isVerified={uKolu}
      jePrijavljen={!!session?.user}
      smePisati={razgovor.ok}
      smePrepisati={smePrepisati}
      natpisPanela={(await getTranslations("admin"))("panel_naslov")}
    />
  );
}
