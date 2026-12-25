/**
 * Upis i prijava pokroviteljstva koje priprema Fondacija — servisni sloj (Prisma).
 *
 * Osnov: Pravilnik o pokroviteljstvu i donacijama čl. 16 st. 6, čl. 17 st. 2, čl. 18 st. 2,
 * čl. 19 st. 1, čl. 28 st. 1; Pravilnik o KOLO sistemu čl. 37 st. 2 (set 5.1.2).
 *
 * Tok: na zahtev pokrovitelja superadmin iz dostavljenih podataka priprema upis (i, po
 * želji, prijavu novčanog pokroviteljstva ili pokroviteljstva dobrima) za korisnika koji JE U
 * KOLU i koji će upis voditi → on dobija obaveštenje i sa sopstvenog naloga pregleda
 * pripremljeno → prihvatanjem nastaju upis i prijava kao da ih je sam podneo
 * (`upisiPokrovitelja`, `podnesiNovcanuPrijavu`, `podnesiPrijavu`), upis od tada vodi on, a
 * ugovor potpisuje kao i svaki podnosilac. Odbijanjem se pripremljeno briše.
 *
 * 🔴 Lice koje je pripremilo ne zastupa pokrovitelja, ne prihvata umesto njega i po tom
 * osnovu mu se doprinos ne evidentira: prihvata samo `korisnikId`, a ono ne može biti
 * `pripremioId`. Upis i prijava se ne prave pre prihvatanja.
 *
 * Prihvatanje ide u koracima (upis → odobrenje → prijava) kroz postojeće servise, koji sami
 * otvaraju transakcije i šalju obaveštenja, pa jedna zajednička transakcija nije moguća.
 * Zato priprema pamti dokle je stigla (`upisId`, `odobrenoAt`, `prijavaId`), a `prihvacenoAt`
 * se upisuje tek kad su svi koraci prošli: ponovni klik NASTAVLJA od koraka koji je pao, bez
 * dupliranja. Dva istovremena klika razdvaja `prihvatanjeAt` (zastareva posle 2 minuta).
 *
 * Priprema samo prijave (`postojeciUpisId`): pokrovitelj već ima živ upis, pa se priprema samo
 * prijava; prihvata je lice koje vodi taj upis, upis se ne pravi i ne odobrava ponovo.
 */
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { obavesti } from "@/lib/notifikacije";
import { logAdminAkcija } from "@/lib/audit";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import { gdePseudonim } from "@/lib/pseudonim";
import { potvrdjenoIme, ishodUpisa, PORUKA_DRUGO_IME } from "./identitet";
import {
  procitajUpis,
  PORUKA_SAMO_U_KOLU,
} from "@/lib/upis-pokrovitelja-pravila";
import { PORUKA_SAMO_DOBRA_VAN_SRBIJE, VALUTA_DAVAOCA, drzavaDavaoca, type DrzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { upisSpremanZaPrijavu } from "@/lib/upis-pokrovitelja-pravila";
import { mestaPredaje, prikazMestaPredaje } from "@/lib/mesta-pravila";
import { upisiPokrovitelja, odobriUpis, vecUpisan, PORUKA_VEC_UPISAN, UpisGreska } from "./upis-pokrovitelja";
import { podnesiNovcanuPrijavu, PrijavaPokroviteljstvaGreska } from "./pokrovitelj";
import { jePrviUgovor, podnesiPrijavu, VaucerGreska } from "./pokroviteljstvo-dobrima";
import {
  procitajPredmetDobra, obimPoStatusu, jeStatusURegistru, statusZatvaraPokroviteljstvo, PORUKA_STATUS_ZATVARA,
} from "@/lib/pokroviteljstvo-dobrima-pravila";
import { MINIMUM_PRIJAVE_POKROVITELJSTVA } from "@/lib/donacija-pravila";

export class PripremaGreska extends Error {
  status: number;
  constructor(poruka: string, status = 400) {
    super(poruka);
    this.status = status;
  }
}

/** Odgovor rute na izuzetak iz ovog modula i modula koje poziva. */
export async function odgovorNaGreskuPripreme(e: unknown) {
  const { greska } = await import("@/lib/greska-api");
  if (
    e instanceof PripremaGreska ||
    e instanceof UpisGreska ||
    e instanceof PrijavaPokroviteljstvaGreska ||
    e instanceof VaucerGreska
  )
    return greska(e.message, e.status);
  console.error("[priprema-pokroviteljstva]", e);
  return greska(e instanceof Error ? e.message : "Greška.", 500);
}

/** Polja upisa koja priprema čuva. */
const POLJA_UPISA = [
  "vrsta", "drzava", "imePrezime", "naziv", "bpg", "pib", "maticniBroj",
  "kontaktTelefon", "mapaAdresa", "mapaLat", "mapaLng",
  // Status u registru koji je Fondacija videla pri poređenju; čita ga odobrenje pri prihvatanju.
  "statusURegistru",
] as const;

export type PrijavaUPripremi =
  | { vrsta: "NOVAC"; vrednostRsd: number }
  | {
      vrsta: "DOBRA";
      /** Polja koja čita `procitajPredmetDobra`, sa dodatnim mestima i tačkama mesta predaje. */
      polja: Record<string, unknown>;
      /** Prvo mesto predaje (naselje iz šifarnika); dodatna su u `polja.dodatnaMestaPredaje`. */
      mestoPredaje: string;
    };

/**
 * Priprema (čl. 16 st. 6). `korisnik` je pseudonim ili adresa elektronske pošte naloga lica
 * iz upisa. Proverava se sve što se može proveriti pre prihvatanja: podaci upisa, da
 * pokrovitelj nije već upisan, ime uz nalog, iznos, odnosno predmet, i da je korisnik u Kolu
 * (čl. 16 st. 1 i 6).
 */
export async function pripremiPokroviteljstvo(
  adminId: string,
  ulaz: {
    korisnik: string;
    /** Priprema samo prijave za pokrovitelja koji već ima živ upis (tada se `upis` ne čita). */
    postojeciUpisId?: string | null;
    upis: Record<string, unknown> | null;
    mapaMesto: string | null;
    logoUrl: string | null;
    aprUporedjeno: boolean;
    prijava: PrijavaUPripremi | null;
  },
): Promise<{ id: string }> {
  // Priprema samo prijave: lice je ono koje vodi postojeći upis (čl. 16 st. 6).
  const postojeci = ulaz.postojeciUpisId
    ? await prisma.upisPokrovitelja.findUnique({ where: { id: ulaz.postojeciUpisId } })
    : null;
  if (ulaz.postojeciUpisId && (!postojeci || postojeci.obrisanAt || postojeci.status !== "ODOBREN"))
    throw new PripremaGreska("Postojeći upis nije pronađen ili nije odobren.", 404);
  if (postojeci && !ulaz.prijava) throw new PripremaGreska("Uz postojeći upis priprema se prijava. Izaberi novac ili robu.");

  const unos = ulaz.korisnik.trim();
  if (!postojeci && !unos) throw new PripremaGreska("Izaberi nalog korisnika koji će voditi upis (nadimak ili imejl).");
  const korisnik = await prisma.user.findFirst({
    where: postojeci
      ? { id: postojeci.vlasnikUserId }
      : unos.includes("@")
        ? { email: { equals: unos, mode: "insensitive" } }
        : gdePseudonim(unos.replace(/^@/, "")),
    select: { id: true, email: true, deaktiviranAt: true, status: true, verified: true },
  });
  if (!korisnik || korisnik.deaktiviranAt || korisnik.status !== "ACTIVE")
    throw new PripremaGreska("Nalog nije pronađen.", 404);
  // 🔴 Lice koje priprema ne zastupa pokrovitelja i ne prihvata umesto njega (čl. 16 st. 6).
  if (korisnik.id === adminId)
    throw new PripremaGreska("Lice koje priprema upis ne može ga pripremiti za sopstveni nalog.", 409);
  if (!korisnik.email) throw new PripremaGreska("Nalog nema imejl.", 409);
  if (!korisnik.verified) throw new PripremaGreska("Taj korisnik nije u Kolu, a upis vodi samo ko je u Kolu.", 409);

  let podaciUpisa: Record<string, unknown> | null = null;
  let naziv: string;
  let vrstaUpisa: "FIRMA" | "GAZDINSTVO";
  let drzavaUpisa: DrzavaDavaoca;
  let statusURegistru: string | null = postojeci?.statusURegistru ?? null;
  if (postojeci) {
    naziv = postojeci.naziv;
    vrstaUpisa = postojeci.vrsta;
    drzavaUpisa = drzavaDavaoca(postojeci.drzava);
    // Prijava iz postojećeg upisa ide istim pravilom kao kad je lice samo podnosi.
    const spreman = upisSpremanZaPrijavu(postojeci, {
      userId: korisnik.id, vrstaPrijave: ulaz.prijava!.vrsta, naListiZabrane: false, ucesnik: korisnik.verified,
    });
    if (!spreman.ok) throw new PripremaGreska(spreman.razlog, 409);
  } else {
    podaciUpisa = {};
    for (const k of POLJA_UPISA) if (ulaz.upis?.[k] !== undefined) podaciUpisa[k] = ulaz.upis[k];
    const r = procitajUpis({ ...podaciUpisa, kontaktEmail: korisnik.email }, ulaz.mapaMesto);
    if (!r.ok) throw new PripremaGreska(r.razlog);
    const d = r.podaci;
    if (d.vrsta === "FIRMA" && !ulaz.aprUporedjeno)
      throw new PripremaGreska("Potvrdi da su naziv i broj upoređeni sa registrom.");
    // Čl. 18 st. 1 (set 5.2.6): bez statusa odobrenje pri prihvatanju ne prolazi, pa se traži ovde.
    const status = podaciUpisa.statusURegistru;
    if (d.vrsta === "FIRMA") {
      if (!jeStatusURegistru(status)) throw new PripremaGreska("Izaberi status pokrovitelja u registru (APR).");
      if (statusZatvaraPokroviteljstvo(status)) throw new PripremaGreska(PORUKA_STATUS_ZATVARA, 409);
      statusURegistru = status;
    } else delete podaciUpisa.statusURegistru;
    if (await vecUpisan(d)) throw new PripremaGreska(PORUKA_VEC_UPISAN, 409);
    if (ishodUpisa(await potvrdjenoIme(korisnik.id), d.imePrezime) === "RAZLIKUJE_SE")
      throw new PripremaGreska(PORUKA_DRUGO_IME, 409);
    naziv = d.naziv;
    vrstaUpisa = d.vrsta;
    drzavaUpisa = d.drzava;
  }

  const p = ulaz.prijava;
  let predmet: Prisma.InputJsonValue | undefined;
  if (p?.vrsta === "NOVAC" && drzavaUpisa !== "RS") throw new PripremaGreska(PORUKA_SAMO_DOBRA_VAN_SRBIJE, 409);
  if (p?.vrsta === "NOVAC") {
    if (!Number.isFinite(p.vrednostRsd) || p.vrednostRsd < MINIMUM_PRIJAVE_POKROVITELJSTVA)
      throw new PripremaGreska(
        `Najmanji iznos pokroviteljstva je ${MINIMUM_PRIJAVE_POKROVITELJSTVA.toLocaleString("sr-RS")} RSD.`,
      );
  } else if (p?.vrsta === "DOBRA") {
    // Isto pravilo kao u prijavi koju korisnik sam podnosi.
    const provera = procitajPredmetDobra({ ...p.polja, mesto: p.mestoPredaje }, drzavaUpisa);
    if (!provera.ok) throw new PripremaGreska(provera.razlog);
    // Čl. 29 st. 6 (set 5.2.6): davalac u prekidu delatnosti — isto pravilo kao u prijavi.
    const prvi = !postojeci || (await jePrviUgovor(postojeci.id));
    const obim = obimPoStatusu(statusURegistru, provera.podaci.brojVaucera, provera.podaci.cenaPoJedinici, prvi);
    if (!obim.ok) throw new PripremaGreska(obim.razlog);
    predmet = p.polja as Prisma.InputJsonValue;
  }

  const priprema = await prisma.pripremaPokroviteljstva.create({
    data: {
      korisnikId: korisnik.id,
      pripremioId: adminId,
      postojeciUpisId: postojeci?.id ?? null,
      upisPodaci: podaciUpisa ? (podaciUpisa as Prisma.InputJsonValue) : undefined,
      mapaMesto: postojeci ? null : ulaz.mapaMesto,
      logoUrl: postojeci ? null : ulaz.logoUrl,
      aprUporedjenAt: !postojeci && vrstaUpisa === "FIRMA" ? new Date() : null,
      vrstaPrijave: p?.vrsta ?? null,
      vrednostRsd: p?.vrsta === "NOVAC" ? p.vrednostRsd : null,
      predmetDobra: predmet,
      mestoPredaje: p?.vrsta === "DOBRA" ? p.mestoPredaje : null,
    },
    select: { id: true },
  });
  await logAdminAkcija(
    adminId,
    "POKROVITELJSTVO_PRIPREMLJENO",
    priprema.id,
    `pokrovitelj „${naziv}”${postojeci ? " (postojeći upis)" : ""}, prijava: ${p?.vrsta ?? "bez prijave"}; čeka prihvatanje lica iz upisa`,
  );
  await obavesti(korisnik.id, {
    tip: "upis_pokrovitelja",
    kljuc: "notifikacije.pokroviteljstvo_pripremljeno",
    parametri: { naziv },
    naslov: "Fondacija je pripremila upis pokrovitelja",
    tekst: `Na zahtev pokrovitelja Fondacija je pripremila upis „${naziv}”. Pregledaj ga i, ako je tačan, prihvati sa svog naloga.`,
    link: `/postani-pokrovitelj/priprema/${priprema.id}`,
  });
  return priprema;
}

/** Prihvatanje koje je počelo pre ovoliko vremena smatra se prekinutim (pad servera, zatvoren pretraživač). */
const ZASTARELO_PRIHVATANJE_MS = 2 * 60 * 1000;

/** Naziv pokrovitelja iz pripreme — iz podataka upisa, odnosno iz postojećeg upisa. */
function nazivPripreme(r: { upisPodaci: unknown; postojeciUpis?: { naziv: string } | null }): string {
  if (r.postojeciUpis) return r.postojeciUpis.naziv;
  return String(((r.upisPodaci ?? {}) as Record<string, unknown>).naziv ?? "");
}

/** Pripremljeno koje lice još nije prihvatilo (ili je prihvatanje stalo na pola) — samo njegovo. */
export async function pripremeKorisnika(userId: string) {
  const redovi = await prisma.pripremaPokroviteljstva.findMany({
    where: { korisnikId: userId, prihvacenoAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, upisPodaci: true, postojeciUpisId: true, vrstaPrijave: true, createdAt: true },
  });
  const postojeci = await nazivePostojecih(redovi.map((r) => r.postojeciUpisId));
  return redovi.map((r) => ({
    id: r.id,
    naziv: nazivPripreme({ upisPodaci: r.upisPodaci, postojeciUpis: r.postojeciUpisId ? postojeci.get(r.postojeciUpisId) : null }),
    vrstaPrijave: r.vrstaPrijave,
    createdAt: r.createdAt.toISOString(),
  }));
}

async function nazivePostojecih(ids: (string | null)[]) {
  const sviId = ids.filter((x): x is string => !!x);
  const upisi = sviId.length
    ? await prisma.upisPokrovitelja.findMany({ where: { id: { in: sviId } }, select: { id: true, naziv: true } })
    : [];
  return new Map(upisi.map((u) => [u.id, { naziv: u.naziv }]));
}

/** Pripremljeno za pregled korisnika kome je pripremljeno. */
export async function pripremaZaKorisnika(id: string, userId: string) {
  const r = await prisma.pripremaPokroviteljstva.findUnique({ where: { id } });
  if (!r || r.korisnikId !== userId || r.prihvacenoAt) return null;
  // Priprema samo prijave: prikazuju se podaci postojećeg upisa koji lice vodi.
  let u: Record<string, unknown> = (r.upisPodaci as Record<string, unknown> | null) ?? {};
  let mapaMesto = r.mapaMesto;
  let logoUrl = r.logoUrl;
  if (r.postojeciUpisId) {
    const up = await prisma.upisPokrovitelja.findUnique({ where: { id: r.postojeciUpisId } });
    if (!up) return null;
    u = {
      vrsta: up.vrsta, drzava: up.drzava, imePrezime: up.imePrezime,
      naziv: up.naziv, bpg: up.bpg, pib: up.pib, maticniBroj: up.maticniBroj,
      kontaktTelefon: up.kontaktTelefon, mapaAdresa: up.mapaAdresa,
    };
    mapaMesto = up.mapaMesto;
    logoUrl = up.logoUrl;
  }
  const predmet = (r.predmetDobra as Record<string, unknown> | null) ?? null;
  const dodatna = Array.isArray(predmet?.dodatnaMestaPredaje)
    ? (predmet.dodatnaMestaPredaje as { mesto?: unknown; adresa?: unknown }[])
    : [];
  const mesta = r.mestoPredaje
    ? mestaPredaje({
        mesto: r.mestoPredaje,
        adresaPredaje: typeof predmet?.adresaPredaje === "string" ? predmet.adresaPredaje : null,
        dodatnaMestaPredaje: dodatna.map((m) => String(m?.mesto ?? "")),
        dodatneAdresePredaje: dodatna.map((m) => String(m?.adresa ?? "")),
      }).map(prikazMestaPredaje)
    : [];
  return {
    id: r.id,
    upis: u,
    mapaMesto,
    logoUrl,
    vrstaPrijave: r.vrstaPrijave as "NOVAC" | "DOBRA" | null,
    vrednostRsd: r.vrednostRsd == null ? null : Number(r.vrednostRsd),
    predmetDobra: predmet,
    /** Valuta u kojoj je cena iz cenovnika uneta. */
    valuta: VALUTA_DAVAOCA[drzavaDavaoca(u.drzava as string | undefined)].oznaka,
    mestoPredaje: r.mestoPredaje,
    mestaPredaje: mesta,
  };
}

/** Država davaoca iz pripreme — iz postojećeg upisa, odnosno iz podataka pripremljenog. */
async function drzavaPripreme(r: { postojeciUpisId: string | null; upisPodaci: unknown }): Promise<DrzavaDavaoca> {
  if (r.postojeciUpisId) {
    const u = await prisma.upisPokrovitelja.findUnique({ where: { id: r.postojeciUpisId }, select: { drzava: true } });
    return drzavaDavaoca(u?.drzava);
  }
  return drzavaDavaoca((r.upisPodaci as { drzava?: string } | null)?.drzava);
}

/**
 * Upis koji je nastao u prekinutom prihvatanju, a čiji id priprema nije stigla da zapamti:
 * živ upis istog pokrovitelja (MB, PIB, odnosno BPG) koji vodi isto lice, nastao posle pripreme.
 */
async function upisIzPrekinutogPrihvatanja(userId: string, podaci: Record<string, unknown>, posle: Date) {
  const ili = (["maticniBroj", "pib", "bpg"] as const)
    .filter((k) => typeof podaci[k] === "string" && podaci[k])
    .map((k) => ({ [k]: String(podaci[k]).replace(/\s/g, "") }));
  if (ili.length === 0) return null;
  return prisma.upisPokrovitelja.findFirst({
    where: { vlasnikUserId: userId, obrisanAt: null, status: { not: "ODBIJEN" }, createdAt: { gte: posle }, drzava: drzavaDavaoca(podaci.drzava as string | undefined), OR: ili },
    select: { id: true },
  });
}

/** Prijava iz istog upisa, istog podnosioca, nastala posle pripreme i još neobrađena. */
async function prijavaIzPrekinutogPrihvatanja(vrsta: string | null, userId: string, upisId: string, posle: Date) {
  if (vrsta === "NOVAC") {
    const p = await prisma.pokroviteljPrijava.findFirst({
      where: { upisId, podnosilacId: userId, status: "CEKA_POTPIS", createdAt: { gte: posle } },
      select: { id: true },
    });
    return p?.id ?? null;
  }
  if (vrsta === "DOBRA") {
    const u = await prisma.ugovorDobra.findFirst({
      where: { upisId, podnosilacId: userId, status: { in: ["NA_PREGLEDU", "CEKA_POTPIS"] }, createdAt: { gte: posle } },
      select: { id: true },
    });
    return u?.id ?? null;
  }
  return null;
}

/**
 * Prihvatanje (čl. 16 st. 6, čl. 17 st. 2): korisnik sa sopstvenog naloga prihvata, pa nastaju
 * upis (vodi ga on) i prijava, kao da ih je sam podneo. Upis je odobren poređenjem koje je
 * Fondacija izvršila pri pripremi (čl. 18 st. 1). Ugovor zatim potpisuje kao i svaki podnosilac
 * (čl. 20 st. 1, čl. 32 st. 1).
 *
 * Koraci se pamte (`upisId`, `odobrenoAt`, `prijavaId`); kad neki padne, ponovni klik nastavlja
 * od njega, a `prihvacenoAt` se upisuje tek na kraju.
 */
export async function prihvatiPripremu(
  id: string,
  userId: string,
): Promise<{ upisId: string; prijavaId: string | null }> {
  const r = await prisma.pripremaPokroviteljstva.findUnique({ where: { id } });
  if (!r || r.korisnikId !== userId) throw new PripremaGreska("Pripremljen upis nije pronađen.", 404);
  if (r.prihvacenoAt) throw new PripremaGreska("Pripremljen upis je već prihvaćen.", 409);
  // 🔴 Ko je pripremio ne prihvata umesto pokrovitelja (čl. 16 st. 6).
  if (r.pripremioId === userId) throw new PripremaGreska("Lice koje je pripremilo upis ne može ga prihvatiti.", 403);
  const korisnik = await prisma.user.findUnique({ where: { id: userId }, select: { verified: true } });
  if (!korisnik?.verified) throw new PripremaGreska(PORUKA_SAMO_U_KOLU, 403);
  // Predmet prijave dobara proverava se PRE nego što nastane upis.
  let predmet: ReturnType<typeof procitajPredmetDobra> | null = null;
  if (r.vrstaPrijave === "DOBRA" && r.predmetDobra && r.mestoPredaje && !r.prijavaId) {
    predmet = procitajPredmetDobra({ ...(r.predmetDobra as Record<string, unknown>), mesto: r.mestoPredaje }, await drzavaPripreme(r));
    if (!predmet.ok) throw new PripremaGreska(predmet.razlog);
  }

  // Zaključavanje: dva istovremena klika ne idu kroz korake zajedno. Prekinuto prihvatanje
  // (starije od 2 minuta) se preuzima.
  const sada = new Date();
  const preuzet = await prisma.pripremaPokroviteljstva.updateMany({
    where: {
      id,
      prihvacenoAt: null,
      OR: [{ prihvatanjeAt: null }, { prihvatanjeAt: { lt: new Date(sada.getTime() - ZASTARELO_PRIHVATANJE_MS) } }],
    },
    data: { prihvatanjeAt: sada },
  });
  if (preuzet.count !== 1) throw new PripremaGreska("Prihvatanje je već u toku ili je završeno. Osveži stranu.", 409);

  try {
    // Korak 1 — upis (samo kad se ne priprema prijava iz postojećeg upisa).
    let upisId = r.postojeciUpisId ?? r.upisId;
    if (!upisId) {
      const podaci = (r.upisPodaci ?? {}) as Record<string, unknown>;
      try {
        upisId = (
          await upisiPokrovitelja(userId, podaci, { mesto: r.mapaMesto, logoUrl: r.logoUrl })
        ).id;
      } catch (e) {
        // Upis je nastao u prekinutom prihvatanju, a id nije zapamćen — nastavlja se sa njim.
        const zatecen = e instanceof UpisGreska && e.status === 409
          ? await upisIzPrekinutogPrihvatanja(userId, podaci, r.createdAt)
          : null;
        if (!zatecen) throw e;
        upisId = zatecen.id;
      }
      await prisma.pripremaPokroviteljstva.update({ where: { id }, data: { upisId } });
    }

    // Korak 2 — odobrenje: poređenje sa registrom izvršeno je pri pripremi; odobrenje beleži
    // lice koje je pripremilo. Postojeći upis je već odobren.
    if (!r.postojeciUpisId && !r.odobrenoAt) {
      const upis = await prisma.upisPokrovitelja.findUnique({ where: { id: upisId }, select: { status: true } });
      if (upis?.status === "NA_PROVERI") await odobriUpis(upisId, r.pripremioId, {
        aprUporedjeno: !!r.aprUporedjenAt,
        statusURegistru: (r.upisPodaci as { statusURegistru?: unknown } | null)?.statusURegistru,
      });
      await prisma.pripremaPokroviteljstva.update({ where: { id }, data: { odobrenoAt: new Date() } });
    }

    // Korak 3 — prijava. Prijava koja je nastala u prekinutom prihvatanju, a id nije zapamćen,
    // preuzima se (inače bi kvota „jedan ugovor u toku" zaustavila nastavak).
    let prijavaId: string | null = r.prijavaId ?? (await prijavaIzPrekinutogPrihvatanja(r.vrstaPrijave, userId, upisId, r.createdAt));
    if (!prijavaId && r.vrstaPrijave === "NOVAC" && r.vrednostRsd != null) {
      prijavaId = (await podnesiNovcanuPrijavu(userId, upisId, Number(r.vrednostRsd))).id;
    } else if (!prijavaId && predmet?.ok && r.mestoPredaje) {
      prijavaId = (await podnesiPrijavu(userId, upisId, predmet.podaci, r.mestoPredaje)).id;
    }
    if (prijavaId && !r.prijavaId) await prisma.pripremaPokroviteljstva.update({ where: { id }, data: { prijavaId } });

    // Kraj — priprema ostaje kao zapis ko je pripremio (zatečene fotografije cenovnika se brišu).
    await prisma.$transaction([
      prisma.pripremaCenovnik.deleteMany({ where: { pripremaId: id } }),
      prisma.pripremaPokroviteljstva.update({ where: { id }, data: { prihvacenoAt: new Date(), prihvatanjeAt: null } }),
    ]);
    void posaljiAdminAlert("Pripremljen upis pokrovitelja je prihvaćen", `Upis: ${upisId}`, { mejl: "sazetak" });
    return { upisId, prijavaId };
  } catch (e) {
    // Zapamćeni koraci ostaju; otključava se, pa ponovni klik nastavlja od koraka koji je pao.
    await prisma.pripremaPokroviteljstva
      .update({ where: { id }, data: { prihvatanjeAt: null } })
      .catch(() => undefined);
    throw e;
  }
}

/** Odbijanje (čl. 16 st. 6): pripremljeno se briše, sa fotografijama cenovnika. */
export async function odbijPripremu(id: string, userId: string) {
  const r = await prisma.pripremaPokroviteljstva.findUnique({
    where: { id },
    select: { korisnikId: true, prihvacenoAt: true },
  });
  if (!r || r.korisnikId !== userId) throw new PripremaGreska("Pripremljen upis nije pronađen.", 404);
  if (r.prihvacenoAt) throw new PripremaGreska("Pripremljen upis je već prihvaćen.", 409);
  // Kad je upis već nastao u prekinutom prihvatanju, pripremljeno se ne briše — nastavlja se.
  const d = await prisma.pripremaPokroviteljstva.deleteMany({ where: { id, prihvacenoAt: null, upisId: null, prihvatanjeAt: null } });
  if (d.count !== 1) throw new PripremaGreska("Prihvatanje je već počelo, pa pripremljeno ne može da se odbije.", 409);
  void posaljiAdminAlert("Pripremljen upis pokrovitelja je odbijen", "Lice iz upisa je odbilo pripremljen upis; obrisan je.", { mejl: "sazetak" });
}

/** Pregled za superadmina: pripremljeno koje čeka i prihvaćeno (bez fotografija). */
export async function listaPripremaZaAdmina() {
  const redovi = await prisma.pripremaPokroviteljstva.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true, upisPodaci: true, postojeciUpisId: true, vrstaPrijave: true, vrednostRsd: true, createdAt: true,
      prihvacenoAt: true, upisId: true, odobrenoAt: true, prijavaId: true, korisnik: { select: { pseudonim: true } },
    },
  });
  const postojeci = await nazivePostojecih(redovi.map((r) => r.postojeciUpisId));
  return redovi.map((r) => ({
    id: r.id,
    naziv: nazivPripreme({ upisPodaci: r.upisPodaci, postojeciUpis: r.postojeciUpisId ? postojeci.get(r.postojeciUpisId) : null }),
    postojeciUpis: !!r.postojeciUpisId,
    /** Prihvatanje je počelo, a nije završeno (lice treba ponovo da klikne „Prihvati"). */
    zapocetoNedovrseno: !r.prihvacenoAt && (!!r.upisId || !!r.odobrenoAt),
    korisnikPseudonim: r.korisnik.pseudonim,
    vrstaPrijave: r.vrstaPrijave,
    vrednostRsd: r.vrednostRsd == null ? null : Number(r.vrednostRsd),
    createdAt: r.createdAt.toISOString(),
    prihvacenoAt: r.prihvacenoAt?.toISOString() ?? null,
    upisId: r.upisId,
    prijavaId: r.prijavaId,
  }));
}

/** Povlačenje pripreme koju lice još nije prihvatilo (superadmin). */
export async function povuciPripremu(id: string, adminId: string) {
  const d = await prisma.pripremaPokroviteljstva.deleteMany({ where: { id, prihvacenoAt: null, upisId: null, prihvatanjeAt: null } });
  if (d.count !== 1) throw new PripremaGreska("Pripremljen upis nije pronađen ili je prihvatanje već počelo.", 409);
  await logAdminAkcija(adminId, "POKROVITELJSTVO_PRIPREMA_POVUCENA", id, "pripremljeno je obrisano pre prihvatanja");
}
