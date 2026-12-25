import { prisma } from "@/lib/prisma";
import { emailLayout, esc, posaljiEmailRaw } from "@/lib/email";
import { prevedi } from "@/lib/prevod-servera";
import { kontrolniBrojTeksta, zaglavljePrimerka } from "./pokroviteljstvo-dobrima";

/**
 * Potpis ugovora o NOVČANOM pokroviteljstvu (Pravilnik o pokroviteljstvu i donacijama čl. 20
 * st. 1 → postupak iz čl. 32 st. 1; odluka vlasnika 24.12.2026, br. 8): jedno dugme sa sopstvenog
 * naloga, bez koda sa mejla i bez kvačica. Beleže se vreme i kontrolni broj snimljenog teksta, a
 * primerak ide davaocu i podnosiocu.
 *
 * 🔴 Potpis NE upisuje POEN — kod novca se POEN beleži tek pri potvrdi prijema
 * uplate (`potvrdiPrijavu`, čl. 20 st. 3). 🔴 Ne beleže se IP adresa ni podaci o uređaju.
 */
export class PotpisGreska extends Error {
  status: number;
  constructor(poruka: string, status = 400) {
    super(poruka);
    this.status = status;
  }
}

/** Potpis → POTPISANA, vreme i kontrolni broj teksta, primerak. */
export async function potpisiPrijavuNovca(id: string, userId: string) {
  const p = await prisma.pokroviteljPrijava.findUnique({
    where: { id },
    select: {
      podnosilacId: true, status: true, ugovorTekst: true,
      podnosilac: { select: { email: true, jezik: true, pseudonim: true } },
      upis: { select: { kontaktEmail: true } },
    },
  });
  if (!p) throw new PotpisGreska("Prijava nije pronađena.", 404);
  if (p.podnosilacId !== userId) throw new PotpisGreska("Nije tvoja prijava.", 403);
  if (p.status !== "CEKA_POTPIS") throw new PotpisGreska("Prijava nije u stanju čekanja potpisa.", 409);

  const sada = new Date();
  const kontrolniBroj = kontrolniBrojTeksta(p.ugovorTekst);
  const r = await prisma.pokroviteljPrijava.updateMany({
    where: { id, status: "CEKA_POTPIS" },
    data: { status: "POTPISANA", potpisanoAt: sada, kontrolniBroj, potpisKodHash: null, potpisKodIstice: null },
  });
  if (r.count === 0) throw new PotpisGreska("Ugovor je već potpisan.", 409);

  await posaljiPrimerak({
    ugovorTekst: p.ugovorTekst,
    potpisanoAt: sada,
    kontrolniBroj,
    kontaktEmail: p.upis?.kontaktEmail ?? null,
    podnosilac: p.podnosilac,
  });
  return { kontrolniBroj };
}

async function posaljiPrimerak(p: {
  ugovorTekst: string;
  potpisanoAt: Date;
  kontrolniBroj: string;
  kontaktEmail: string | null;
  podnosilac: { email: string | null; jezik: string | null; pseudonim: string };
}) {
  const telo = (jezik: string) => [
    esc(zaglavljePrimerka(jezik, p.potpisanoAt, p.kontrolniBroj)),
    ...p.ugovorTekst.split("\n").filter((r) => r.trim()).map((r) => esc(r)),
  ];
  try {
    if (p.kontaktEmail) {
      await posaljiEmailRaw(
        p.kontaktEmail,
        prevedi("sr", "vauceri.mejl_primerak_naslov"),
        emailLayout({
          naslov: prevedi("sr", "vauceri.mejl_primerak_naslov"),
          telo: [prevedi("sr", "postaniPokrovitelj.mejl_primerak_davalac"), ...telo("sr")],
          jezik: "sr",
        }),
        "primerak-ugovora-novac",
      );
    }
    if (p.podnosilac.email && p.podnosilac.email !== p.kontaktEmail) {
      const jezik = p.podnosilac.jezik ?? "sr";
      await posaljiEmailRaw(
        p.podnosilac.email,
        prevedi(jezik, "vauceri.mejl_primerak_naslov"),
        emailLayout({
          naslov: prevedi(jezik, "vauceri.mejl_primerak_naslov"),
          pozdrav: p.podnosilac.pseudonim,
          telo: [prevedi(jezik, "vauceri.mejl_primerak_podnosilac"), ...telo(jezik)],
          jezik,
        }),
        "primerak-ugovora-novac",
      );
    }
  } catch (e) {
    console.error("[pokroviteljstvo] primerak ugovora nije poslat", e);
  }
}
