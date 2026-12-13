import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  smeVidetiPseudonimOglasivaca,
  usloviVidljivostiOglasa,
} from "@/lib/protokol/deca";
import type { Ucesnik } from "@/lib/deca-pravila";
import { idPrijatelja } from "@/lib/protokol/prijateljstva";
import { GAZDINSTVO_ZA_OZNAKU, jeDomace } from "@/lib/protokol/gazdinstvo";
import { razresiKorisnikaIzAdrese } from "@/lib/pseudonim";

/** Koliko oglasa Pijaca učitava odjednom; ostali stižu na „Pokaži još". */
export const OGLASA_PO_STRANI = 60;

/**
 * Jedan ulaz za spisak Pijace: prvu stranu čita `src/app/pijaca/page.tsx`, a
 * naredne `GET /api/pijaca/jos` (dugme „Pokaži još"). 🔴 Obe staze moraju da
 * prođu kroz isti upit, jer je spisak prikaz oglasa (pravilo 14): vidljivost
 * oglasa deteta (Pravilnik o učešću dece čl. 24), pseudonim oglašivača za dete sa
 * roditeljem (čl. 5 st. 1 t. 2), filter gazdinstva (Pravilnik o gazdinstvima
 * čl. 18–19) i filter oglašivača (`vidljivOglasivac`) važe i za drugu i za desetu stranu.
 *
 * Redosled je od najnovijeg (`createdAt`, pa `id` za oglase iz iste milisekunde),
 * a nastavak se traži po `id`-u poslednjeg prikazanog oglasa.
 */
export async function ucitajOglasePijace({
  posmatrac,
  gazdinstvoId = null,
  oglasivacId = null,
  posleId = null,
}: {
  posmatrac: Ucesnik | null;
  /** Već provereno odobreno gazdinstvo (`odobrenoGazdinstvo`), ili `null`. */
  gazdinstvoId?: string | null;
  /** Već proveren oglašivač (`vidljivOglasivac`), ili `null`. */
  oglasivacId?: string | null;
  /** `id` poslednjeg oglasa koji je klijent već dobio; `null` za prvu stranu. */
  posleId?: string | null;
}) {
  const uslov: Prisma.MarketplaceListingWhereInput = gazdinstvoId
    ? {
        status: "ACTIVE",
        gazdinstvoId,
        seller: {
          AND: [
            usloviVidljivostiOglasa(posmatrac),
            { clanstvaGazdinstva: { some: { gazdinstvoId, status: "ODOBREN" } } },
          ],
        },
      }
    : oglasivacId
      ? { status: "ACTIVE", sellerId: oglasivacId, seller: usloviVidljivostiOglasa(posmatrac) }
      : { status: "ACTIVE", seller: usloviVidljivostiOglasa(posmatrac) };

  const redovi = await prisma.marketplaceListing.findMany({
    where: uslov,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(posleId ? { cursor: { id: posleId }, skip: 1 } : {}),
    // Jedan više od strane: ako stigne, postoji i sledeća strana.
    take: OGLASA_PO_STRANI + 1,
    select: {
      id: true, title: true, description: true, tip: true,
      cenaTip: true, price: true, cenaDo: true,
      category: true, images: true, location: true, dodatnaMesta: true, createdAt: true,
      sellerId: true,
      alkoholnoPice: true,
      seller: { select: { pseudonim: true, verified: true, maloletan: true } },
      gazdinstvo: GAZDINSTVO_ZA_OZNAKU,
    },
  });

  const imaJos = redovi.length > OGLASA_PO_STRANI;
  const strana = imaJos ? redovi.slice(0, OGLASA_PO_STRANI) : redovi;

  // Dete sa roditeljem oglase vidi BEZ pseudonima oglašivača, osim oglasa svojih
  // prijatelja, i piše samo prijateljima (Pravilnik o učešću dece čl. 5 st. 1 t. 2).
  const deteSaRoditeljem = !!posmatrac?.maloletan && posmatrac.stanje === "POVEZANO";
  const prijatelji = deteSaRoditeljem && posmatrac ? new Set(await idPrijatelja(posmatrac.id)) : new Set<string>();

  const oglasi = strana.map((l) => ({
    id: l.id,
    title: l.title,
    description: l.description,
    tip: l.tip,
    cenaTip: l.cenaTip,
    price: l.price,
    cenaDo: l.cenaDo,
    category: l.category,
    slike: l.images.length,
    location: l.location ?? null,
    dodatnaMesta: l.dodatnaMesta ?? [],
    createdAt: l.createdAt.toISOString(),
    sellerId: l.sellerId,
    sellerPseudonim: smeVidetiPseudonimOglasivaca(posmatrac, l.sellerId, prijatelji)
      ? l.seller.pseudonim
      : null,
    sellerPrijatelj: deteSaRoditeljem && prijatelji.has(l.sellerId) && l.sellerId !== posmatrac?.id,
    sellerVerified: l.seller.verified,
    sellerMaloletan: l.seller.maloletan,
    domace: jeDomace(l),
  }));

  // Tačan broj oglasa na karticama „Ponude" i „Potražnja" (13.12.2026: broj učitanih
  // sa „+" nije govorio koliko oglasa ima). Broji se istim uslovom kao spisak, pa
  // vidljivost oglasa deteta i filteri važe i za broj; računa se samo uz prvu stranu.
  const ukupno = posleId
    ? null
    : await Promise.all([
        prisma.marketplaceListing.count({ where: uslov }),
        prisma.marketplaceListing.count({ where: { AND: [uslov, { tip: "POTRAZNJA" }] } }),
      ]).then(([sve, potraznja]) => ({ ponuda: sve - potraznja, potraznja }));

  return { oglasi, imaJos, ukupno };
}

/**
 * Oglasi jednog korisnika (`?oglasivac=<pseudonim ili id>`) — veza „Pogledaj sve oglase ovog
 * korisnika" sa profila (09.12.2026). Filter važi samo kad posmatrač sme da vidi pseudonim
 * tog oglašivača i kad su mu oglasi tog oglašivača vidljivi (oglas deteta, čl. 24); inače se
 * tiho ne primenjuje, pa Pijaca ne otkriva ništa što bez filtera ne bi.
 */
export async function vidljivOglasivac(adresa: string | null | undefined, posmatrac: Ucesnik | null) {
  if (!adresa) return null;
  const id = await razresiKorisnikaIzAdrese(adresa);
  if (!id) return null;
  const deteSaRoditeljem = !!posmatrac?.maloletan && posmatrac.stanje === "POVEZANO";
  const prijatelji = deteSaRoditeljem && posmatrac ? new Set(await idPrijatelja(posmatrac.id)) : new Set<string>();
  if (!smeVidetiPseudonimOglasivaca(posmatrac, id, prijatelji)) return null;
  return prisma.user.findFirst({
    where: { AND: [{ id }, usloviVidljivostiOglasa(posmatrac)] },
    select: { id: true, pseudonim: true },
  });
}

/** Oglasi u ime jednog gazdinstva (`?gazdinstvo=<id>`): samo odobreno gazdinstvo. */
export async function odobrenoGazdinstvo(id: string | null | undefined) {
  if (!id) return null;
  return prisma.gazdinstvo.findFirst({
    where: { id, status: "ODOBRENO" },
    select: { id: true, naziv: true },
  });
}
