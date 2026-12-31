/**
 * Čitanje razgovora — jedno mesto za stranu `/poruke`, koja podatke šalje sa sobom, i za rute
 * kojima ih pregledač osvežava (31.12.2026, `docs/brzina-sajta-2026-12-26.md`).
 *
 * 🔴 Ovde se samo čita. Primljene poruke označava pročitanim ruta `GET /api/poruke/[konvId]`,
 * kad pregledač zaista otvori razgovor, a ne strana dok se priprema.
 */
import { prisma } from "@/lib/prisma";
import { oznakaSlike } from "@/lib/slika-oglasa-pravila";

/** Koliko se poslednjih poruka razgovora prikazuje. */
export const PORUKA_U_RAZGOVORU = 50;

export type Konverzacija = {
  id: string;
  drugiId: string;
  drugiPseudonim: string;
  drugiAvatar: string | null;
  poslednjaPorukaIznos: string | null;
  poslednjaPosiljacJa: boolean;
  poslednjeVreme: string;
  neprocitano: number;
};

/** Oglas povodom kog je razgovor pokrenut. */
export type PovodRazgovora = { id: string; naslov: string; imaSliku: boolean; oznakaSlike: string | null };

export type Poruka = {
  id: string;
  tekst: string;
  moja: boolean;
  createdAt: string;
  /** Oglas povodom kog je razgovor pokrenut — kartica stoji iznad poruke. */
  oglas?: PovodRazgovora | null;
};

export type Razgovor = {
  drugiUser: { id: string; pseudonim: string; avatar: string | null } | null;
  /** Povod koji još čeka na prvu poruku — podsetnik iznad polja za kucanje. */
  povod: PovodRazgovora | null;
  mojAvatar: string | null;
  mojPseudonim: string;
  poruke: Poruka[];
};

const karticaOglasa = (o: { id: string; title: string; images: string[] }): PovodRazgovora => ({
  id: o.id,
  naslov: o.title,
  imaSliku: o.images.length > 0,
  oznakaSlike: oznakaSlike(o.images[0]),
});

/** Razgovori korisnika, od poslednjeg. */
export async function spisakRazgovora(meId: string): Promise<Konverzacija[]> {
  const konverzacije = await prisma.konverzacija.findMany({
    where: { OR: [{ user1Id: meId }, { user2Id: meId }] },
    orderBy: { lastMessageAt: "desc" },
    include: {
      user1: { select: { id: true, pseudonim: true, avatar: true } },
      user2: { select: { id: true, pseudonim: true, avatar: true } },
      poruke: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { tekst: true, posiljacId: true, createdAt: true, procitana: true },
      },
    },
  });

  return konverzacije.map((k) => {
    const drugiUser = k.user1Id === meId ? k.user2 : k.user1;
    const poslednja = k.poruke[0] ?? null;
    return {
      id: k.id,
      drugiId: drugiUser.id,
      drugiPseudonim: drugiUser.pseudonim,
      drugiAvatar: drugiUser.avatar,
      poslednjaPorukaIznos: poslednja?.tekst ?? null,
      poslednjaPosiljacJa: poslednja?.posiljacId === meId,
      poslednjeVreme: poslednja?.createdAt.toISOString() ?? k.createdAt.toISOString(),
      neprocitano: k.poruke.filter((p) => !p.procitana && p.posiljacId !== meId).length,
    };
  });
}

/** Jedan razgovor sa poslednjim porukama; `null` ako ne postoji ili korisnik nije učesnik. */
export async function ucitajRazgovor(
  konvId: string,
  ja: { id: string; pseudonim: string },
): Promise<Razgovor | null> {
  const k = await prisma.konverzacija.findUnique({
    where: { id: konvId },
    select: {
      user1Id: true,
      user2Id: true,
      user1: { select: { id: true, pseudonim: true, avatar: true } },
      user2: { select: { id: true, pseudonim: true, avatar: true } },
      povodOglas: { select: { id: true, title: true, images: true, sellerId: true } },
    },
  });
  // 🔴 Poruke se čitaju tek pošto je utvrđeno da je korisnik učesnik.
  if (!k || (k.user1Id !== ja.id && k.user2Id !== ja.id)) return null;
  const [mojNalog, drugiUser] = k.user1Id === ja.id ? [k.user1, k.user2] : [k.user2, k.user1];

  // Poslednje poruke: čitaju se od najnovije, a prikazuju od najstarije. Do 31.12.2026. su se
  // uzimale prve, pa se nove posle pedesete ne bi videle.
  const poruke = await prisma.poruka.findMany({
    where: { konverzacijaId: konvId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PORUKA_U_RAZGOVORU,
    select: {
      id: true,
      tekst: true,
      posiljacId: true,
      createdAt: true,
      // Povod razgovora: kartica oglasa stoji iznad poruke kojom je pokrenut,
      // da se i posle mesec dana zna o čemu se pričalo.
      oglas: { select: { id: true, title: true, images: true } },
    },
  });

  return {
    drugiUser,
    povod: k.povodOglas && k.povodOglas.sellerId !== ja.id ? karticaOglasa(k.povodOglas) : null,
    mojAvatar: mojNalog.avatar,
    mojPseudonim: ja.pseudonim,
    poruke: poruke.reverse().map((p) => ({
      id: p.id,
      tekst: p.tekst,
      moja: p.posiljacId === ja.id,
      createdAt: p.createdAt.toISOString(),
      oglas: p.oglas ? karticaOglasa(p.oglas) : null,
    })),
  };
}
