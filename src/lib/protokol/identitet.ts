import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { istoIme, ishodUpisa, potvrdaPoUcescu, type IshodUpisa, type IzvorIdentiteta } from "@/lib/identitet-pravila";

export * from "@/lib/identitet-pravila";

/**
 * Ime i prezime na profilu — Pravilnik o KOLO sistemu čl. 31, Politika privatnosti
 * čl. 24, Registar radnji obrade br. 21 (set 5.3.2, odluka vlasnika O5).
 *
 * 🔴 Jedan nalog, jedno ime: ime je samo `UserPodaci.punoIme`. Učešće (gazdinstvo,
 * donacija, zadruga, pokroviteljstvo, spisak za poziv) upisuje ime kroz
 * `upisiIdentitet`; donacija i pokroviteljstvo uz to daju oznaku „ime potvrđeno“.
 * Potvrđeno ime menja samo Fondacija (`ispraviIdentitet`), uz nov dokument.
 *
 * 🔴 Ime se nikad ne upisuje u opis transakcije, obaveštenje ni audit log. Briše se
 * gašenjem naloga.
 */

type Klijent = Prisma.TransactionClient | typeof prisma;

export async function upisiIdentitet(
  userId: string,
  imePrezime: string,
  izvor: IzvorIdentiteta,
  tx: Klijent = prisma,
): Promise<IshodUpisa> {
  // 🔴 Maloletni nalog: ime se ne vodi (čl. 31 st. 7), bez obzira na izvor.
  const nalog = await tx.user.findUnique({ where: { id: userId }, select: { maloletan: true } });
  if (!nalog || nalog.maloletan) return "MALOLETAN";
  const p = await tx.userPodaci.findUnique({
    where: { userId },
    select: { punoIme: true, imePotvrdjenoAt: true },
  });
  const potvrdjeno = p?.imePotvrdjenoAt ? p.punoIme : null;
  const ishod = ishodUpisa(potvrdjeno, imePrezime);
  if (ishod === "RAZLIKUJE_SE") return ishod;
  const potvrda = potvrdaPoUcescu(izvor);
  const promena = {
    // Potvrđeno ime ostaje kako je upisano; nepotvrđeno se zamenjuje novim.
    ...(potvrdjeno ? {} : { punoIme: imePrezime }),
    ...(potvrda && !potvrdjeno ? { imePotvrdjenoAt: new Date(), imePotvrdjenoIzvor: potvrda } : {}),
  };
  if (Object.keys(promena).length > 0) {
    await tx.userPodaci.upsert({ where: { userId }, update: promena, create: { userId, ...promena } });
  }
  return istoIme(p?.punoIme, imePrezime) ? "ISTO" : "UPISANO";
}

/** Ime na profilu — za administratorski tim, izvoz i proveru pri upisu. */
export async function imeNaloga(userId: string): Promise<string | null> {
  const r = await prisma.userPodaci.findUnique({ where: { userId }, select: { punoIme: true } });
  return r?.punoIme?.trim() || null;
}

/** Ime sa oznakom „ime potvrđeno“; samo ono sprečava upis drugog imena. */
export async function potvrdjenoIme(userId: string, tx: Klijent = prisma): Promise<string | null> {
  const r = await tx.userPodaci.findUnique({ where: { userId }, select: { punoIme: true, imePotvrdjenoAt: true } });
  return r?.imePotvrdjenoAt ? r.punoIme?.trim() || null : null;
}

/**
 * Izmena potvrđenog imena preko Fondacije, uz nov dokument (čl. 31 st. 3) — samo
 * superadmin. Oznaka ostaje, sa trenutkom novog poređenja.
 */
export async function ispraviIdentitet(userId: string, imePrezime: string) {
  await prisma.userPodaci.update({ where: { userId }, data: { punoIme: imePrezime, imePotvrdjenoAt: new Date() } });
}

/** Gašenje naloga (čl. 33 st. 4) — ime i oznaka se brišu. */
export async function obrisiIdentitet(userId: string, tx: Klijent = prisma) {
  await tx.userPodaci.updateMany({
    where: { userId },
    data: { punoIme: null, imePotvrdjenoAt: null, imePotvrdjenoIzvor: null, prikaziPunoIme: false },
  });
}
