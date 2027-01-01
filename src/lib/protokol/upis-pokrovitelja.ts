/**
 * Upis pokrovitelja u evidenciju — servisni sloj (Prisma).
 *
 * Osnov: Pravilnik o pokroviteljstvu i donacijama čl. 16–18 (upis), čl. 19 i 28
 * (prijave iz odobrenog upisa), čl. 26 st. 2 (javni prikaz), čl. 35 st. 5 (lista
 * zabrane uz upis); Politika privatnosti 4.5.
 *
 * Tok: korisnik koji je u Kolu upisuje pravno lice, preduzetnika ili
 * registrovano gazdinstvo (NA_PROVERI) → Fondacija naziv i broj poredi sa
 * registrom i odobrava (ODOBREN, beleži se samo DA je poređenje izvršeno) ili
 * odbija uz obrazloženje → iz odobrenog upisa korisnik podnosi prijave. Izmena
 * naziva, MB i logotipa ide na ponovnu proveru (do odluke važe ranije odobrene
 * vrednosti); kontakt, sedište i mapa se menjaju odmah.
 *
 * 🔴 Ime i prezime iz upisa NE ide ovde u evidenciju identiteta — tek pri potvrdi
 * prijema donacije (čl. 19 st. 3, čl. 28 st. 4).
 * 🔴 Adresa na mapi je deo upisa, bez posebne izjave (odluka vlasnika 24.12.2026); izlaz je samo brisanje
 * upisa, kad nema neiskorišćenih vaučera. Doprinosi dati do brisanja ostaju na
 * rang-listi; sa nje se pokrovitelj uklanja samo na zahtev korisnika koji je vodio upis.
 *
 * Čista pravila: `@/lib/upis-pokrovitelja-pravila` (re-eksport ispod).
 */
import { prisma } from "@/lib/prisma";
import { obavesti } from "@/lib/notifikacije";
import { logAdminAkcija } from "@/lib/audit";
import { posaljiAdminAlert } from "@/lib/adminAlert";
import {
  procitajUpis,
  PORUKA_SAMO_U_KOLU,
  razvrstajIzmenu,
  smeObrisatiUpis,
  javniPrikazUpisa,
  jeNeiskoriscenVaucer,
  tackePredaje,
  type TackaPokrovitelja,
} from "@/lib/upis-pokrovitelja-pravila";
import { koordinateZaMesto } from "@/lib/udaljenost";
import { drzavaMesta } from "@/lib/drzava-pravila";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import {
  jeStatusURegistru, statusZatvaraPokroviteljstvo, PORUKA_STATUS_ZATVARA, type StatusURegistru,
} from "@/lib/pokroviteljstvo-dobrima-pravila";

export * from "@/lib/upis-pokrovitelja-pravila";

export class UpisGreska extends Error {
  status: number;
  /** Greške obrasca po poljima, kad ih ima. */
  polja?: Record<string, string>;
  constructor(poruka: string, status = 400, polja?: Record<string, string>) {
    super(poruka);
    this.status = status;
    this.polja = polja;
  }
}

/** Odgovor rute na izuzetak iz ovog modula. */
export async function odgovorNaGreskuUpisa(e: unknown) {
  const { greska, greskaPoPoljima } = await import("@/lib/greska-api");
  if (e instanceof UpisGreska) return e.polja ? greskaPoPoljima(e.message, e.polja, e.status) : greska(e.message, e.status);
  console.error("[upis-pokrovitelja]", e);
  return greska(e instanceof Error ? e.message : "Greška.", 500);
}

/** Živ upis: nije obrisan i nije odbijen — po njemu važi „upisuje se jednom". */
const ZIV = { obrisanAt: null, status: { not: "ODBIJEN" as const } };

/**
 * Isti pokrovitelj se upisuje jednom (čl. 18 st. 2): pravno lice i preduzetnik po
 * matičnom broju i PIB-u, gazdinstvo po BPG-u, u okviru iste države. Bazu drži i delimičan jedinstveni
 * indeks (MB, BPG); ova provera daje razumljivu poruku.
 */
export async function vecUpisan(p: { drzava: string; maticniBroj?: string | null; pib?: string | null; bpg?: string | null }, izuzmi?: string) {
  const ili = [
    ...(p.maticniBroj ? [{ maticniBroj: p.maticniBroj }] : []),
    ...(p.pib ? [{ pib: p.pib }] : []),
    ...(p.bpg ? [{ bpg: p.bpg }] : []),
  ];
  if (ili.length === 0) return false;
  const n = await prisma.upisPokrovitelja.count({
    where: { ...ZIV, drzava: p.drzava, OR: ili, ...(izuzmi ? { id: { not: izuzmi } } : {}) },
  });
  return n > 0;
}

/** Prisma P2002 — povreda jedinstvenog indeksa. */
function jeDvostrukiKljuc(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002";
}

export const PORUKA_VEC_UPISAN = "Ovo je već upisano. Ako je firma ili gazdinstvo tvoje, javi se Fondaciji.";

/** Lista zabrane (čl. 35 st. 5) — vezuje se za upis. */
export async function upisNaListiZabrane(upisId: string): Promise<boolean> {
  const z = await prisma.zabranaDavaoca.findFirst({ where: { upisId, skinutoAt: null }, select: { id: true } });
  return !!z;
}

/** Upis (čl. 16) — samo ko je u Kolu; pripadnost se čita iz baze. */
export async function upisiPokrovitelja(
  userId: string,
  body: Record<string, unknown>,
  p: { mesto: string | null; logoUrl: string | null },
) {
  const korisnik = await prisma.user.findUnique({
    where: { id: userId },
    select: { verified: true, deaktiviranAt: true, email: true },
  });
  if (!korisnik || korisnik.deaktiviranAt) throw new UpisGreska("Korisnik nije pronađen.", 404);
  if (!korisnik.verified) throw new UpisGreska(PORUKA_SAMO_U_KOLU, 403);

  // Adresa elektronske pošte za kontakt (donacije čl. 16 st. 2 t. 2) se ne traži u formi:
  // uzima se adresa naloga, upisana pri registraciji; kasnije se menja u „Izmeni podatke".
  if (!korisnik.email) throw new UpisGreska("Nalog nema imejl. Dodaj ga u podešavanjima profila.");
  const r = procitajUpis({ ...body, kontaktEmail: korisnik.email }, p.mesto);
  if (!r.ok) throw new UpisGreska(r.razlog, 400, r.greske);
  const d = r.podaci;
  // Logotip nije obavezan (donacije čl. 16 st. 5, odluka vlasnika 24.10.2026): bez njega se prikazuje samo naziv.
  if (await vecUpisan(d)) throw new UpisGreska(PORUKA_VEC_UPISAN, 409);

  const sada = new Date();
  let upis: { id: string };
  try {
    upis = await prisma.upisPokrovitelja.create({
      data: {
        vrsta: d.vrsta,
        drzava: d.drzava,
        vlasnikUserId: userId,
        naziv: d.naziv,
        maticniBroj: d.maticniBroj,
        pib: d.pib,
        bpg: d.bpg,
        imePrezime: d.imePrezime,
        kontaktEmail: d.kontaktEmail,
        kontaktTelefon: d.kontaktTelefon,
        logoUrl: p.logoUrl,
        mapaMesto: p.mesto,
        mapaAdresa: d.mapaAdresa,
        mapaLat: d.mapaLat,
        mapaLng: d.mapaLng,
      },
      select: { id: true },
    });
  } catch (e) {
    // Delimičan jedinstveni indeks (MB, BPG) — istovremen dvostruki upis.
    if (jeDvostrukiKljuc(e)) throw new UpisGreska(PORUKA_VEC_UPISAN, 409);
    throw e;
  }
  void posaljiAdminAlert("Nov upis pokrovitelja na proveri", `Pokrovitelj: ${d.naziv}`, { mejl: "sazetak" });
  return upis;
}

/** Upisi koje korisnik vodi (i obrisani — radi zahteva za uklanjanje sa rang-liste). */
export async function mojiUpisi(userId: string) {
  const redovi = await prisma.upisPokrovitelja.findMany({
    where: { vlasnikUserId: userId, uklonjenSaRangListeAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, vrsta: true, status: true, naziv: true, logoUrl: true, izmenaPodnetaAt: true, obrisanAt: true,
      odbijenoRazlog: true,
    },
  });
  return redovi.map((u) => ({
    ...u,
    izmenaPodnetaAt: u.izmenaPodnetaAt?.toISOString() ?? null,
    obrisanAt: u.obrisanAt?.toISOString() ?? null,
  }));
}

/** Upis za korisnika koji ga vodi; tuđ ili nepostojeći → 404. */
export async function upisVlasnika(id: string, userId: string) {
  const u = await prisma.upisPokrovitelja.findUnique({ where: { id } });
  if (!u || u.vlasnikUserId !== userId) throw new UpisGreska("Upis nije pronađen.", 404);
  return u;
}

/**
 * Izmena upisa (čl. 18 st. 2). Kontakt i mapa važe odmah. Naziv, MB i
 * logotip: dok upis nije odobren — menjaju se odmah (upis je ionako na proveri;
 * odbijen upis se time ponovo šalje na proveru); kod odobrenog upisa idu na
 * ponovnu proveru, a do odluke važe ranije odobrene vrednosti.
 */
export async function izmeniUpis(id: string, userId: string, body: Record<string, unknown>, mesto: string | null) {
  const u = await upisVlasnika(id, userId);
  if (u.obrisanAt) throw new UpisGreska("Upis je obrisan.", 409);
  const r = razvrstajIzmenu(body, u, mesto);
  if (!r.ok) throw new UpisGreska(r.razlog, 400, r.greske);
  const { odmah, naProveru } = r.izmena;
  const sada = new Date();
  if (naProveru.maticniBroj && (await vecUpisan({ drzava: u.drzava, maticniBroj: naProveru.maticniBroj }, u.id)))
    throw new UpisGreska(PORUKA_VEC_UPISAN, 409);

  const imaProveru = Object.keys(naProveru).length > 0;
  try {
    if (u.status === "ODOBREN") {
      await prisma.upisPokrovitelja.update({
        where: { id },
        data: {
          ...odmah,
          ...(imaProveru
            ? {
                izmenaNaziv: naProveru.naziv ?? null,
                izmenaMaticniBroj: naProveru.maticniBroj ?? null,
                izmenaLogoUrl: naProveru.logoUrl ?? null,
                izmenaPodnetaAt: sada,
                izmenaOdbijenaRazlog: null,
              }
            : {}),
        },
      });
      if (imaProveru) void posaljiAdminAlert("Izmena upisa pokrovitelja na proveri", `Pokrovitelj: ${u.naziv}`, { mejl: "sazetak" });
    } else {
      await prisma.upisPokrovitelja.update({
        where: { id },
        data: {
          ...odmah,
          ...naProveru,
          // Odbijen upis se ispravkom ponovo šalje na proveru (čl. 18 st. 1).
          ...(u.status === "ODBIJEN" ? { status: "NA_PROVERI" as const, odbijenoRazlog: null } : {}),
        },
      });
    }
  } catch (e) {
    if (jeDvostrukiKljuc(e)) throw new UpisGreska(PORUKA_VEC_UPISAN, 409);
    throw e;
  }
}

/**
 * Brisanje upisa (čl. 18 st. 4) — samo korisnik koji vodi upis, i samo kad
 * pokrovitelj nema ugovor sa neiskorišćenim vaučerima. Prestaju prikaz na mapi i
 * ponuda vaučera; ugovori i registar ostaju. Prijave koje još nisu potpisane se
 * povlače, a ovlašćenja radnika da očitavaju vaučere prestaju. Doprinosi ostaju na rang-listi, osim
 * kad korisnik zatraži i uklanjanje sa nje (`ukloniSaRangListe`).
 */
export async function obrisiUpis(id: string, userId: string, ukloniSaRangListe: boolean) {
  const u = await upisVlasnika(id, userId);
  if (u.obrisanAt) {
    if (ukloniSaRangListe) await ukloniUpisSaRangListe(id, userId);
    return;
  }
  const sada = new Date();
  const vauceri = await prisma.vaucer.findMany({
    where: { ugovor: { upisId: id } },
    select: { status: true, ugovor: { select: { status: true, vaziDo: true } } },
  });
  const smem = smeObrisatiUpis(vauceri, sada);
  if (!smem.ok) throw new UpisGreska(smem.razlog, 409);

  const radnici = await prisma.$transaction(async (tx) => {
    const r = await tx.upisPokrovitelja.updateMany({
      where: { id, obrisanAt: null },
      data: {
        obrisanAt: sada,
        izmenaNaziv: null, izmenaMaticniBroj: null, izmenaLogoUrl: null, izmenaPodnetaAt: null,
        ...(ukloniSaRangListe ? { uklonjenSaRangListeAt: sada } : {}),
      },
    });
    if (r.count !== 1) throw new UpisGreska("Upis je već obrisan.", 409);
    await tx.ugovorDobra.updateMany({
      where: { upisId: id, status: { in: ["NA_PREGLEDU", "CEKA_POTPIS"] } },
      data: { status: "ODBIJEN", odbijenoRazlog: "Upis pokrovitelja je obrisan.", potpisKodHash: null, potpisKodIstice: null },
    });
    // Set 5.1.2: prijava partnerstva koja čeka odluku (donacije čl. 38) — prihvaćeno partnerstvo traje.
    await tx.partnerstvo.updateMany({
      where: { upisId: id, status: "NA_PREGLEDU" },
      data: { status: "ODBIJENO", odbijenoRazlog: "Upis pokrovitelja je obrisan." },
    });
    await tx.pokroviteljPrijava.updateMany({
      where: { upisId: id, status: "CEKA_POTPIS" },
      data: { status: "ODBIJENA", odbijenoRazlog: "Upis pokrovitelja je obrisan." },
    });
    const ovlascenja = await tx.davalacZaposleni.findMany({
      where: { upisId: id, opozvanAt: null },
      select: { zaposleniUserId: true },
    });
    await tx.davalacZaposleni.updateMany({
      where: { upisId: id, opozvanAt: null },
      data: { opozvanAt: sada, opozvanRazlog: "BRISANJE_UPISA" },
    });
    return ovlascenja;
  });
  if (radnici.length > 0) {
    const { obavestiRadnika } = await import("./pokroviteljstvo-dobrima");
    for (const r of radnici) await obavestiRadnika(r.zaposleniUserId, u.naziv, false);
  }
}

/** Na zahtev korisnika koji je vodio upis — pokrovitelj se uklanja i sa rang-liste (čl. 18 st. 4). */
export async function ukloniUpisSaRangListe(id: string, userId: string) {
  const u = await upisVlasnika(id, userId);
  if (!u.obrisanAt) throw new UpisGreska("Sa spiska se uklanja samo obrisan upis. Prvo obriši upis.", 409);
  await prisma.upisPokrovitelja.updateMany({
    where: { id, uklonjenSaRangListeAt: null },
    data: { uklonjenSaRangListeAt: new Date() },
  });
}

/**
 * Brisanje upisa na zahtev firme, preduzetnika ili nosioca gazdinstva čiji je upis izvršen bez
 * njihovog znanja (čl. 18 st. 5, odluka vlasnika 24.12.2026, br. 10). Ugovori sa vaučerima koji
 * važe se raskidaju po čl. 35 st. 2–4 (otpis onome ko je upis vodio, firma ne ide na listu
 * zabrane), pa se upis briše, a pokrovitelj skida i sa spiska. Korisnik koji ga je vodio dobija
 * obaveštenje sa razlogom (za raskid zasebno, sa iznosom otpisa — pravilo 3).
 */
export async function obrisiUpisNaZahtevFirme(id: string, adminId: string, razlogUnos: unknown) {
  const razlog = typeof razlogUnos === "string" ? razlogUnos.trim() : "";
  if (razlog.length < 10) throw new UpisGreska("Upiši obrazloženje; ide korisniku i u dnevnik izmena.");
  const u = await prisma.upisPokrovitelja.findUnique({ where: { id }, select: { vlasnikUserId: true, naziv: true, obrisanAt: true } });
  if (!u) throw new UpisGreska("Upis nije pronađen.", 404);
  if (u.obrisanAt) throw new UpisGreska("Upis je već obrisan.", 409);
  const { raskiniUgovoreObrisanogUpisa } = await import("./pokroviteljstvo-dobrima");
  const raskinuto = await raskiniUgovoreObrisanogUpisa(id, adminId, razlog);
  await obrisiUpis(id, u.vlasnikUserId, true);
  await logAdminAkcija(adminId, "UPIS_POKROVITELJA_OBRISAN", id, `na zahtev firme; raskinuto ugovora ${raskinuto}; razlog: ${razlog}`);
  await obavesti(u.vlasnikUserId, {
    tip: "upis_pokrovitelja",
    kljuc: "notifikacije.upis_pokrovitelja_obrisan",
    parametri: { naziv: u.naziv, razlog },
    naslov: "Upis je obrisan",
    tekst: `Fondacija je obrisala upis „${u.naziv}“. Razlog: ${razlog}`,
    link: "/postani-pokrovitelj",
  });
}

/** Gašenje naloga: upisi koji se smeju obrisati se brišu (prestaje prikaz na mapi). Ne baca. */
export async function obrisiUpisePriGasenjuNaloga(userId: string) {
  // Pripremljen, a neprihvaćen upis (čl. 16 st. 6, set 5.1.2) se briše sa nalogom.
  await prisma.pripremaPokroviteljstva
    .deleteMany({ where: { korisnikId: userId, prihvacenoAt: null } })
    .catch((e) => console.error("[upis-pokrovitelja] brisanje pripremljenog upisa nije uspelo", userId, e));
  try {
    const upisi = await prisma.upisPokrovitelja.findMany({
      where: { vlasnikUserId: userId, obrisanAt: null },
      select: { id: true },
    });
    for (const u of upisi) {
      try {
        await obrisiUpis(u.id, userId, false);
      } catch {
        // Upis sa neiskorišćenim vaučerima ostaje — vaučeri moraju moći da se iskoriste.
      }
    }
  } catch (e) {
    console.error("[upis-pokrovitelja] brisanje upisa pri gašenju naloga nije uspelo", userId, e);
  }
}

// ─── Fondacija (čl. 18 st. 1 i 2) ────────────────────────────────────────────

/** Upisi za administratorski tim. Ovde (i samo ovde) idu MB, PIB, BPG, ime i kontakt. */
export async function listaUpisaZaAdmina() {
  const redovi = await prisma.upisPokrovitelja.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 300,
    include: {
      vlasnik: { select: { pseudonim: true } },
      zabrane: { where: { skinutoAt: null }, select: { id: true } },
    },
  });
  return redovi.map((u) => ({
    id: u.id,
    vrsta: u.vrsta,
    status: u.status,
    vlasnikPseudonim: u.vlasnik.pseudonim,
    naziv: u.naziv,
    pravniOblik: u.pravniOblik,
    adresaSedista: u.adresaSedista,
    drzava: u.drzava,
    maticniBroj: u.maticniBroj,
    pib: u.pib,
    bpg: u.bpg,
    imePrezime: u.imePrezime,
    zastupnikFunkcija: u.zastupnikFunkcija,
    odnosPremaDavaocu: u.odnosPremaDavaocu,
    kontaktEmail: u.kontaktEmail,
    kontaktTelefon: u.kontaktTelefon,
    logoUrl: u.logoUrl,
    mapaMesto: u.mapaMesto,
    mapaAdresa: u.mapaAdresa,
    izjavaAdresaAt: u.izjavaAdresaAt?.toISOString() ?? null,
    izjavaOvlascenjaAt: u.izjavaOvlascenjaAt?.toISOString() ?? null,
    potvrdaEvidentiranjaAt: u.potvrdaEvidentiranjaAt?.toISOString() ?? null,
    aprProveraAt: u.aprProveraAt?.toISOString() ?? null,
    statusURegistru: u.statusURegistru,
    statusURegistruAt: u.statusURegistruAt?.toISOString() ?? null,
    odbijenoRazlog: u.odbijenoRazlog,
    izmenaNaziv: u.izmenaNaziv,
    izmenaMaticniBroj: u.izmenaMaticniBroj,
    izmenaLogoUrl: u.izmenaLogoUrl,
    izmenaPodnetaAt: u.izmenaPodnetaAt?.toISOString() ?? null,
    obrisanAt: u.obrisanAt?.toISOString() ?? null,
    uklonjenSaRangListeAt: u.uklonjenSaRangListeAt?.toISOString() ?? null,
    naListiZabrane: u.zabrane.length > 0,
    createdAt: u.createdAt.toISOString(),
  }));
}

/**
 * Odobrenje upisa (čl. 18 st. 1). 🔴 Za pravno lice i preduzetnika obavezna je
 * izričita potvrda da su naziv i broj upoređeni sa registrom privrednih
 * subjekata; beleži se samo DA je poređenje izvršeno. Gazdinstvo se ne poredi sa
 * APR-om (Fondacija može zatražiti potvrdu o upisu u registar kad za to postoji razlog).
 */
export async function odobriUpis(
  id: string,
  adminId: string,
  potvrde: { aprUporedjeno: boolean; statusURegistru?: unknown },
) {
  const u = await prisma.upisPokrovitelja.findUnique({ where: { id } });
  if (!u) throw new UpisGreska("Upis nije pronađen.", 404);
  if (u.obrisanAt) throw new UpisGreska("Upis je obrisan.", 409);
  const firma = u.vrsta === "FIRMA";
  if (firma && !potvrde.aprUporedjeno)
    throw new UpisGreska("Pre odobrenja potvrdi da se naziv i broj poklapaju sa registrom.");
  // Čl. 18 st. 1 (set 5.2.6): uz poređenje Fondacija beleži i status u registru.
  const statusURegistru: StatusURegistru | null = firma && jeStatusURegistru(potvrde.statusURegistru) ? potvrde.statusURegistru : null;
  if (firma && !statusURegistru) throw new UpisGreska("Izaberi status pokrovitelja u registru (APR).");
  if (statusZatvaraPokroviteljstvo(statusURegistru)) throw new UpisGreska(`${PORUKA_STATUS_ZATVARA} Odbij upis uz obrazloženje.`, 409);
  if (u.status !== "NA_PROVERI") throw new UpisGreska("Upis je već obrađen.", 409);
  const sada = new Date();
  const r = await prisma.upisPokrovitelja.updateMany({
    where: { id, status: "NA_PROVERI", obrisanAt: null },
    data: {
      status: "ODOBREN", odlukaAt: sada, odlukaAdminId: adminId, odbijenoRazlog: null,
      ...(firma ? { aprProveraAt: sada, aprProverioId: adminId, statusURegistru, statusURegistruAt: sada } : {}),
    },
  });
  if (r.count === 0) throw new UpisGreska("Upis je već obrađen.", 409);
  await logAdminAkcija(adminId, "UPIS_POKROVITELJA_ODOBREN", id, firma ? `poređenje sa registrom izvršeno; status ${statusURegistru}` : "gazdinstvo");
  await obavesti(u.vlasnikUserId, {
    tip: "upis_pokrovitelja",
    kljuc: "notifikacije.upis_pokrovitelja_odobren",
    parametri: { naziv: u.naziv },
    naslov: "Upis je odobren",
    tekst: `Upis „${u.naziv}“ je odobren. Sada možeš da napraviš vaučere.`,
    // Poruka vodi pravo na „Novi vaučer“ (odluka vlasnika 24.12.2026, br. 12).
    link: `/postani-pokrovitelj/${id}?novi=1`,
  });
}

/**
 * Ponovna provera statusa u registru (čl. 18 st. 1, set 5.2.6) — za odobren upis pravnog
 * lica ili preduzetnika, u svakom trenutku. Brisan, likvidacija i stečaj zatvaraju svaku dalju
 * prijavu (`upisSpremanZaPrijavu`) i prihvatanje prijave u toku; zaključeni ugovori i izdati
 * vaučeri se ne diraju — za njih važe ugovor i čl. 35. Prekid delatnosti uvodi kvotu (čl. 29 st. 6).
 */
export async function zabeleziStatusURegistru(id: string, adminId: string, status: unknown) {
  if (!jeStatusURegistru(status)) throw new UpisGreska("Izaberi status pokrovitelja u registru (APR).");
  const u = await prisma.upisPokrovitelja.findUnique({
    where: { id },
    select: { vrsta: true, status: true, obrisanAt: true, statusURegistru: true, vlasnikUserId: true, naziv: true },
  });
  if (!u) throw new UpisGreska("Upis nije pronađen.", 404);
  if (u.vrsta !== "FIRMA") throw new UpisGreska("Gazdinstvo se ne poredi sa APR-om.", 409);
  if (u.status !== "ODOBREN" || u.obrisanAt) throw new UpisGreska("Status se beleži uz odobren upis.", 409);
  const sada = new Date();
  await prisma.upisPokrovitelja.update({
    where: { id },
    data: { statusURegistru: status, statusURegistruAt: sada, aprProveraAt: sada, aprProverioId: adminId },
  });
  await logAdminAkcija(adminId, "UPIS_POKROVITELJA_STATUS_REGISTRA", id, `${u.statusURegistru ?? "—"} → ${status}`);
  if (u.statusURegistru !== status && status !== "AKTIVAN") {
    await obavesti(u.vlasnikUserId, {
      tip: "upis_pokrovitelja",
      kljuc: statusZatvaraPokroviteljstvo(status)
        ? "notifikacije.upis_pokrovitelja_status_zatvara"
        : "notifikacije.upis_pokrovitelja_status_prekid",
      parametri: { naziv: u.naziv },
      naslov: "Status pokrovitelja u registru",
      tekst: statusZatvaraPokroviteljstvo(status)
        ? `Prema registru, „${u.naziv}" je brisan, u likvidaciji ili u stečaju, pa iz upisa više ne može da se podnese prijava pokroviteljstva. Zaključeni ugovori i izdati vaučeri ostaju.`
        : `Prema registru, „${u.naziv}" je privremeno prekinuo obavljanje delatnosti. Dok traje prekid, ugovor o dobrima sadrži najmanji broj vaučera čija je vrednost bar 10.000 dinara, po ceni do 20.000 dinara.`,
      link: `/postani-pokrovitelj/${id}`,
    });
  }
}

export async function odbijUpis(id: string, adminId: string, razlog: string) {
  const r0 = typeof razlog === "string" ? razlog.trim() : "";
  if (r0.length < 5) throw new UpisGreska("Obrazloženje je obavezno.");
  const u = await prisma.upisPokrovitelja.findUnique({ where: { id }, select: { vlasnikUserId: true, naziv: true, status: true } });
  if (!u) throw new UpisGreska("Upis nije pronađen.", 404);
  const r = await prisma.upisPokrovitelja.updateMany({
    where: { id, status: "NA_PROVERI" },
    data: { status: "ODBIJEN", odbijenoRazlog: r0, odlukaAt: new Date(), odlukaAdminId: adminId },
  });
  if (r.count === 0) throw new UpisGreska("Upis je već obrađen.", 409);
  await logAdminAkcija(adminId, "UPIS_POKROVITELJA_ODBIJEN", id, r0);
  await obavesti(u.vlasnikUserId, {
    tip: "upis_pokrovitelja",
    kljuc: "notifikacije.upis_pokrovitelja_odbijen",
    parametri: { naziv: u.naziv, razlog: r0 },
    naslov: "Upis je odbijen",
    tekst: `Upis „${u.naziv}" je odbijen. Razlog: ${r0}`,
    link: `/postani-pokrovitelj/${id}`,
  });
}

/** Odobrenje izmene naziva, MB odnosno logotipa (čl. 18 st. 2) — uz poređenje sa registrom kad se menja naziv ili MB firme. */
export async function odobriIzmenuUpisa(id: string, adminId: string, potvrde: { aprUporedjeno: boolean }) {
  const u = await prisma.upisPokrovitelja.findUnique({ where: { id } });
  if (!u || !u.izmenaPodnetaAt) throw new UpisGreska("Izmena nije pronađena.", 404);
  const menjaRegistar = u.vrsta === "FIRMA" && (u.izmenaNaziv || u.izmenaMaticniBroj);
  if (menjaRegistar && !potvrde.aprUporedjeno)
    throw new UpisGreska("Pre odobrenja potvrdi da se novi naziv odnosno matični broj poklapaju sa registrom.");
  if (u.izmenaMaticniBroj && (await vecUpisan({ drzava: u.drzava, maticniBroj: u.izmenaMaticniBroj }, u.id)))
    throw new UpisGreska(PORUKA_VEC_UPISAN, 409);
  const sada = new Date();
  await prisma.upisPokrovitelja.update({
    where: { id },
    data: {
      ...(u.izmenaNaziv ? { naziv: u.izmenaNaziv } : {}),
      ...(u.izmenaMaticniBroj ? { maticniBroj: u.izmenaMaticniBroj } : {}),
      ...(u.izmenaLogoUrl ? { logoUrl: u.izmenaLogoUrl } : {}),
      ...(menjaRegistar ? { aprProveraAt: sada, aprProverioId: adminId } : {}),
      izmenaNaziv: null, izmenaMaticniBroj: null, izmenaLogoUrl: null, izmenaPodnetaAt: null, izmenaOdbijenaRazlog: null,
    },
  });
  await logAdminAkcija(adminId, "UPIS_POKROVITELJA_IZMENA_ODOBRENA", id, menjaRegistar ? "poređenje sa registrom izvršeno" : "");
  await obavesti(u.vlasnikUserId, {
    tip: "upis_pokrovitelja",
    kljuc: "notifikacije.upis_pokrovitelja_izmena_odobrena",
    parametri: { naziv: u.izmenaNaziv ?? u.naziv },
    naslov: "Izmena upisa pokrovitelja je odobrena",
    tekst: `Fondacija je odobrila izmenu upisa „${u.izmenaNaziv ?? u.naziv}".`,
    link: `/postani-pokrovitelj/${id}`,
  });
}

export async function odbijIzmenuUpisa(id: string, adminId: string, razlog: string) {
  const r0 = typeof razlog === "string" ? razlog.trim() : "";
  if (r0.length < 5) throw new UpisGreska("Obrazloženje je obavezno.");
  const u = await prisma.upisPokrovitelja.findUnique({ where: { id }, select: { vlasnikUserId: true, naziv: true, izmenaPodnetaAt: true } });
  if (!u || !u.izmenaPodnetaAt) throw new UpisGreska("Izmena nije pronađena.", 404);
  await prisma.upisPokrovitelja.update({
    where: { id },
    data: { izmenaNaziv: null, izmenaMaticniBroj: null, izmenaLogoUrl: null, izmenaPodnetaAt: null, izmenaOdbijenaRazlog: r0 },
  });
  await logAdminAkcija(adminId, "UPIS_POKROVITELJA_IZMENA_ODBIJENA", id, r0);
  await obavesti(u.vlasnikUserId, {
    tip: "upis_pokrovitelja",
    kljuc: "notifikacije.upis_pokrovitelja_izmena_odbijena",
    parametri: { naziv: u.naziv, razlog: r0 },
    naslov: "Izmena upisa pokrovitelja je odbijena",
    tekst: `Izmena upisa „${u.naziv}" je odbijena; važe ranije odobreni podaci. Razlog: ${r0}`,
    link: `/postani-pokrovitelj/${id}`,
  });
}

// ─── Mapa (čl. 26 st. 2; gazdinstva čl. 19) ─────────────────────────────────

export type TackaPokroviteljaSaVaucerima = TackaPokrovitelja & {
  /** Upis kome tačka pripada — kod mesta predaje id tačke nije id upisa (set 5.1.2). */
  upisId?: string;
  /** Broj slobodnih vaučera važećih ugovora — 🔴 nikad POEN ni dinari. */
  vauceri: number;
  /** Gazdinstvo iz modula gazdinstava sa kojim je upis povezan (spaja se u jednu tačku). */
  /** Firma ili gazdinstvo — spisak „Firme" nosi samo firme. */
  vrsta: "FIRMA" | "GAZDINSTVO";
};

/**
 * Pokrovitelji za javnu mapu: odobreni, neobrisani upisi sa tačkom i izjavom o
 * adresi. Uz svaku tačku samo naziv, logotip, mesto, adresa i broj slobodnih
 * vaučera (čl. 26 st. 2: „uz ponudu vaučera"). 🔴 Bez MB, PIB, BPG, imena i kontakta.
 */
export async function pokroviteljiZaMapu(): Promise<TackaPokroviteljaSaVaucerima[]> {
  const sada = new Date();
  const upisi = await prisma.upisPokrovitelja.findMany({
    where: { status: "ODOBREN", obrisanAt: null, mapaLat: { not: null }, mapaLng: { not: null } },
    select: {
      id: true, vrsta: true, status: true, obrisanAt: true, naziv: true, logoUrl: true,
      mapaMesto: true, mapaAdresa: true, mapaLat: true, mapaLng: true,
    },
  });
  const ids = upisi.map((u) => u.id);
  const slobodni = ids.length
    ? await prisma.vaucer.findMany({
        where: { status: "SLOBODAN", ugovor: { upisId: { in: ids }, status: "POTPISAN", vaziDo: { gt: sada } } },
        select: { status: true, ugovor: { select: { upisId: true, status: true, vaziDo: true } } },
      })
    : [];
  const izlaz: TackaPokroviteljaSaVaucerima[] = [];
  for (const u of upisi) {
    const t = javniPrikazUpisa(u);
    if (!t) continue;
    izlaz.push({
      ...t,
      vauceri: slobodni.filter((v) => v.ugovor.upisId === u.id && jeNeiskoriscenVaucer(v, sada)).length,
      vrsta: u.vrsta,
    });
  }
  return izlaz;
}

/**
 * Mesta predaje, odnosno pružanja pokrovitelja dobrima za javnu mapu (čl. 18
 * st. 4, čl. 26 st. 2; set 5.1.2): dok ima vaučere koji važe. Uz tačku isti broj slobodnih
 * vaučera kao uz adresu iz upisa.
 */
export async function mestaPredajeZaMapu(): Promise<TackaPokroviteljaSaVaucerima[]> {
  const sada = new Date();
  const upisi = await prisma.upisPokrovitelja.findMany({
    where: { status: "ODOBREN", obrisanAt: null, ugovori: { some: { status: "POTPISAN", vaziDo: { gt: sada } } } },
    select: {
      id: true, vrsta: true, status: true, obrisanAt: true, naziv: true, logoUrl: true, mapaMesto: true, mapaAdresa: true,
      ugovori: {
        where: { status: "POTPISAN", vaziDo: { gt: sada } },
        select: {
          status: true, vaziDo: true, mesto: true, adresaPredaje: true, dodatnaMestaPredaje: true, dodatneAdresePredaje: true,
          tackePredaje: true,
          vauceri: { where: { status: { in: ["SLOBODAN", "DODELJEN"] } }, select: { status: true } },
        },
      },
    },
  });
  const izlaz: TackaPokroviteljaSaVaucerima[] = [];
  for (const u of upisi) {
    const slobodno = u.ugovori.reduce((n, g) => n + g.vauceri.filter((v) => v.status === "SLOBODAN").length, 0);
    for (const t of tackePredaje(u, u.ugovori, koordinateZaMesto, sada)) {
      izlaz.push({ ...t, vauceri: slobodno, vrsta: u.vrsta });
    }
  }
  return izlaz;
}
