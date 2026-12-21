import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { prisma } from "@/lib/prisma";
import {
  MIN_IPS_RSD,
  ipsAktivno,
  dohvatiIpsConfig,
  pozivNaBrojZaDonaciju,
  jePozivDonacije,
  sklopiIpsString,
} from "@/lib/placanje/ips-qr";
import { BEZ_NIVOA } from "@/lib/donacija-pravila";
import { RACUN_FONDACIJE } from "@/lib/placanje/racun-fondacije";
import { proveriDaJeDeoPoceo } from "@/lib/protokol/pocetak-delova";

/**
 * GET — informacije za prikaz IPS sekcije (da li je konfigurisano + javni
 * podaci primaoca i limiti). Dok račun nije podešen, `konfigurisan=false` i
 * klijent prikaže poruku „uskoro".
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);

  const cfg = dohvatiIpsConfig();
  if (!cfg || !ipsAktivno()) {
    return NextResponse.json({ konfigurisan: false });
  }
  return NextResponse.json({
    konfigurisan: true,
    racun: cfg.racun,
    primalac: cfg.primalac,
    minRSD: MIN_IPS_RSD,
    maxRSD: cfg.maxRSD,
  });
}

/**
 * POST — najava donacije (set 5.0.9). Svaka donacija dobija POSEBAN poziv na broj
 * (donacije čl. 4 st. 3): model 97 nad "1" + redni broj zapisa, bez nula (06.12.2026). Vraća podatke za uplatu
 * (primalac, račun, iznos, svrha, poziv na broj) i, kad je IPS podešen, IPS string za
 * QR. Bez IPS-a radi nalog za prenos sa računa — isti podaci, bez QR koda.
 * POEN se ovde NE evidentira: donator posle uplate šalje potvrdu (`/api/donacije/potvrda`).
 *
 * 🔴 Najava se ne prepisuje i ne ističe (set 5.3.0): postojeća najava bez potvrde vraća 409
 * sa svojim podacima, a nova nastaje tek kad donator postojeću otkaže (`otkaziId`).
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Deo koji još nije počeo (Z1): radnju odbija server.
  const nijePoceo = await proveriDaJeDeoPoceo("DONACIJE");
  if (nijePoceo) return nijePoceo;
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "DONACIJE");
  if (zatvoreno) return zatvoreno;
  // Donirati sme i korisnik koga niko nije uveo u Kolo (R-01, mera M-9).

  const cfg = dohvatiIpsConfig();
  const ips = cfg && ipsAktivno() ? cfg : null;

  let body: { iznosRSD?: unknown; javno?: unknown; otkaziId?: unknown };
  try {
    body = await req.json();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }

  const iznosRSD = Math.round(Number(body.iznosRSD));
  const max = ips?.maxRSD ?? Number.MAX_SAFE_INTEGER;
  if (!Number.isFinite(iznosRSD) || iznosRSD < MIN_IPS_RSD) {
    return await greska(`Najmanji iznos donacije je ${MIN_IPS_RSD.toLocaleString("sr-RS")} RSD (Pravilnik o pokroviteljstvu i donacijama čl. 3).`, 400);
  }

  // Javna donacija (default) nosi POEN i javno ime; anonimna ne nosi POEN.
  const javno = body.javno !== false;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      wallet: { select: { id: true } },
      podaci: { select: { punoIme: true } },
    },
  });
  if (!user?.wallet) {
    return await greska("Korisnik nema zapis u Protokolu.", 400);
  }

  // Javna donacija zahteva uneto ime i prezime (čl. 7 st. 1) — provera PRE najave.
  if (javno && !user.podaci?.punoIme?.trim()) {
    return NextResponse.json(
      {
        error:
          "Za javnu donaciju (sa POENIMA) upiši ime i prezime u profilu ili izaberi anonimnu donaciju (bez POENA).",
        trebaPunoIme: true,
      },
      { status: 400 }
    );
  }

  // 🔴 Najava se nikad tiho ne prepisuje (set 5.3.0, odluka vlasnika 06.12.2026): donator je
  // po njoj možda već uplatio. Ako postoji najava bez potvrde o uplati, donator se pita da li
  // ju je uplatio — tada šalje potvrdu za nju; ako nije, otkazuje je (`otkaziId`) i nova
  // najava dobija nov poziv na broj. Najava ne ističe.
  const postojeca = await prisma.donationRecord.findFirst({
    where: { userId: user.id, status: "PENDING", potvrdaPoslataAt: null, potvrdaHash: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, amountRSD: true, javno: true, createdAt: true, pozivBroj: true, referenceNumber: true },
  });
  if (postojeca) {
    if (body.otkaziId !== postojeca.id) {
      const iznosPostojece = Number(postojeca.amountRSD);
      const poziv = jePozivDonacije(postojeca.referenceNumber, postojeca.pozivBroj)
        ? postojeca.referenceNumber!.replace(/\D/g, "")
        : pozivNaBrojZaDonaciju(postojeca.pozivBroj);
      return NextResponse.json(
        {
          error: "Imaš najavljenu donaciju za koju još nisi poslao potvrdu o uplati.",
          postojecaNajava: {
            ...podaciZaUplatu(ips, max, postojeca.id, iznosPostojece, poziv),
            javno: postojeca.javno,
            najavljenoAt: postojeca.createdAt.toISOString(),
          },
        },
        { status: 409 },
      );
    }
    const otkazana = await prisma.donationRecord.updateMany({
      where: { id: postojeca.id, userId: user.id, status: "PENDING", potvrdaPoslataAt: null },
      data: { status: "OTKAZANA", ponistenoAt: new Date(), ponistenoById: user.id, ponistenoRazlog: "Otkazao donator pri novoj najavi" },
    });
    if (otkazana.count !== 1) return await greska("Najava je u međuvremenu promenjena. Osveži stranu.", 409);
  }

  const zapis = await prisma.donationRecord.create({
    data: {
      userId: user.id,
      amountRSD: iznosRSD,
      cumulativeRSD: 0,
      level: BEZ_NIVOA,
      poenEmitted: 0,
      javno,
      status: "PENDING",
      nacinUplate: "IPS",
      provajder: "IPS",
    },
    select: { id: true, pozivBroj: true },
  });
  // Svaka najava dobija sopstveni kratak broj (odluka vlasnika 06.12.2026).
  const pozivNaBroj = pozivNaBrojZaDonaciju(zapis.pozivBroj);
  await prisma.donationRecord.update({ where: { id: zapis.id }, data: { referenceNumber: pozivNaBroj } });

  return NextResponse.json(podaciZaUplatu(ips, max, zapis.id, iznosRSD, pozivNaBroj));
}

/** Podaci za uplatu jedne najave; QR samo dok je iznos u granici instant plaćanja. */
function podaciZaUplatu(
  ips: ReturnType<typeof dohvatiIpsConfig>,
  max: number,
  donationId: string,
  iznosRSD: number,
  pozivNaBroj: string,
) {
  const ipsString = ips && iznosRSD <= max ? sklopiIpsString({ cfg: ips, iznosRSD, pozivNaBroj }) : null;
  return {
    donationId,
    ipsString,
    racun: ips?.racun ?? RACUN_FONDACIJE,
    primalac: ips?.primalac ?? null,
    svrha: ips?.svrha ?? "Donacija",
    iznosRSD,
    model: "97",
    pozivNaBroj,
  };
}
