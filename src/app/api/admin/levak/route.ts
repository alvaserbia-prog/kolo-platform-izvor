import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeSuperadmin } from "@/lib/dozvole";
import { USLOV_RAZMENE } from "@/lib/razmena-brojac-pravila";
import { mestaOglasa } from "@/lib/mesta-pravila";
import { raspolozivo } from "@/lib/protokol/nadoknada";
import { zbirBrojacaPozivnice } from "@/lib/protokol/pozivnica-brojac";
import { beogradskiDan, ponocUSrbiji } from "@/lib/protokol/obracunski-dan";
import {
  drugaStranaPoruke,
  glavniBrojevi,
  izdvojiTalas,
  izracunajLevak,
  KRAJ_VODICA,
  kljucMesta,
  poNedeljama,
  prvaIDrugaRazmena,
  razgovoriSaOdgovorom,
  type GlavniUlaz,
  type KorisnikRed,
  type LevakUlaz,
} from "@/lib/levak";
import { najslabijiKorak, porediNedelje } from "@/lib/pregled-pravila";
import { razmeneVaucerom } from "@/lib/protokol/razmene-vaucerom";

/**
 * GET /api/admin/levak?od=YYYY-MM-DD&do=YYYY-MM-DD — levak jednog talasa.
 *
 * Talas su punoletni nalozi otvoreni od `od` do `do` (oba dana uključena, po
 * srpskom vremenu); bez parametara poslednjih 60 dana (da bude naloga
 * kojima je istekao rok od 30 dana). Osnivači nisu u talasu.
 *
 * Samo superadmin, kao i dnevnik aktivnosti iz kog se tri koraka izvode. Vraća
 * isključivo ZBIROVE: nijedan pseudonim, id, tekst poruke ni ko je koga zvao.
 * Iz poruka se čita samo ko je pisao, kada i da li je pročitano.
 *
 * Ruta hrani celu stranu Pregled: uz levak i poređenje poslednjih 7 dana sa prethodnih
 * 7 (`nedelja`) i živo stanje oglasa i razmena (`stanje`), oba nezavisna od izabranog
 * perioda.
 *
 * Pored levka vraća i „drugu stranu“ — da li odgovaraju oni kojima novi ljudi
 * pišu i da li su oglašivači tu. To je stanje danas (oglašivači, potražnja),
 * odnosno razgovori započeti u istom periodu.
 */

const DAN_MS = 24 * 60 * 60 * 1000;

function procitajDan(v: string | null): Date | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function upisiNajraniji(m: Map<string, Date>, id: string | null | undefined, kad: Date | null | undefined) {
  if (!id || !kad) return;
  const bilo = m.get(id);
  if (!bilo || kad < bilo) m.set(id, kad);
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || !jeSuperadmin(session.user))
    return NextResponse.json({ error: "Nemaš pristup ovome." }, { status: 403 });

  const url = new URL(req.url);
  const danas = beogradskiDan();
  const doDan = procitajDan(url.searchParams.get("do")) ?? danas;
  const odDan = procitajDan(url.searchParams.get("od")) ?? new Date(doDan.getTime() - 59 * DAN_MS);
  if (odDan > doDan) return NextResponse.json({ error: "Početak je posle kraja." }, { status: 400 });
  const od = ponocUSrbiji(odDan);
  const doIskljucivo = ponocUSrbiji(new Date(doDan.getTime() + DAN_MS));
  const sada = new Date();

  const [
    sviNalozi,
    vodic,
    forma,
    stranicaPoziva,
    zahtevi,
    oglasi,
    veze,
    potvrdeClana,
    konverzacije,
    poruke,
    razmene,
    aktivni7,
    najstarijaAktivnost,
    pozivnice,
    povratak,
    posete14,
    vauceri,
  ] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        jeOsnivac: true,
        oauthPending: true,
        createdAt: true,
        oauthProvider: true,
        status: true,
        deaktiviranAt: true,
        verifiedAt: true,
        potvrdjenAt: true,
        telefonZaPozivAt: true,
        location: true,
        wallet: { select: { balance: true } },
      },
    }),
    prisma.aktivnostLog.groupBy({
      by: ["userId"],
      where: {
        OR: KRAJ_VODICA.map((k) => ({
          putanja: `/dobrodosli/korak-${k.ekran}`,
          ...(k.od ? { createdAt: { gte: k.od } } : {}),
        })),
      },
      _min: { createdAt: true },
    }),
    prisma.aktivnostLog.groupBy({
      by: ["userId"],
      where: { putanja: { startsWith: "/pijaca/novi-oglas" } },
      _min: { createdAt: true },
    }),
    prisma.aktivnostLog.groupBy({
      by: ["userId"],
      where: { putanja: { startsWith: "/kontaktiraj-nas" } },
      _min: { createdAt: true },
    }),
    prisma.zahtevZaRazgovor.findMany({ select: { userId: true, createdAt: true } }),
    // Svi oglasi, i prodati i uklonjeni: pitanje je da li je čovek ikad objavio
    // ponudu. Za drugu stranu se dalje filtrira samo ono što je danas aktivno.
    prisma.marketplaceListing.findMany({
      select: {
        sellerId: true,
        tip: true,
        status: true,
        category: true,
        location: true,
        dodatnaMesta: true,
        createdAt: true,
        seller: { select: { status: true, deaktiviranAt: true } },
      },
    }),
    prisma.verifikacionaVeza.findMany({
      select: { verifikatorId: true, verifikovaniId: true, vremenskiZig: true, poPozivu: true, vrsta: true },
      orderBy: { vremenskiZig: "asc" },
    }),
    prisma.potvrdaClana.findMany({ select: { potvrdjeniId: true, potvrdioId: true, createdAt: true } }),
    prisma.konverzacija.findMany({ select: { id: true, user1Id: true, user2Id: true, createdAt: true } }),
    prisma.poruka.findMany({ select: { konverzacijaId: true, posiljacId: true, createdAt: true, procitana: true } }),
    prisma.transaction.findMany({
      where: { ...USLOV_RAZMENE },
      select: {
        createdAt: true,
        fromWallet: { select: { userId: true } },
        toWallet: { select: { userId: true } },
      },
    }),
    prisma.aktivnostLog.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: new Date(sada.getTime() - 7 * DAN_MS) } },
    }),
    prisma.aktivnostLog.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    zbirBrojacaPozivnice(odDan, doDan),
    // Povratak: prva poseta posle dana (po srpskom vremenu) kad je nalog otvoren.
    prisma.$queryRaw<{ userId: string; kad: Date }[]>`
      SELECT l."userId", min(l."createdAt") AS kad
        FROM "AktivnostLog" l JOIN "User" u ON u.id = l."userId"
       WHERE l."createdAt" >= (((u."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Belgrade')::date + 1)::timestamp
                               AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'UTC'
       GROUP BY l."userId"`,
    // Po čoveku i po nedelji jedan red, da se ne čita ceo dnevnik.
    prisma.$queryRaw<{ userId: string; kad: Date }[]>`
      SELECT "userId", max("createdAt") AS kad
        FROM "AktivnostLog"
       WHERE "createdAt" > ${new Date(sada.getTime() - 14 * DAN_MS)}
       GROUP BY "userId", ("createdAt" > ${new Date(sada.getTime() - 7 * DAN_MS)})`,
    razmeneVaucerom(),
  ]);

  // Osnivači su koren lanca, pa bi njihove radnje iskrivile svaki korak levka.
  const korisnici = sviNalozi.filter((k) => !k.jeOsnivac);

  const ziv = (u: { status: string; deaktiviranAt: Date | null }) =>
    u.status !== "EXCLUDED" && !u.deaktiviranAt;

  // ── Datumi koraka po čoveku ──────────────────────────────────────────────
  const izGrupe = (redovi: { userId: string; _min: { createdAt: Date | null } }[]) => {
    const m = new Map<string, Date>();
    for (const r of redovi) upisiNajraniji(m, r.userId, r._min.createdAt);
    return m;
  };

  const poslaliZahtev = new Map<string, Date>();
  for (const k of korisnici) upisiNajraniji(poslaliZahtev, k.id, k.telefonZaPozivAt);
  for (const z of zahtevi) upisiNajraniji(poslaliZahtev, z.userId, z.createdAt);

  const objaviliPonudu = new Map<string, Date>();
  for (const o of oglasi) if (o.tip === "PONUDA") upisiNajraniji(objaviliPonudu, o.sellerId, o.createdAt);

  // Ulazak u Kolo: prva verifikacija; put je spisak kad je to uvođenje posle
  // razgovora telefonom (`poPozivu`), inače poznanik.
  const uKolu = new Map<string, Date>();
  const prekoSpiska = new Map<string, Date>();
  const prekoPoznanika = new Map<string, Date>();
  const potvrdjeni = new Map<string, Date>();
  const uveliDruge = new Map<string, Date>();
  for (const v of veze) {
    if (!uKolu.has(v.verifikovaniId)) {
      uKolu.set(v.verifikovaniId, v.vremenskiZig);
      (v.poPozivu ? prekoSpiska : prekoPoznanika).set(v.verifikovaniId, v.vremenskiZig);
    }
    if (v.vrsta === "POTVRDA") upisiNajraniji(potvrdjeni, v.verifikovaniId, v.vremenskiZig);
    upisiNajraniji(uveliDruge, v.verifikatorId, v.vremenskiZig);
  }
  for (const p of potvrdeClana) {
    upisiNajraniji(potvrdjeni, p.potvrdjeniId, p.createdAt);
    upisiNajraniji(uveliDruge, p.potvrdioId, p.createdAt);
  }
  for (const k of korisnici) {
    // Stariji zapis bez veze (pre lanca potvrda) — računa se kao poznanik.
    if (k.verifiedAt && !uKolu.has(k.id)) {
      uKolu.set(k.id, k.verifiedAt);
      prekoPoznanika.set(k.id, k.verifiedAt);
    }
    upisiNajraniji(potvrdjeni, k.id, k.potvrdjenAt);
  }

  const konvOdraslih = konverzacije;
  const razgovor = razgovoriSaOdgovorom(konvOdraslih, poruke);

  const { prva, druga } = prvaIDrugaRazmena(
    razmene
      .filter((r) => r.fromWallet?.userId && r.toWallet?.userId)
      .map((r) => ({ a: r.fromWallet!.userId!, b: r.toWallet!.userId!, createdAt: r.createdAt })),
  );

  // ── Kočnice: ponuda u mestu, POEN ────────────────────────────────────────
  const aktivnePonude = oglasi.filter((o) => o.tip === "PONUDA" && o.status === "ACTIVE" && ziv(o.seller));
  const oglasivaciPoMestu = new Map<string, Set<string>>();
  for (const o of aktivnePonude) {
    for (const m of mestaOglasa(o)) {
      const kljuc = kljucMesta(m);
      let s = oglasivaciPoMestu.get(kljuc);
      if (!s) oglasivaciPoMestu.set(kljuc, (s = new Set()));
      s.add(o.sellerId);
    }
  }

  const redovi: KorisnikRed[] = korisnici.map((k) => {
    const mesto = kljucMesta(k.location);
    const tu = oglasivaciPoMestu.get(mesto);
    return {
      id: k.id,
      createdAt: k.createdAt,
      google: k.oauthProvider === "google",
      ugasen: !ziv(k),
      imaPoen: raspolozivo(k.wallet?.balance ?? 0) > 0,
      ponudaUMestu: mesto ? [...(tu ?? [])].some((id) => id !== k.id) : null,
    };
  });

  const ulaz: LevakUlaz = {
    korisnici: izdvojiTalas(redovi, od, doIskljucivo),
    datumi: {
      prosli_vodic: izGrupe(vodic),
      otvorili_formu: izGrupe(forma),
      objavili_ponudu: objaviliPonudu,
      u_kolu: uKolu,
      razgovor_sa_odgovorom: razgovor,
      prva_razmena: prva,
      druga_razmena: druga,
      potvrdjeni,
      uveli_druge: uveliDruge,
      otvorili_stranicu_poziva: izGrupe(stranicaPoziva),
      poslali_zahtev: poslaliZahtev,
      u_kolu_preko_spiska: prekoSpiska,
      u_kolu_preko_poznanika: prekoPoznanika,
    },
  };

  const glavniUlaz: GlavniUlaz = {
    datumi: {
      ponuda: objaviliPonudu,
      povratak: new Map(povratak.map((p) => [p.userId, p.kad])),
      u_kolu: uKolu,
      razmena: prva,
    },
    sada,
    dnevnikOd: najstarijaAktivnost?.createdAt ?? null,
  };

  // ── Druga strana ─────────────────────────────────────────────────────────
  const aktivniSkoro = new Set(aktivni7.map((a) => a.userId));
  // Isti uslov kao spisak `/api/admin/oglasivaci`, da kartica i spisak imaju isti broj.
  const zivi = new Map(
    sviNalozi.filter((k) => k.status === "ACTIVE" && !k.deaktiviranAt && !k.oauthPending).map((k) => [k.id, k]),
  );
  const zivePonude = oglasi.filter((o) => o.tip === "PONUDA" && o.status === "ACTIVE" && zivi.has(o.sellerId));
  const oglasivaci = new Set(zivePonude.map((o) => o.sellerId));
  const oglasivaciAktivni = [...oglasivaci].filter((id) => aktivniSkoro.has(id)).length;

  const kategorijePonude = new Map<string, Set<string>>();
  for (const o of aktivnePonude) {
    let s = kategorijePonude.get(o.category);
    if (!s) kategorijePonude.set(o.category, (s = new Set()));
    s.add(o.sellerId);
  }
  const aktivnaPotraznja = oglasi.filter((o) => o.tip === "POTRAZNJA" && o.status === "ACTIVE" && ziv(o.seller));
  const potraznjaBezPonude = aktivnaPotraznja.filter(
    (o) => ![...(kategorijePonude.get(o.category) ?? [])].some((id) => id !== o.sellerId),
  ).length;

  // ── Nedelja i živo stanje (`docs/merenje-stanja.md`) ─────────────────────
  const ziveRazmene = razmene.filter(
    (r) => zivi.has(r.fromWallet?.userId ?? "") && zivi.has(r.toWallet?.userId ?? ""),
  );
  // Merilo kritične mase: razmena u kojoj nijedna strana nije osnivač.
  const medjuClanovima = ziveRazmene.filter(
    (r) => !zivi.get(r.fromWallet!.userId!)!.jeOsnivac && !zivi.get(r.toWallet!.userId!)!.jeOsnivac,
  );

  const glavni = glavniBrojevi(ulaz.korisnici, glavniUlaz);

  return NextResponse.json({
    nedelja: {
      razmene: porediNedelje(medjuClanovima.map((r) => ({ kad: r.createdAt })), sada),
      nalozi: porediNedelje([...zivi.values()].map((k) => ({ kad: k.createdAt })), sada),
      aktivni: porediNedelje(
        posete14.filter((p) => zivi.has(p.userId)).map((p) => ({ kad: p.kad, kljuc: p.userId })),
        sada,
      ),
      oglasi: porediNedelje(oglasi.filter((o) => zivi.has(o.sellerId)).map((o) => ({ kad: o.createdAt })), sada),
      razgovori: porediNedelje(poruke.map((p) => ({ kad: p.createdAt, kljuc: p.konverzacijaId })), sada),
    },
    stanje: {
      nalozi: zivi.size,
      razmeneMedjuClanovima: medjuClanovima.length,
      ponude: zivePonude.length,
      ponudjaci: new Set(zivePonude.map((o) => o.sellerId)).size,
      razmene: ziveRazmene.length + vauceri.broj,
      razmeneVaucerom: vauceri.broj,
    },
    najslabiji: najslabijiKorak(glavni),
    od: odDan.toISOString().slice(0, 10),
    do: doDan.toISOString().slice(0, 10),
    glavni,
    nedelje: poNedeljama(ulaz.korisnici, glavniUlaz, beogradskiDan),
    talas: izracunajLevak(ulaz),
    drugaStrana: {
      poruke: drugaStranaPoruke(konvOdraslih, poruke, od, doIskljucivo),
      oglasivaci: oglasivaci.size,
      oglasivaciAktivni7: oglasivaciAktivni,
      potraznja: aktivnaPotraznja.length,
      potraznjaBezPonude,
    },
    pozivnice,
    aktivnostOd: najstarijaAktivnost?.createdAt.toISOString() ?? null,
  });
}
