import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { greska } from "@/lib/greska-api";
import {
  PORUKA_DEO_NIJE_OTVOREN,
  PORUKA_MESTO_UZ_DETE,
  deoOtvoren,
  drzavaMesta,
  type DeoSistema,
  type Drzava,
} from "@/lib/drzava-pravila";

/**
 * Delovi sistema otvoreni licima koja žive van Srbije — serverska strana (Pravilnik o
 * KOLO sistemu čl. 53 st. 4 i 5, set 5.2.8). Pravila su u `drzava-pravila.ts`.
 *
 * 🔴 Ekran nije poslednja reč: stavka menija i napomena na stranici samo objašnjavaju,
 * a radnju u delu koji licu nije otvoren odbija OVAJ fajl, na ulazu svake rute kojom
 * se u taj deo stupa (donacija, vaučer, pokroviteljstvo, nabavka, zadatak, Tim Kola,
 * zadruga, program podrške, nalog deteta, prijava gazdinstva i pristupanje gazdinstvu).
 * Brana `drzava-izvor.test.ts` drži spisak ruta.
 *
 * Šta se NE odbija: pravo na prigovor, na uvid u sopstvene podatke i na prestanak
 * statusa (čl. 53 st. 4), povlačenje pristanka i sve što lice već ima iz vremena dok je
 * živelo u Srbiji — to prestaje po sopstvenim pravilima, a novo se ne otvara.
 */

/** Država u kojoj lice živi, po mestu sa naloga (čl. 53 st. 5). Bez mesta: Srbija. */
export async function drzavaNaloga(userId: string): Promise<Drzava> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { location: true } });
  return drzavaMesta(u?.location);
}

/** Razlog zbog koga nalog ne može u deo sistema, ili `null` kad je deo otvoren. */
export async function razlogZatvorenogDela(userId: string, deo: DeoSistema): Promise<string | null> {
  const drzava = await drzavaNaloga(userId);
  if (drzava === "RS" || deoOtvoren(deo, drzava)) return null;
  return PORUKA_DEO_NIJE_OTVOREN[drzava];
}

/**
 * Za rute: gotov odgovor 403 kad deo sistema nalogu nije otvoren, inače `null`.
 *
 *   const zatvoreno = await proveriDeoSistema(session.user.id, "DONACIJE");
 *   if (zatvoreno) return zatvoreno;
 */
export async function proveriDeoSistema(userId: string, deo: DeoSistema): Promise<NextResponse | null> {
  const razlog = await razlogZatvorenogDela(userId, deo);
  return razlog ? await greska(razlog, 403) : null;
}

/**
 * Upis mesta uz nalog (profil, spisak za poziv): razlog odbijanja ili `null`.
 *
 * Nalozi dece nisu otvoreni državi van Srbije, pa se mesto u toj državi ne upisuje
 * uz nalog deteta ni uz nalog roditelja sa povezanim detetom. Bez ovoga bi se zabrana
 * otvaranja i preuzimanja naloga deteta zaobilazila promenom mesta posle povezivanja.
 */
export async function razlogProtivMesta(userId: string, novoMesto: string | null): Promise<string | null> {
  const drzava = drzavaMesta(novoMesto);
  if (drzava === "RS" || deoOtvoren("DECA", drzava)) return null;
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { maloletan: true, _count: { select: { roditeljstvaKaoRoditelj: true } } },
  });
  if (!u) return null;
  return u.maloletan || u._count.roditeljstvaKaoRoditelj > 0 ? PORUKA_MESTO_UZ_DETE[drzava] : null;
}
