import { prisma } from "@/lib/prisma";
import { mestaPredaje, prikazMestaPredaje } from "@/lib/mesta-pravila";
import { dohvatiIpsConfig, pozivNaBrojPrijave, prikazPozivNaBroj } from "@/lib/placanje/ips-qr";
import { RACUN_FONDACIJE } from "@/lib/placanje/racun-fondacije";
import { NACRT_ZAMENJEN, iskorisceniVauceriUpisa } from "@/lib/protokol/pokroviteljstvo-dobrima";

/*
 * Ugovori na strani firme ili gazdinstva. Zovu ih strana `/postani-pokrovitelj/[upisId]` i
 * rute `GET /api/pokroviteljstvo/dobra` i `GET /api/pokroviteljstvo/prijava`.
 */

/**
 * Ugovori o dobrima i iskorišćeni vaučeri; `null` kad korisnik ne vodi taj upis.
 *
 * 🔴 Ne vraća kodove vaučera ni bilo šta o imaocima osim pseudonima uz iskorišćen vaučer —
 * nikad id, ime ni mejl. 🔴 Uz vrednost ugovora (dinari) se ne vraća broj POEN-a.
 */
export async function dobraUpisa(ja: string, upisId: string) {
  const upis = upisId
    ? await prisma.upisPokrovitelja.findUnique({ where: { id: upisId }, select: { vlasnikUserId: true } })
    : null;
  // Ugovore vidi samo korisnik koji vodi upis.
  if (!upis || upis.vlasnikUserId !== ja) return null;

  const ugovori = await prisma.ugovorDobra.findMany({
    // Nacrt zamenjen novim pre potpisa se ne prikazuje.
    where: { upisId, OR: [{ odbijenoRazlog: null }, { odbijenoRazlog: { not: NACRT_ZAMENJEN } }] },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, naziv: true, opis: true, brojVaucera: true, cenaPoJedinici: true, cenaUValuti: true, valuta: true, vrednostRsd: true, podnosilacId: true,
      mesto: true, adresaPredaje: true, dodatnaMestaPredaje: true, dodatneAdresePredaje: true, logoUrl: true, status: true, odbijenoRazlog: true, ugovorTekst: true, potpisanoAt: true,
      kontrolniBroj: true, vaziDo: true, createdAt: true, potpisKodIstice: true,
      // Set 5.1.3 (donacije čl. 29 st. 1): javna provera cene — bilten i cene pijaca.
      stipsCena: true, stipsKategorija: true, stipsJedinica: true, stipsBiltenBroj: true, stipsBiltenUrl: true,
      stipsDatumObjave: true, stipsPijace: true,
    },
  });
  const ids = ugovori.map((u) => u.id);
  const [stanja, iskorisceni] = await Promise.all([
    prisma.vaucer.groupBy({
      by: ["ugovorId", "status"],
      where: { ugovorId: { in: ids } },
      _count: { _all: true },
    }),
    iskorisceniVauceriUpisa(upisId),
  ]);

  return {
    ugovori: ugovori.map(({ podnosilacId, dodatnaMestaPredaje, dodatneAdresePredaje, ...u }) => {
      const broj = (s: string) =>
        stanja.find((x) => x.ugovorId === u.id && x.status === s)?._count._all ?? 0;
      return {
        ...u,
        mestaPrikaz: mestaPredaje({ ...u, dodatnaMestaPredaje, dodatneAdresePredaje }).map(prikazMestaPredaje),
        // Potpisuje samo podnosilac prijave (čl. 32 st. 1).
        mojPotpis: podnosilacId === ja,
        vrednostRsd: Number(u.vrednostRsd),
        // Cena onako kako je upisana, u valuti davaoca.
        cena: Number(u.cenaUValuti ?? u.cenaPoJedinici),
        stipsCena: u.stipsCena == null ? null : Number(u.stipsCena),
        stipsDatumObjave: u.stipsDatumObjave?.toISOString() ?? null,
        stipsPijace: (u.stipsPijace as { pijaca: string; cena: number }[] | null) ?? null,
        potpisanoAt: u.potpisanoAt?.toISOString() ?? null,
        vaziDo: u.vaziDo?.toISOString() ?? null,
        createdAt: u.createdAt.toISOString(),
        potpisKodIstice: u.potpisKodIstice?.toISOString() ?? null,
        vauceri: {
          slobodno: broj("SLOBODAN"),
          dodeljeno: broj("DODELJEN"),
          iskorisceno: broj("ISKORISCEN"),
          isteklo: broj("ISTEKAO") + broj("NEIZVRSEN"),
        },
      };
    }),
    iskorisceni,
   };
}

/** Sopstvene prijave novčanog pokroviteljstva, po upisu ako je dat. */
export async function novcanePrijave(ja: string, upisId: string | null) {
  const prijave = await prisma.pokroviteljPrijava.findMany({
    where: { podnosilacId: ja, ...(upisId ? { upisId } : {}) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      vrstaDavaoca: true,
      naziv: true,
      pib: true,
      bpg: true,
      maticniBroj: true,
      adresaSedista: true,
      zastupnikImePrezime: true,
      zastupnikFunkcija: true,
      vrstaDonacije: true,
      vrednostRsd: true,
      logoUrl: true,
      ugovorTekst: true,
      status: true,
      odbijenoRazlog: true,
      potpisanoAt: true,
      potvrdjenoAt: true,
      createdAt: true,
      // Set 5.0.9 (donacije čl. 20 st. 2): poseban poziv na broj i potvrda o uplati.
      pozivBroj: true,
      pozivNaBroj: true,
      potvrdaPoslataAt: true,
    },
  });

  return {
    prijave: prijave.map((p) => ({
      ...p,
      vrednostRsd: Number(p.vrednostRsd),
      potpisanoAt: p.potpisanoAt?.toISOString() ?? null,
      potvrdjenoAt: p.potvrdjenoAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      pozivBroj: undefined,
      pozivNaBroj: p.vrstaDonacije === "NOVAC" ? prikazPozivNaBroj(pozivNaBrojPrijave(p)) : null,
      potvrdaPoslata: p.potvrdaPoslataAt !== null,
      potvrdaPoslataAt: undefined,
    })),
    racun: (dohvatiIpsConfig()?.racun ?? RACUN_FONDACIJE).replace(/^(\d{3})(\d{13})(\d{2})$/, "$1-$2-$3"),
   };
}
