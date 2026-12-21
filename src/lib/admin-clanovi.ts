import { prisma } from "@/lib/prisma";
import { Prisma, TipKorisnika, UserStatus } from "@/generated/prisma/client";
import { TIP_PO_USLOVU } from "@/lib/protokol/potvrda-poen";
import { PRAG_VERIFIKACIJE } from "@/lib/status-ucesnika-pravila";

/**
 * Brojevi članova za prve dve kartice admin panela.
 *
 * 🔴 „Registrovani" je ISTI uslov kao broj članova na `/pocetna` (`deaktiviranAt: null`)
 * — obrisan nalog ostaje red u bazi (pseudonimizacija, ne brisanje; na njemu visi
 * istorija zapisa), pa bi `user.count()` bez uslova pokazao jednog više nego početna.
 *
 * Prvi red: ukupno = registrovani + brisani (NALOZI, ne učesnici);
 * suspendovani su podskup registrovanih (nalog postoji, privremeno je zaključan).
 * Drugi red razlaže registrovane: redovni (verifikovani) + novi (korisnici) =
 * registrovani.
 *
 * „Aktivni" su podskup redovnih (početni članovi uključeni): verifikovan učesnik koji
 * ima i PRVI POTVRĐEN DOPRINOS — isti trag učešća koji otključava POEN po potvrdi
 * (dokaz stvarnosti čl. 19), pa se tipovi emisija čitaju iz `TIP_PO_USLOVU`, ne
 * prepisuju. Naziv je samo naziv kartice u panelu, ne status člana.
 *
 * Razlaganje po statusu iz akata (korisnik, gost Kola, član Kola, čuvar Kola,
 * osnivač) daje `brojeviStatusa()`.
 */
export async function brojeviClanova() {
  const registrovan = { deaktiviranAt: null };
  const redovan = { ...registrovan, ...USLOVI_STATUSA.verifikovan };
  const [ukupno, registrovani, brisani, suspendovani, redovni, novi, aktivni] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: registrovan }),
    prisma.user.count({ where: { deaktiviranAt: { not: null } } }),
    prisma.user.count({ where: { ...registrovan, status: UserStatus.SUSPENDED } }),
    prisma.user.count({ where: redovan }),
    prisma.user.count({ where: { ...registrovan, ...USLOVI_STATUSA.korisnik } }),
    prisma.user.count({
      where: {
        ...redovan,
        wallet: { is: { incomingTx: { some: { type: { in: Object.values(TIP_PO_USLOVU) } } } } },
      },
    }),
  ]);
  return { ukupno, registrovani, brisani, suspendovani, redovni, novi, aktivni };
}

export type BrojeviClanova = Awaited<ReturnType<typeof brojeviClanova>>;

// ─── Status učesnika kao Prisma uslov (set 4.8.2) ────────────────────────────
//
// 🔴 Prisma prevod `statusUcesnika()` iz `status-ucesnika-pravila.ts` — isti redosled
// provera: osnivač, pa verifikovanost (`verified && indeks ≥ PRAG_VERIFIKACIJE`), pa
// potvrđenost (`potvrdjenAt`), pa čuvar (`NOSILAC_ZRNA`). Ako se pravilo promeni,
// ovaj prevod mora s njim.

const NIJE_OSNIVAC = { jeOsnivac: false } as const;
const VERIFIKOVAN_NE_OSNIVAC = {
  ...NIJE_OSNIVAC,
  verified: true,
  indeksStvarnosti: { gte: PRAG_VERIFIKACIJE },
} as const;

// Osnivač čiji status nije prestao (`prestaoStatus`: isključen ili ugašen nalog nema
// status ni kad je osnivač). Ostalima to drži keš, koji `preracunajStatusNaloga` gasi.
const OSNIVAC_ZIV = {
  jeOsnivac: true,
  status: { not: UserStatus.EXCLUDED },
  deaktiviranAt: null,
} satisfies Prisma.UserWhereInput;
const OSNIVAC_PRESTAO: Prisma.UserWhereInput = {
  jeOsnivac: true,
  OR: [{ status: UserStatus.EXCLUDED }, { deaktiviranAt: { not: null } }],
};

export const USLOVI_STATUSA = {
  /** Korisnik: nije verifikovan (Pravilnik čl. 28 st. 1); i osnivač kome je status prestao. */
  korisnik: {
    OR: [
      { jeOsnivac: false, OR: [{ verified: false }, { indeksStvarnosti: { lt: PRAG_VERIFIKACIJE } }] },
      OSNIVAC_PRESTAO,
    ],
  },
  /** Verifikovan: gost Kola, član Kola, čuvar Kola, osnivač. */
  verifikovan: {
    OR: [OSNIVAC_ZIV, { verified: true, indeksStvarnosti: { gte: PRAG_VERIFIKACIJE } }],
  },
  /** Gost Kola (Pravilnik čl. 28 st. 3; dokaz stvarnosti čl. 6). */
  bezPotvrde: { ...VERIFIKOVAN_NE_OSNIVAC, potvrdjenAt: null },
  /** Član Kola (Pravilnik čl. 28) — potvrđen, bez ZRNA. */
  clanKola: {
    ...VERIFIKOVAN_NE_OSNIVAC,
    potvrdjenAt: { not: null },
    tipKorisnika: { not: TipKorisnika.NOSILAC_ZRNA },
  },
  /** Čuvar Kola (Pravilnik čl. 22 st. 2) — potvrđen i drži ZRNO; osnivač se broji zasebno. */
  cuvar: {
    ...VERIFIKOVAN_NE_OSNIVAC,
    potvrdjenAt: { not: null },
    tipKorisnika: TipKorisnika.NOSILAC_ZRNA,
  },
  /** Osnivač (dokaz stvarnosti čl. 29; Pravilnik čl. 58). */
  osnivac: OSNIVAC_ZIV,
} satisfies Record<string, Prisma.UserWhereInput>;

/**
 * Broj učesnika po statusu iz akata (set 4.8.2). Podrazumevano nad registrovanim
 * nalozima (`deaktiviranAt: null`, isto kao admin kartice); za merenje stanja sistema
 * pozivalac daje uslov aktivnog naloga (`docs/merenje-stanja.md`).
 */
export async function brojeviStatusa(uslovNaloga: Prisma.UserWhereInput = { deaktiviranAt: null }) {
  const n = (w: Prisma.UserWhereInput) => prisma.user.count({ where: { AND: [uslovNaloga, w] } });
  const [korisnici, bezPotvrde, clanoviKola, cuvari, osnivaci] = await Promise.all([
    n(USLOVI_STATUSA.korisnik),
    n(USLOVI_STATUSA.bezPotvrde),
    n(USLOVI_STATUSA.clanKola),
    n(USLOVI_STATUSA.cuvar),
    n(USLOVI_STATUSA.osnivac),
  ]);
  return { korisnici, bezPotvrde, clanoviKola, cuvari, osnivaci };
}

export type BrojeviStatusa = Awaited<ReturnType<typeof brojeviStatusa>>;
