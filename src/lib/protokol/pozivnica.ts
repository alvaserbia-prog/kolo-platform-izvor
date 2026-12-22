/**
 * Pozivnica — servis (dokaz stvarnosti čl. 15 st. 4; Politika privatnosti čl. 15 st. 2;
 * stavke 444–468; tok i tekstovi: `docs/novi-koncept-sajta/pozivnica-2026-12-21.md`).
 *
 * Šta se čuva: jedan zapis `Pozivnica` po pozvanom (pozvani, pozivalac, vreme otvaranja,
 * vreme „Poznajemo se" pozvanog, vreme jedinog podsetnika) i lični kod linka na nalogu
 * pozivaoca. Fondacija ne dobija broj ni imejl pozvanog i ne zna kome je link poslat.
 *
 * Zapis se briše: kad pozvani uđe u Kolo bilo kojim putem, kad ga ukloni bilo ko od njih
 * dvoje, kad jedan od naloga prestane i kad pozivalac izađe iz Kola
 * (`uskladiPozivniceSaStatusom`, iz `preracunajStatusNaloga`).
 *
 * 🔴 Upis u lanac poznanstava ide samo kroz `izvrsiVerifikacijuPozivnicom`
 * (verifikacija-service), istim jezgrom kao posle unetog koda. Bez pristanka pozvanog
 * (`poznajemoSeAt`) i izjave pozivaoca upisa nema. Brana `pozivnica-izvor.test.ts`.
 */
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { obavesti } from "@/lib/notifikacije";
import { statusUcesnika } from "@/lib/status-ucesnika-pravila";
import {
  jeIspravanKod,
  kodIzBajtova,
  smeDaPozove,
  smeDaPrimi,
  trebaPodsetnik,
  type StanjePozvanog,
} from "@/lib/pozivnica-pravila";

export * from "@/lib/pozivnica-pravila";

type Tx = Prisma.TransactionClient;
type Db = Tx | typeof prisma;

export class PozivnicaGreska extends Error {
  constructor(message: string, public statusCode: number = 400) {
    super(message);
    this.name = "PozivnicaGreska";
  }
}

const IZBOR_STATUSA = {
  id: true,
  pseudonim: true,
  jeOsnivac: true,
  verified: true,
  indeksStvarnosti: true,
  potvrdjenAt: true,
  tipKorisnika: true,
  status: true,
  deaktiviranAt: true,
} as const;

/**
 * Lični kod linka pozivnice; pravi se pri prvom prikazu i ne ističe (stavka 446).
 * Vraća `null` onome ko nije u Kolu.
 */
export async function mojKodPozivnice(userId: string): Promise<string | null> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { ...IZBOR_STATUSA, pozivnicaKod: true } });
  if (!u || !smeDaPozove(statusUcesnika(u))) return null;
  if (u.pozivnicaKod) return u.pozivnicaKod;
  for (let i = 0; i < 5; i++) {
    const kod = kodIzBajtova(crypto.randomBytes(16));
    try {
      const upisano = await prisma.user.updateMany({ where: { id: userId, pozivnicaKod: null }, data: { pozivnicaKod: kod } });
      if (upisano.count === 1) return kod;
      const sad = await prisma.user.findUnique({ where: { id: userId }, select: { pozivnicaKod: true } });
      if (sad?.pozivnicaKod) return sad.pozivnicaKod;
    } catch {
      const sad = await prisma.user.findUnique({ where: { id: userId }, select: { pozivnicaKod: true } });
      if (sad?.pozivnicaKod) return sad.pozivnicaKod;
    }
  }
  return null;
}

/** Pozivalac po kodu, ako pozivnica važi (nalog postoji i u Kolu je). */
export async function pozivalacPoKodu(kod: unknown, db: Db = prisma) {
  if (!jeIspravanKod(kod)) return null;
  const u = await db.user.findUnique({ where: { pozivnicaKod: kod }, select: IZBOR_STATUSA });
  if (!u || !smeDaPozove(statusUcesnika(u))) return null;
  return u;
}

/** Šta vidi onaj ko otvori link prijavljen (stavka 464). */
export type IshodLinka = "VEZANA" | "NE_VAZI" | "SOPSTVENA" | "VEC_U_KOLU";

/**
 * Veže nalog za pozivnicu (korak 7 toka): prijavljen kandidat Kola koji je otvorio link
 * ili je nalog otvorio preko njega. Ne javlja ništa pozivaocu — on ne vidi ništa dok
 * pozvani ne kaže „Poznajemo se". Zapis je jedan po pozvanom: nova pozivnica zamenjuje
 * raniju dok na nju nije odgovoreno; odgovorenu ne dira.
 */
export async function veziPozivnicu(pozvaniId: string, kod: unknown): Promise<{ ishod: IshodLinka; pseudonim?: string }> {
  return prisma.$transaction(async (tx) => {
    const pozivalac = await pozivalacPoKodu(kod, tx);
    if (!pozivalac) return { ishod: "NE_VAZI" as const };
    if (pozivalac.id === pozvaniId) return { ishod: "SOPSTVENA" as const };
    const ja = await tx.user.findUnique({ where: { id: pozvaniId }, select: IZBOR_STATUSA });
    if (!ja) return { ishod: "NE_VAZI" as const };
    if (!smeDaPrimi(statusUcesnika(ja))) return { ishod: "VEC_U_KOLU" as const };
    const postojeca = await tx.pozivnica.findUnique({ where: { pozvaniId } });
    if (postojeca?.poznajemoSeAt && postojeca.pozivalacId !== pozivalac.id) {
      // Na raniju pozivnicu je već odgovorio; ona ostaje.
      return { ishod: "VEZANA" as const, pseudonim: pozivalac.pseudonim };
    }
    if (!postojeca || postojeca.pozivalacId !== pozivalac.id) {
      await tx.pozivnica.deleteMany({ where: { pozvaniId } });
      await tx.pozivnica.create({ data: { pozvaniId, pozivalacId: pozivalac.id } });
    }
    await tx.user.update({ where: { id: pozvaniId }, data: { pozivnicaNevaziAt: null } });
    return { ishod: "VEZANA" as const, pseudonim: pozivalac.pseudonim };
  });
}

/** Stanje pozivnice za pozvanog: šta mu vodič, Početna i Poznanstva pokazuju. */
export async function stanjePozvanog(userId: string): Promise<StanjePozvanog> {
  const [p, u] = await Promise.all([
    prisma.pozivnica.findUnique({
      where: { pozvaniId: userId },
      select: { poznajemoSeAt: true, pozivalac: { select: { pseudonim: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { pozivnicaNevaziAt: true } }),
  ]);
  if (p) {
    return p.poznajemoSeAt
      ? { stanje: "CEKA_POZIVAOCA", pseudonim: p.pozivalac.pseudonim }
      : { stanje: "CEKA_ODGOVOR", pseudonim: p.pozivalac.pseudonim };
  }
  if (u?.pozivnicaNevaziAt) return { stanje: "NEVAZI" };
  return { stanje: "NEMA" };
}

/**
 * Odgovor pozvanog (korak 9 toka, „Kad ne ide po redu"). „Poznajemo se" je njegov
 * pristanak da ga pozivalac uvede (čl. 15 st. 4): tek sada pozivalac dobija obaveštenje i
 * vidi nadimak i mesto. „Ne poznajem ovu osobu" briše zapis, a pozivalac ne saznaje ništa.
 */
export async function odgovorPozvanog(userId: string, odgovor: "POZNAJEMO_SE" | "NE_POZNAJEM"): Promise<void> {
  const p = await prisma.pozivnica.findUnique({
    where: { pozvaniId: userId },
    select: { id: true, pozivalacId: true, poznajemoSeAt: true, pozvani: { select: { pseudonim: true } } },
  });
  if (!p) throw new PozivnicaGreska("Ova pozivnica više ne važi.", 404);
  if (odgovor === "NE_POZNAJEM") {
    await prisma.pozivnica.deleteMany({ where: { id: p.id } });
    return;
  }
  if (p.poznajemoSeAt) return;
  await prisma.pozivnica.update({ where: { id: p.id }, data: { poznajemoSeAt: new Date() } });
  try {
    await obavesti(p.pozivalacId, {
      tip: "POZIVNICA",
      kljuc: "notifikacije.pozivnica_stigao",
      parametri: { pseudonim: p.pozvani.pseudonim },
      naslov: "Neko je stigao preko tvoje pozivnice",
      tekst: `@${p.pozvani.pseudonim} kaže da te poznaje. Ako se poznajete, uvedi ga u Kolo.`,
      link: "/verifikacija#pozivnica-stigli",
      emailDugme: "Otvori Poznanstva",
    });
  } catch {
    /* obaveštenje ne obara odgovor */
  }
}

/** Pozvani sam uklanja pozivnicu (stavka 463, „Ukloni pozivnicu"). */
export async function ukloniPozivnicuPozvanog(userId: string): Promise<void> {
  await prisma.pozivnica.deleteMany({ where: { pozvaniId: userId } });
}

/** Pozvani je zatvorio obaveštenje da pozivnica više ne važi. */
export async function zatvoriNevazecu(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { pozivnicaNevaziAt: null } });
}

/** Red na spisku „Stigli preko tvoje pozivnice" (stavka 456). */
export type StigaoPrekoPozivnice = { pozvaniId: string; pseudonim: string; mesto: string | null; datum: string };

/**
 * Ko je stigao preko pozivnice ovog člana: samo oni koji su rekli „Poznajemo se" i još
 * nisu u Kolu. Mesto samo ako ga je čovek upisao.
 */
export async function stigliPrekoPozivnice(pozivalacId: string): Promise<StigaoPrekoPozivnice[]> {
  const ja = await prisma.user.findUnique({ where: { id: pozivalacId }, select: IZBOR_STATUSA });
  if (!ja || !smeDaPozove(statusUcesnika(ja))) return [];
  const lista = await prisma.pozivnica.findMany({
    where: { pozivalacId, poznajemoSeAt: { not: null } },
    orderBy: { poznajemoSeAt: "asc" },
    select: { poznajemoSeAt: true, pozvani: { select: { id: true, pseudonim: true, location: true } } },
  });
  return lista.map((p) => ({
    pozvaniId: p.pozvani.id,
    pseudonim: p.pozvani.pseudonim,
    mesto: p.pozvani.location?.trim() || null,
    datum: p.poznajemoSeAt!.toISOString(),
  }));
}

/** Koliko ih je stiglo preko pozivnice i čeka (broj uz Poznanstva i na Početnoj). */
export async function brojStiglih(pozivalacId: string): Promise<number> {
  return prisma.pozivnica.count({ where: { pozivalacId, poznajemoSeAt: { not: null } } });
}

/** Pozivalac kaže „Ne poznajem": pozvani silazi sa spiska, a njemu piše da pozivnica ne važi. */
export async function pozivalacNePoznaje(pozivalacId: string, pozvaniId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const obrisano = await tx.pozivnica.deleteMany({ where: { pozivalacId, pozvaniId } });
    if (obrisano.count > 0) {
      await tx.user.update({ where: { id: pozvaniId }, data: { pozivnicaNevaziAt: new Date() } });
    }
  });
}

/**
 * Pozivnice prate status (zove ga samo `preracunajStatusNaloga`, u istoj transakciji):
 *  - nalog je u Kolu → njegova pozivnica kao pozvanog je ispunila svrhu i briše se;
 *  - nalog nije u Kolu (izašao, isključen, ugašen) → pozivnice koje je dao prestaju, a
 *    pozvanima piše da ne važe; ugašen nalog gubi i pozivnicu koju je primio.
 */
export async function uskladiPozivniceSaStatusom(
  tx: Tx,
  userId: string,
  stanje: { uKolu: boolean; prestao: boolean },
): Promise<void> {
  if (stanje.uKolu || stanje.prestao) {
    await tx.pozivnica.deleteMany({ where: { pozvaniId: userId } });
  }
  if (!stanje.uKolu) {
    const date = await tx.pozivnica.findMany({ where: { pozivalacId: userId }, select: { pozvaniId: true } });
    if (date.length > 0) {
      await tx.pozivnica.deleteMany({ where: { pozivalacId: userId } });
      await tx.user.updateMany({
        where: { id: { in: date.map((d) => d.pozvaniId) } },
        data: { pozivnicaNevaziAt: new Date() },
      });
    }
  }
}

/**
 * Jedan podsetnik pozivaocu posle tri dana (stavka 452), iz dnevnog posla. Ne baca.
 */
export async function posaljiPodsetnikePozivnica(sada = new Date()): Promise<{ poslato: number }> {
  let poslato = 0;
  const kandidati = await prisma.pozivnica.findMany({
    where: { poznajemoSeAt: { not: null }, podsetnikAt: null },
    select: {
      id: true,
      pozivalacId: true,
      poznajemoSeAt: true,
      podsetnikAt: true,
      pozvani: { select: { pseudonim: true } },
    },
  });
  for (const p of kandidati) {
    if (!trebaPodsetnik(p, sada)) continue;
    try {
      const upisano = await prisma.pozivnica.updateMany({ where: { id: p.id, podsetnikAt: null }, data: { podsetnikAt: sada } });
      if (upisano.count === 0) continue;
      await obavesti(p.pozivalacId, {
        tip: "POZIVNICA",
        kljuc: "notifikacije.pozivnica_podsetnik",
        parametri: { pseudonim: p.pozvani.pseudonim },
        naslov: `@${p.pozvani.pseudonim} još čeka`,
        tekst: "Ako se poznajete, uvedi ga u Kolo. Ako ne, pritisni „Ne poznajem“.",
        link: "/verifikacija#pozivnica-stigli",
        emailDugme: "Otvori Poznanstva",
      });
      poslato++;
    } catch (e) {
      console.error("[pozivnica] podsetnik nije poslat", p.id, e);
    }
  }
  return { poslato };
}

/** Zapis pozivnice za izvoz podataka (Politika čl. 15 st. 2). */
export async function pozivniceZaIzvoz(userId: string) {
  const [primljena, date] = await Promise.all([
    prisma.pozivnica.findUnique({
      where: { pozvaniId: userId },
      select: { otvorenaAt: true, poznajemoSeAt: true, pozivalac: { select: { pseudonim: true } } },
    }),
    prisma.pozivnica.findMany({
      where: { pozivalacId: userId },
      select: { otvorenaAt: true, poznajemoSeAt: true, pozvani: { select: { pseudonim: true } } },
    }),
  ]);
  return {
    primljena: primljena
      ? { pozivalac: primljena.pozivalac.pseudonim, otvorena: primljena.otvorenaAt, poznajemoSe: primljena.poznajemoSeAt }
      : null,
    date: date.map((d) => ({ pozvani: d.pozvani.pseudonim, otvorena: d.otvorenaAt, poznajemoSe: d.poznajemoSeAt })),
  };
}
