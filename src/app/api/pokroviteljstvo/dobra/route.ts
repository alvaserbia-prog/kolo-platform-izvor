import { NextRequest, NextResponse } from "next/server";
import { greska, greskaPoPoljima } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { prisma } from "@/lib/prisma";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { MAX_MESTA_PREDAJE, mestaPredaje, prikazMestaPredaje } from "@/lib/mesta-pravila";
import { razresiNaselje } from "@/lib/naselje";
import {
  procitajPredmetDobra,
  NACRT_ZAMENJEN,
  podnesiPrijavu,
  iskorisceniVauceriUpisa,
  odgovorNaGresku,
} from "@/lib/protokol/pokroviteljstvo-dobrima";

/**
 * GET  /api/pokroviteljstvo/dobra?upisId= — ugovori o pokroviteljstvu dobrima i
 *      uslugama upisa koji vodi prijavljeni korisnik (stranica pokrovitelja), uz
 *      iskorišćene vaučere sa pseudonimom imaoca i pseudonimom onoga ko je potvrdio
 *      (nabavke čl. 34 st. 1–2).
 * POST /api/pokroviteljstvo/dobra — „Novi vaučer“ (donacije čl. 28) iz ODOBRENOG upisa
 *      (čl. 18 st. 3): `{ upisId, opis, brojVaucera, cenaPoJedinici, mesta: [{ mesto, adresa,
 *      tacka }] }`. Podaci o davaocu se ovde NE primaju — snimak su upisa. Odgovor nosi id
 *      nacrta koji čeka potpis; greške dolaze sve odjednom, po poljima (`polja`).
 *
 * 🔴 Stranica pokrovitelja ne dobija kodove vaučera ni bilo šta o imaocima osim
 * pseudonima uz iskorišćen vaučer — nikad id, ime ni mejl.
 * 🔴 Uz vrednost ugovora (dinari) se ovde ne vraća broj POEN-a.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const upisId = req.nextUrl.searchParams.get("upisId") ?? "";
  const upis = upisId
    ? await prisma.upisPokrovitelja.findUnique({ where: { id: upisId }, select: { vlasnikUserId: true } })
    : null;
  // Ugovore vidi samo korisnik koji vodi upis.
  if (!upis || upis.vlasnikUserId !== session.user.id) return await greska("Upis nije pronađen.", 404);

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

  return NextResponse.json({
    ugovori: ugovori.map(({ podnosilacId, dodatnaMestaPredaje, dodatneAdresePredaje, ...u }) => {
      const broj = (s: string) =>
        stanja.find((x) => x.ugovorId === u.id && x.status === s)?._count._all ?? 0;
      return {
        ...u,
        mestaPrikaz: mestaPredaje({ ...u, dodatnaMestaPredaje, dodatneAdresePredaje }).map(prikazMestaPredaje),
        // Potpisuje samo podnosilac prijave (čl. 32 st. 1).
        mojPotpis: podnosilacId === session.user.id,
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
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "POKROVITELJSTVO_DOBRA");
  if (zatvoreno) return zatvoreno;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  const upisId = typeof body.upisId === "string" ? body.upisId : "";
  // Naselje iz šifarnika; mesto van spiska ide prazno, pa ga pravilo vraća kao grešku tog polja.
  const mesta = (Array.isArray(body.mesta) ? body.mesta : []).slice(0, MAX_MESTA_PREDAJE + 1).map((m) => {
    const x = (m ?? {}) as { mesto?: unknown; adresa?: unknown; tacka?: unknown };
    return { mesto: razresiNaselje(x.mesto) ?? "", adresa: x.adresa, tacka: x.tacka };
  });

  // Valuta cene ide po državi upisa; pravo na upis i pripadnost Kolu proverava servis.
  const upis = await prisma.upisPokrovitelja.findUnique({ where: { id: upisId }, select: { drzava: true } });
  const provera = procitajPredmetDobra(
    {
      opis: body.opis, brojVaucera: body.brojVaucera, cenaPoJedinici: body.cenaPoJedinici,
      mesto: mesta[0]?.mesto, adresaPredaje: mesta[0]?.adresa,
      dodatnaMestaPredaje: mesta.slice(1).map(({ mesto, adresa }) => ({ mesto, adresa })),
      tackePredaje: mesta.map((m) => m.tacka ?? { lat: "", lng: "" }),
    },
    drzavaDavaoca(upis?.drzava),
  );
  if (!provera.ok) return await greskaPoPoljima(provera.razlog, provera.greske);

  try {
    const u = await podnesiPrijavu(session.user.id, upisId, provera.podaci, mesta[0].mesto);
    return NextResponse.json({ ok: true, id: u.id, ugovorTekst: u.ugovorTekst }, { status: 201 });
  } catch (e) {
    return await odgovorNaGresku(e);
  }
}
