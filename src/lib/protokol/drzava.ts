import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { greska } from "@/lib/greska-api";
import {
  PORUKA_DEO_NIJE_OTVOREN,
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
 * zadruga, program podrške, prijava gazdinstva i pristupanje gazdinstvu).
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
