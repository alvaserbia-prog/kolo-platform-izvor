/**
 * Razmene vaučerom — broj i zbir POEN-a za javne pokazatelje (odluka vlasnika
 * 07.12.2026: preuzimanje vaučera se broji u razmene i u razmenjeni POEN). Uslovi su u
 * `src/lib/razmena-brojac-pravila.ts`; ovde se samo broji.
 *
 * 🔴 Meri se samo živo (CLAUDE.md pravilo 19, `docs/merenje-stanja.md`): imalac je
 * punoletan, aktivan nalog. Druga strana je Protokol (POEN se poništava), pa se kod
 * vaučera proverava samo imalac. 🔴 Samo zbir: ništa odavde ne vraća identifikator lica
 * ni broj po licu, i upit ne grupiše po imaocu ni po davaocu. Izuzetak je spisak
 * razmena (`idZapisaRazmenaVaucerom`): on vraća zapise o poništenju, koje prikaz nosi
 * uz pseudonim imaoca, kao i svaku drugu razmenu.
 *
 * Zapis o poništenju, sa opisom i nazivom davaoca, prikazuje se uz pseudonim imaoca kao
 * svaki drugi zapis evidencije, bez posebnog pristanka (nabavke čl. 33 st. 2, set 5.3.1).
 * Opis izbrisan ranijim povlačenjem pristanka se ne vraća — red u spisku ostaje bez opisa.
 */
import { prisma } from "@/lib/prisma";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import {
  TIPOVI_RAZMENE_VAUCEROM,
  USLOV_RAZMENE_VAUCEROM,
  USLOV_RAZMENE_VAUCEROM_LANCA,
} from "@/lib/razmena-brojac-pravila";

const ZIV_PUNOLETAN = { ...USLOV_CLANA_U_SPISKU, maloletan: false } as const;

/** Najviše identifikatora u jednom `IN` upitu. */
const PAKET = 5000;

export type RazmeneVaucerom = { broj: number; poen: number };

/**
 * Broj razmena vaučerom i zbir POEN-a poništenog pri preuzimanju, od početka ili od
 * trenutka `od` (npr. ponoć za „danas“).
 */
export async function razmeneVaucerom(od?: Date): Promise<RazmeneVaucerom> {
  const [pokroviteljstvo, lanac] = await Promise.all([
    prisma.vaucer.aggregate({
      where: {
        ...USLOV_RAZMENE_VAUCEROM,
        imalac: { is: ZIV_PUNOLETAN },
        ...(od ? { dodeljenAt: { gte: od } } : {}),
      },
      _count: { _all: true },
      _sum: { ponisteno: true },
    }),
    razmeneVaucerimaLanca(od),
  ]);
  return {
    broj: pokroviteljstvo._count._all + lanac.broj,
    poen: (pokroviteljstvo._sum.ponisteno ?? 0) + lanac.poen,
  };
}

/**
 * `LanacVaucer` nema vezu ka korisniku, pa se živ imalac čita preko zapisa o
 * poništenju (`fromWallet` → korisnik). Vreme je vreme poništenja: prenet vaučer
 * zadržava trenutak prvog uzimanja.
 */
async function razmeneVaucerimaLanca(od?: Date): Promise<RazmeneVaucerom> {
  const vauceri = await prisma.lanacVaucer.findMany({
    where: USLOV_RAZMENE_VAUCEROM_LANCA,
    select: { ponistenjeTxId: true },
  });
  const ids = [...new Set(vauceri.map((v) => v.ponistenjeTxId).filter((x): x is string => !!x))];
  let broj = 0;
  let poen = 0;
  for (let i = 0; i < ids.length; i += PAKET) {
    const a = await prisma.transaction.aggregate({
      where: {
        id: { in: ids.slice(i, i + PAKET) },
        fromWallet: { user: ZIV_PUNOLETAN },
        ...(od ? { createdAt: { gte: od } } : {}),
      },
      _count: { _all: true },
      _sum: { amount: true },
    });
    broj += a._count._all;
    poen += a._sum.amount ?? 0;
  }
  return { broj, poen };
}

/**
 * Identifikatori zapisa o poništenju koji su razmena vaučerom, najnoviji prvo — za
 * spisak razmena ispod kartice. Pozivalac ih spaja sa prepisima u jednom upitu
 * (`OR`), pa redosled i broj stavki drži upit spiska.
 *
 * Kandidati su najnoviji zapisi tipova uzimanja vaučera čiji je imalac živ i
 * punoletan; od njih ostaju samo oni koje nosi vaučer po istom uslovu kao brojač
 * (neispravljen, bez prenetog vaučera lanca, bez poništenja za nepreuzete delove).
 */
export async function idZapisaRazmenaVaucerom(koliko: number): Promise<string[]> {
  const kandidati = await prisma.transaction.findMany({
    where: { type: { in: [...TIPOVI_RAZMENE_VAUCEROM] }, fromWallet: { user: ZIV_PUNOLETAN } },
    orderBy: { createdAt: "desc" },
    take: koliko * 3,
    select: { id: true },
  });
  if (kandidati.length === 0) return [];
  const ids = kandidati.map((k) => k.id);
  const [v, l] = await Promise.all([
    prisma.vaucer.findMany({
      where: { ...USLOV_RAZMENE_VAUCEROM, ponistenjeTxId: { in: ids } },
      select: { ponistenjeTxId: true },
    }),
    prisma.lanacVaucer.findMany({
      where: { ...USLOV_RAZMENE_VAUCEROM_LANCA, ponistenjeTxId: { in: ids } },
      select: { ponistenjeTxId: true },
    }),
  ]);
  const vazeci = new Set([...v, ...l].map((x) => x.ponistenjeTxId));
  return ids.filter((id) => vazeci.has(id)).slice(0, koliko);
}
