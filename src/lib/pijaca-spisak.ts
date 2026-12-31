import { oznakaSlike } from "@/lib/slika-oglasa-pravila";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { jeDomace } from "@/lib/domaca-hrana-pravila";
import { razresiKorisnikaIzAdrese } from "@/lib/pseudonim";
import { drzavaMesta, type Drzava } from "@/lib/drzava-pravila";
import { mestaOglasa } from "@/lib/mesta-pravila";
import type { Kategorija } from "@/lib/kategorije";
import { mestoOdgovara } from "@/lib/naselje";
import { najblizaUdaljenost, type Koordinate } from "@/lib/udaljenost";

/** Koliko oglasa Pijaca učitava odjednom; ostali stižu na „Pokaži još". */
export const OGLASA_PO_STRANI = 60;

/** Broj oglasa po kategoriji (slug), odvojeno za ponude i potražnju. */
export type BrojPoKategoriji = Record<"ponuda" | "potraznja", Record<string, number>>;

/**
 * Jedan ulaz za spisak Pijace: prvu stranu čita `src/app/pijaca/page.tsx`, a
 * naredne `GET /api/pijaca/jos` (dugme „Pokaži još"). 🔴 Obe staze moraju da
 * prođu kroz isti upit, jer je spisak prikaz oglasa (pravilo 14): filter gazdinstva
 * (Pravilnik o gazdinstvima čl. 18–19) i filter oglašivača (`vidljivOglasivac`) važe
 * i za drugu i za desetu stranu.
 *
 * Redosled je od najnovijeg (`createdAt`, pa `id` za oglase iz iste milisekunde),
 * a nastavak se traži po `id`-u poslednjeg prikazanog oglasa.
 */
export async function ucitajOglasePijace({
  oglasivacId = null,
  posleId = null,
  pretraga = null,
  drzava = null,
  mesto = null,
  domace = false,
  radijus = null,
  kategorije = [],
}: {
  /** Već proveren oglašivač (`vidljivOglasivac`), ili `null`. */
  oglasivacId?: string | null;
  /** `id` poslednjeg oglasa koji je klijent već dobio; `null` za prvu stranu. */
  posleId?: string | null;
  /**
   * Pretraga među SVIM oglasima (186, 20.12.2026): naslov, opis i mesto. Bez nje bi
   * pretraga na ekranu gledala samo učitane strane, pa stariji oglas ne bi bio nađen.
   */
  pretraga?: string | null;
  /** Filter države, među SVIM oglasima: učitane strane ne moraju da sadrže nijedan. */
  drzava?: Drzava | null;
  /** Naziv mesta ili njegov deo (`mestoOdgovara`), među SVIM oglasima; vraća sve odjednom. */
  mesto?: string | null;
  /** Filter „Samo DOMAĆE", među SVIM oglasima; isto pravilo kao `jeDomace`. */
  domace?: boolean;
  /**
   * Filter udaljenosti, među SVIM oglasima. Vraća sve oglase u krugu odjednom (bez
   * strana), jer se ređaju od najbližeg, a ne po datumu.
   */
  radijus?: { od: Koordinate; km: number } | null;
  /**
   * Filter kategorija, među SVIM oglasima (28.12.2026: ranije se biralo samo među učitanim).
   * Vraća sve oglase tih kategorija odjednom, da „Prikaži N oglasa" bude tačno.
   */
  kategorije?: Kategorija[];
}) {
  const osnov: Prisma.MarketplaceListingWhereInput = oglasivacId
    ? { status: "ACTIVE", sellerId: oglasivacId }
    : { status: "ACTIVE" };
  const q = pretraga?.trim().slice(0, 100) || null;
  let uslov: Prisma.MarketplaceListingWhereInput = q
    ? {
        AND: [
          osnov,
          {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { location: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      }
    : osnov;

  if (domace) {
    uslov = { AND: [uslov, { domacaHranaAt: { not: null }, seller: { proizvodjacHrane: { status: "ODOBREN" } } }] };
  }

  if (kategorije.length > 0) uslov = { AND: [uslov, { category: { in: kategorije } }] };

  // Država, mesto i udaljenost čitaju se iz naziva mesta, i to iz svih mesta oglasa, pa se
  // biraju u kodu: baza ne ume da traži deo teksta unutar niza `dodatnaMesta`.
  if (drzava || mesto || radijus) {
    const mesta = await prisma.marketplaceListing.findMany({
      where: uslov,
      select: { id: true, location: true, dodatnaMesta: true },
    });
    const izabrani = mesta
      .filter((l) => {
        const sva = mestaOglasa(l);
        if (drzava && !sva.some((m) => drzavaMesta(m) === drzava)) return false;
        if (mesto && !sva.some((m) => mestoOdgovara(m, mesto))) return false;
        if (!radijus) return true;
        const d = najblizaUdaljenost(radijus.od, sva);
        return d !== null && d <= radijus.km;
      })
      .map((l) => l.id);
    uslov = { AND: [uslov, { id: { in: izabrani } }] };
  }

  const sveOdjednom = !!radijus || !!mesto || kategorije.length > 0;
  const prvaBezFiltera = !(posleId || q || drzava || mesto || domace || radijus || kategorije.length > 0);
  const [redovi, poKategoriji] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where: uslov,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(posleId ? { cursor: { id: posleId }, skip: 1 } : {}),
      // Jedan više od strane: ako stigne, postoji i sledeća strana.
      take: sveOdjednom ? undefined : OGLASA_PO_STRANI + 1,
      select: {
        id: true, title: true, description: true, tip: true,
        cenaTip: true, price: true, cenaDo: true,
        category: true, images: true, location: true, dodatnaMesta: true, createdAt: true,
        sellerId: true,
        domacaHranaAt: true,
        seller: { select: { pseudonim: true, verified: true, proizvodjacHrane: { select: { status: true } } } },
      },
    }),
    // Tačan broj oglasa na karticama „Ponude" i „Potražnja" (13.12.2026: broj učitanih
    // sa „+" nije govorio koliko oglasa ima) i uz svaku kategoriju (28.12.2026). Broji se
    // istim uslovom kao spisak; računa se samo uz prvu stranu bez filtera.
    prvaBezFiltera
      ? prisma.marketplaceListing
          .groupBy({ by: ["tip", "category"], where: uslov, _count: { _all: true } })
          .then((grupe) => {
            const zbir: BrojPoKategoriji = { ponuda: {}, potraznja: {} };
            for (const g of grupe) zbir[g.tip === "POTRAZNJA" ? "potraznja" : "ponuda"][g.category] = g._count._all;
            return zbir;
          })
      : null,
  ]);

  const imaJos = !sveOdjednom && redovi.length > OGLASA_PO_STRANI;
  const strana = imaJos ? redovi.slice(0, OGLASA_PO_STRANI) : redovi;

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
    oznakaSlike: oznakaSlike(l.images[0]),
    location: l.location ?? null,
    dodatnaMesta: l.dodatnaMesta ?? [],
    createdAt: l.createdAt.toISOString(),
    sellerId: l.sellerId,
    sellerPseudonim: l.seller.pseudonim,
    sellerVerified: l.seller.verified,
    domace: jeDomace(l),
  }));

  return { oglasi, imaJos, poKategoriji };
}

/**
 * Oglasi jednog korisnika (`?oglasivac=<pseudonim ili id>`) — veza „Pogledaj sve oglase ovog
 * korisnika" sa profila (09.12.2026). Adresa koja ne vodi ni do jednog naloga se tiho
 * ne primenjuje.
 */
export async function vidljivOglasivac(adresa: string | null | undefined) {
  if (!adresa) return null;
  const id = await razresiKorisnikaIzAdrese(adresa);
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, select: { id: true, pseudonim: true } });
}
