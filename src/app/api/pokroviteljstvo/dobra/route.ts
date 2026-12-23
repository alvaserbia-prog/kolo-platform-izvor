import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { prisma } from "@/lib/prisma";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { mestaPredaje, prikazMestaPredaje } from "@/lib/mesta-pravila";
import { razresiNaselje, PORUKA_MESTO_IZ_SPISKA } from "@/lib/naselje";
import {
  procitajPredmetDobra,
  proveriDokaze,
  podnesiPrijavu,
  iskorisceniVauceriUpisa,
  odgovorNaGresku,
  type DokazUlaz,
} from "@/lib/protokol/pokroviteljstvo-dobrima";

/**
 * GET  /api/pokroviteljstvo/dobra?upisId= — ugovori o pokroviteljstvu dobrima i
 *      uslugama upisa koji vodi prijavljeni korisnik (stranica pokrovitelja), uz
 *      iskorišćene vaučere sa pseudonimom imaoca i pseudonimom onoga ko je potvrdio
 *      (nabavke čl. 34 st. 1–2).
 * POST /api/pokroviteljstvo/dobra — prijava (donacije čl. 28) iz ODOBRENOG upisa
 *      (čl. 18 st. 3), multipart: `upisId`, opis, broj vaučera, cena, mesto i adresa
 *      predaje, izjava o propisima + `cenovnik` (jedna ili više fotografija
 *      cenovnika). Podaci o davaocu se ovde NE primaju — snimak su upisa.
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
  // Ugovore vidi samo korisnik koji vodi upis — zaposleni ih ne vidi (čl. 32 st. 3).
  if (!upis || upis.vlasnikUserId !== session.user.id) return await greska("Upis nije pronađen.", 404);

  const ugovori = await prisma.ugovorDobra.findMany({
    where: { upisId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, naziv: true, vrsta: true, opis: true, brojVaucera: true, vrednostRsd: true, podnosilacId: true,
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
  // Pripadnost Kolu proverava servis uz upis (čl. 28 st. 1, set 5.1.2): korisnik koji nije u
  // Kolu podnosi prijavu kao zakonski zastupnik, preduzetnik ili nosilac gazdinstva iz upisa.

  const fd = await req.formData().catch(() => null);
  if (!fd) return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);

  const polja: Record<string, unknown> = {};
  for (const k of ["vrsta", "opis", "brojVaucera", "cenaPoJedinici", "adresaPredaje", "izjavaPropisi", "jeHrana", "vrstaHrane", "opisProizvodnje", "stalnihRadnika", "vrstaGrla", "brojGrla", "povrsinaHa", "plastenikHa", "udeoHrane", "ishranaKrava", "kavezi", "organskiSertifikat", "djubrenje", "zastita", "izjavaPodataka"]) {
    const v = fd.get(k);
    if (typeof v === "string") polja[k] = v;
  }
  const upisId = fd.get("upisId");
  if (typeof upisId !== "string" || !upisId) return await greska("Prijava se podnosi iz upisa pokrovitelja.", 400);

  const mesto = razresiNaselje(fd.get("mesto"));
  if (!mesto) return await greska(PORUKA_MESTO_IZ_SPISKA, 400);
  polja.mesto = mesto;

  // Set 5.0.6 — dodatna mesta predaje, odnosno pružanja (čl. 28 st. 2 t. 5): parovi
  // „dodatnoMesto" / „dodatnaAdresa" istim redom; svako mesto iz šifarnika naselja.
  const dodatnaMesta = fd.getAll("dodatnoMesto");
  const dodatneAdrese = fd.getAll("dodatnaAdresa");
  const dodatna: { mesto: string; adresa: unknown }[] = [];
  for (let i = 0; i < dodatnaMesta.length; i++) {
    const m = razresiNaselje(dodatnaMesta[i]);
    if (!m) return await greska(PORUKA_MESTO_IZ_SPISKA, 400);
    dodatna.push({ mesto: m, adresa: dodatneAdrese[i] });
  }
  polja.dodatnaMestaPredaje = dodatna;
  // Tačne tačke mesta predaje, za prvo i svako dodatno mesto istim redom (prazno = centar naselja).
  const tackeLat = fd.getAll("tackaLat");
  const tackeLng = fd.getAll("tackaLng");
  polja.tackePredaje = tackeLat.map((lat, i) => ({ lat, lng: tackeLng[i] }));

  // Valuta cene ide po državi upisa; pravo na upis proverava servis.
  const upis = await prisma.upisPokrovitelja.findUnique({ where: { id: upisId }, select: { drzava: true } });
  const provera = procitajPredmetDobra(polja, drzavaDavaoca(upis?.drzava));
  if (!provera.ok) return await greska(provera.razlog, 400);

  // Dokaz cene je SAMO fotografija cenovnika (čl. 28 st. 2 t. 4), za firmu i gazdinstvo.
  const fajlovi: File[] = [];
  for (const f of fd.getAll("cenovnik")) if (f instanceof File && f.size > 0) fajlovi.push(f);
  const dokaz = proveriDokaze(fajlovi.map((f) => ({ vrsta: "CENOVNIK" as const, tip: f.type, velicina: f.size })));
  if (!dokaz.ok) return await greska(dokaz.razlog, 400);

  const dokazi: DokazUlaz[] = [];
  for (const f of fajlovi) {
    dokazi.push({
      vrsta: "CENOVNIK",
      nazivFajla: f.name || "cenovnik",
      contentType: f.type,
      sadrzaj: Buffer.from(await f.arrayBuffer()),
    });
  }

  try {
    const u = await podnesiPrijavu(session.user.id, upisId, provera.podaci, mesto, dokazi);
    return NextResponse.json({ ok: true, id: u.id }, { status: 201 });
  } catch (e) {
    return await odgovorNaGresku(e);
  }
}
