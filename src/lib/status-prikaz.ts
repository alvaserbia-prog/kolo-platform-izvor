/**
 * Podaci za karticu statusa (`OznakaStatusa`, set 4.8.2) — serverski ulaz ekrana.
 *
 * Status se ne izvodi ovde: dolazi iz jezgra (`ucitajStatus` u `protokol/status.ts`).
 * Ovde se dodaje samo ono što kartica pored statusa kaže:
 *
 *  - za korisnika sa ZRNOM — da mu je ZRNO zamrznuto (Pravilnik čl. 29 st. 1;
 *    dokaz stvarnosti čl. 31 st. 2);
 *  - za gosta Kola sa ZRNOM — da ga ne aktivira (Pravilnik čl. 22 st. 3, 23 st. 2).
 */
import { prisma } from "@/lib/prisma";
import { ucitajStatus, type StatusUcesnika } from "@/lib/protokol/status";
import type { ZrnoPolozaj } from "@/components/OznakaStatusa";

export type PrikazStatusa = {
  status: StatusUcesnika;
  zrno: ZrnoPolozaj;
};

export async function prikazStatusa(userId: string): Promise<PrikazStatusa | null> {
  const status = await ucitajStatus(userId);
  if (!status) return null;

  let zrno: ZrnoPolozaj = null;
  if (status === "KORISNIK" || status === "CLAN_BEZ_POTVRDE") {
    const z = await prisma.zrnoStanje.findUnique({ where: { userId }, select: { slobodno: true, aktivno: true } });
    if ((z?.slobodno ?? 0) + (z?.aktivno ?? 0) > 0) {
      zrno = status === "KORISNIK" ? "ZAMRZNUTO" : "BEZ_POTVRDE";
    }
  }
  return { status, zrno };
}
