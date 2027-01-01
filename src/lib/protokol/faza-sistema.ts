/**
 * Faza sistema — automatski prelaz iz Faze 1 u Fazu 2 (Pravilnik čl. 41; Pravilnik o Gornjem Kolu čl. 3).
 *
 * Faza 1: pravila Protokola postavlja osnivač u saradnji sa Fondacijom.
 * Faza 2: pravila Protokola utvrđuju se na predlog Gornjeg Kola, koji UO usvaja svojim aktom (Pravilnik čl. 41, 46).
 *
 * Prelaz iz Faze 1 u Fazu 2 nastupa AUTOMATSKI po dostizanju praga od 1.000.000
 * evidentiranih POEN-a u sistemu (Pravilnik čl. 41 st. 1 — obračunski ekvivalent: stanje Protokola
 * od −1.000.000). Dostizanje praga istovremeno aktivira mogućnost upisa ZRNA
 * i uspostavlja Gornje Kolo.
 *
 * Aktivacija ZrnoKanal.isActive je jednosmerni proces — kada se postavi na
 * true, ostaje true (Gornje Kolo postoji od trenutka aktivacije pa nadalje).
 */

import { prisma } from "@/lib/prisma";

const PROTOKOL_WALLET_ID = "banka-singleton";

/** Prag prelaza Faze 1 → Faze 2 (Pravilnik čl. 41 st. 1); živi u `faza-sistema-pravila.ts`. */
import { PRAG_FAZE_2_POEN } from "@/lib/faza-sistema-pravila";
export { PRAG_FAZE_2_POEN };
import { promilZaUkupnoPoena } from "@/lib/zrno-upis-pravila";

export type FazaSistema = "FAZA_1" | "FAZA_2";

export interface FazaStatus {
  faza: FazaSistema;
  ukupnoPoenEvidentirano: number;
  prag: number;
  kanalAktivan: boolean;
  kanalAktiviranAt: Date | null;
  preslaNaFazu2SadasnjomProverom: boolean;
}

/**
 * Vraća ukupan broj evidentiranih POEN-a u sistemu (= |balance| Protokola,
 * po zero-sum invarijanti, Pravilnik čl. 17).
 */
export async function ukupnoEvidentiranoPoen(): Promise<number> {
  const protokol = await prisma.wallet.findUnique({
    where: { id: PROTOKOL_WALLET_ID },
    select: { balance: true },
  });
  return Math.abs(protokol?.balance ?? 0);
}

/**
 * Proverava da li je dostignut prag prelaza i, ako jeste, aktivira ZRNO tržište
 * (uspostavlja Gornje Kolo). Bezbedno je pozivati više puta — ako je tržište
 * već aktivno, ne radi ništa.
 *
 * Poziva se iz noćne emisije nakon obračuna (kad se zna konačno stanje POEN-a
 * za obračunski period).
 */
export async function proveriIAktivirajFazu2(): Promise<FazaStatus> {
  const ukupno = await ukupnoEvidentiranoPoen();
  const kanal = await prisma.zrnoKanal.findUnique({
    where: { id: "singleton" },
  });

  const kanalVecAktivan = kanal?.isActive ?? false;
  let preslaSada = false;
  let kanalAktiviranAt = kanal?.activatedAt ?? null;

  if (ukupno >= PRAG_FAZE_2_POEN && !kanalVecAktivan) {
    const sada = new Date();
    await prisma.zrnoKanal.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", isActive: true, activatedAt: sada },
      update: { isActive: true, activatedAt: sada },
    });
    preslaSada = true;
    kanalAktiviranAt = sada;
    console.log(
      `[faza-sistema] PRELAZ FAZA_1 → FAZA_2: ukupno ${ukupno.toLocaleString("sr-RS")} POEN, prag ${PRAG_FAZE_2_POEN.toLocaleString("sr-RS")}. Kanal upisa i otpisa ZRNA otvoren.`
    );
  }

  return {
    faza: ukupno >= PRAG_FAZE_2_POEN ? "FAZA_2" : "FAZA_1",
    ukupnoPoenEvidentirano: ukupno,
    prag: PRAG_FAZE_2_POEN,
    kanalAktivan: preslaSada || kanalVecAktivan,
    kanalAktiviranAt,
    preslaNaFazu2SadasnjomProverom: preslaSada,
  };
}

/**
 * Podiže stepen upisa ZRNA prema ukupnom broju POEN-a na kraju obračunskog perioda
 * (Pravilnik čl. 22 st. 4); važi od narednog perioda. Ako je pređeno više pragova,
 * upisuje najviši. 🔴 Samo podiže: uslov `lt` ne pušta vraćanje na manji deo kad
 * ukupan broj POEN-a opadne. Ovo je jedino mesto koje kolonu menja.
 */
export async function podigniStepenUpisaZrna(): Promise<{ promil: number; podignut: boolean }> {
  const promil = promilZaUkupnoPoena(await ukupnoEvidentiranoPoen());
  const r = await prisma.zrnoKanal.updateMany({
    where: { id: "singleton", promilUpisa: { lt: promil } },
    data: { promilUpisa: promil },
  });
  return { promil, podignut: r.count > 0 };
}

/**
 * Vraća trenutni status faze bez izmena (read-only). Koristi se za prikaz.
 */
export async function dohvatiFazuStatus(): Promise<FazaStatus> {
  const ukupno = await ukupnoEvidentiranoPoen();
  const kanal = await prisma.zrnoKanal.findUnique({
    where: { id: "singleton" },
  });
  return {
    faza: ukupno >= PRAG_FAZE_2_POEN ? "FAZA_2" : "FAZA_1",
    ukupnoPoenEvidentirano: ukupno,
    prag: PRAG_FAZE_2_POEN,
    kanalAktivan: kanal?.isActive ?? false,
    kanalAktiviranAt: kanal?.activatedAt ?? null,
    preslaNaFazu2SadasnjomProverom: false,
  };
}
