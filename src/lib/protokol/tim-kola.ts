/**
 * Tim Kola — servis (Pravilnik o operativnom doprinosu Glava VIII, čl. 26–31; set 5.2.4;
 * Registar radnja br. 30; Politika čl. 30 st. 6–9). Re-eksportuje čista pravila iz
 * `src/lib/tim-kola-pravila.ts`, pa server ima jedan ulaz.
 *
 * Tok: UO otvara odsek (u Fazi 2 UO i Gornje Kolo), a admin to upisuje → učesnik se
 * javlja sam (`PRIJAVLJEN`) → admin upisuje da je ugovor o volontiranju zaključen
 * (`AKTIVAN`; ugovor je na papiru) → volonter se prijavljuje na termine → koordinator
 * ili admin beleži dolazak → volonter prestaje kad hoće (`PRESTAO`).
 *
 * 🔴 Ovde nema POEN-a: volontiranje samo po sebi ne evidentira POEN (čl. 31), a posledica
 * nedolaska nije novčana i ne dira zapis u evidenciji Protokola (čl. 30 st. 3). Modul ne
 * čita ni ne menja zapise POEN-a. 🔴 Ime, adresa i datum rođenja iz ugovora ne ulaze u
 * bazu; beleži se samo datum zaključenja i prestanka. Izmene idu u `prisma.$transaction()`;
 * obaveštenja idu posle nje i ne bacaju.
 */
import { procitajImePrezime } from "@/lib/identitet-pravila";
import { ispravanTelefon } from "@/lib/nov-clan-pravila";
import { razresiMesto } from "@/lib/naselje";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { obavesti } from "@/lib/notifikacije";
import { ucitajStatus } from "./status";
import {
  SEKTORI,
  jeOtvoren,
  nadjiOdsek,
  ocistiTekst,
  posledicaNedolaska,
  proveriNapomenu,
  proveriTermin,
  smeBeleziDolazak,
  smePovuciPrijavu,
  smePrijavitiNaTermin,
  smeVolontirati,
  stanjeNedolazaka,
  trazePoverljivost,
  PORUKA_ROK_POVLACENJA,
  type Ko,
  type Posledica,
  type Provera,
} from "@/lib/tim-kola-pravila";

export * from "@/lib/tim-kola-pravila";

type Tx = Prisma.TransactionClient;

export class TimGreska extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function baci(p: Provera) {
  if (!p.ok) throw new TimGreska(p.razlog, p.status);
}

/** Volonter koji nije prestao (jedan po čoveku — `aktivanKljuc`). */
const ZIV = { status: { in: ["PRIJAVLJEN", "AKTIVAN"] } } as const satisfies Prisma.TimVolonterWhereInput;

/** Koliko termina unazad se prikazuje u rasporedu (radi beleženja dolaska). */
const PROSLI_TERMINI_DANA = 30;

function odsekIliBaci(kod: unknown) {
  const o = nadjiOdsek(kod);
  if (!o) throw new TimGreska("Nepoznat odsek.", 404);
  return o;
}

async function statusIliBaci(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { status: true, deaktiviranAt: true } });
  if (!u || u.status !== "ACTIVE" || u.deaktiviranAt) throw new TimGreska("Nemaš pristup ovome.", 403);
  const s = await ucitajStatus(userId);
  if (!s) throw new TimGreska("Nemaš pristup ovome.", 403);
  return s;
}

/** Vremena nedolazaka volontera u odseku (trenutak beleženja, inače početak termina). */
async function nedolasciU(db: Tx | typeof prisma, userId: string, odsekKod: string): Promise<Date[]> {
  const redovi = await db.timPrijavaTermina.findMany({
    where: { userId, status: "NIJE_DOSAO", termin: { odsekKod } },
    select: { belezenoAt: true, termin: { select: { pocetak: true } } },
  });
  return redovi.map((r) => r.belezenoAt ?? r.termin.pocetak);
}

// ─── Mapa sektora i moj zapis ────────────────────────────────────────────────

export type MojZapis = {
  odsek: string;
  ko: Ko;
  status: "PRIJAVLJEN" | "AKTIVAN";
  ugovorZakljucenAt: string | null;
  koordinator: boolean;
  /** Status i dalje dozvoljava volontiranje u odseku (čl. 28). */
  smeStatusom: boolean;
  zabranaDo: string | null;
  trajno: boolean;
  posledice: { kada: string; posledica: Posledica }[];
};

/**
 * Mapa sektora sa odsecima (otvoren, broj aktivnih volontera, sme li posmatrač da se
 * javi) i sopstveni volonterski zapis. Broj je zbir — bez podatka po licu.
 */
export async function mapaTima(userId: string) {
  const status = await statusIliBaci(userId);
  const [odseci, brojevi, moj] = await Promise.all([
    prisma.timOdsek.findMany({ select: { kod: true, otvorenAt: true, zatvorenAt: true } }),
    prisma.timVolonter.groupBy({ by: ["odsekKod"], where: { status: "AKTIVAN" }, _count: { _all: true } }),
    prisma.timVolonter.findFirst({ where: { userId, ...ZIV } }),
  ]);
  const otvoren = new Map(odseci.map((o) => [o.kod, jeOtvoren(o)]));
  const broj = new Map(brojevi.map((b) => [b.odsekKod, b._count._all]));

  let mojZapis: MojZapis | null = null;
  if (moj) {
    const o = nadjiOdsek(moj.odsekKod);
    const st = stanjeNedolazaka(await nedolasciU(prisma, userId, moj.odsekKod));
    mojZapis = {
      odsek: moj.odsekKod,
      ko: o?.ko ?? "C",
      status: moj.status as "PRIJAVLJEN" | "AKTIVAN",
      ugovorZakljucenAt: moj.ugovorZakljucenAt?.toISOString() ?? null,
      koordinator: moj.koordinator,
      smeStatusom: o ? smeVolontirati(status, o.ko) : false,
      zabranaDo: st.zabranaDo?.toISOString() ?? null,
      trajno: st.trajno,
      posledice: st.posledice.map((p) => ({ kada: p.kada.toISOString(), posledica: p.posledica })),
    };
  }

  return {
    sektori: SEKTORI.map((s) => ({
      kod: s.kod,
      odseci: s.odseci.map((o) => ({
        kod: o.kod,
        ko: o.ko,
        otvoren: otvoren.get(o.kod) ?? false,
        brojAktivnih: broj.get(o.kod) ?? 0,
        smem: smeVolontirati(status, o.ko),
        poverljivost: trazePoverljivost(o.ko),
      })),
    })),
    moj: mojZapis,
  };
}

// ─── Javljanje i prestanak ───────────────────────────────────────────────────

/**
 * Učesnik se javlja sam za otvoren odsek (čl. 28, 29). Volonterom postaje tek kad
 * admin upiše da je ugovor zaključen. Jedan živ odsek po čoveku. Za odseke K i Č
 * izjava o poverljivosti se daje pre prvog uvida (čl. 28 st. 4), dakle uz javljanje.
 */
export async function javiSe(userId: string, odsekKod: unknown, poverljivost: unknown) {
  const o = odsekIliBaci(odsekKod);
  const status = await statusIliBaci(userId);
  if (!smeVolontirati(status, o.ko)) throw new TimGreska("Tvoj status ne dozvoljava volontiranje u ovom odseku.", 403);
  if (trazePoverljivost(o.ko) && poverljivost !== true) {
    throw new TimGreska("Za ovaj odsek se pre prvog uvida daje izjava o poverljivosti.", 400);
  }
  const sada = new Date();
  try {
    return await prisma.$transaction(async (tx) => {
      const red = await tx.timOdsek.findUnique({ where: { kod: o.kod } });
      if (!jeOtvoren(red)) throw new TimGreska("Odsek još nije otvoren.", 409);
      const postoji = await tx.timVolonter.findFirst({ where: { userId, ...ZIV }, select: { id: true } });
      if (postoji) throw new TimGreska("Već si u jednom odseku. Ako želiš drugi, prvo prestani u ovom.", 409);
      const v = await tx.timVolonter.create({
        data: {
          userId,
          odsekKod: o.kod,
          status: "PRIJAVLJEN",
          aktivanKljuc: userId,
          poverljivostAt: trazePoverljivost(o.ko) ? sada : null,
        },
        select: { id: true },
      });
      return { ok: true, id: v.id };
    });
  } catch (e) {
    if (typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002") {
      throw new TimGreska("Već si u jednom odseku. Ako želiš drugi, prvo prestani u ovom.", 409);
    }
    throw e;
  }
}

/**
 * Prestanak volontiranja u transakciji (čl. 29 st. 2): bez obrazloženja. Prijave na
 * termine se brišu, jer se čuvaju samo dok traje ugovor (Politika čl. 30 st. 8); datum
 * zaključenja i prestanka ostaje (rok iz radnje br. 30). Ko se samo javio, a ugovor nije
 * zaključen, nema šta da se čuva — red se briše.
 */
async function zavrsiVolontera(tx: Tx, v: { id: string; userId: string; odsekKod: string; ugovorZakljucenAt: Date | null }, sada: Date) {
  await tx.timPrijavaTermina.deleteMany({ where: { userId: v.userId, termin: { odsekKod: v.odsekKod } } });
  // Prijava za Tim (ime, telefon, odgovori) briše se kad čovek prestane da volontira (Politika čl. 30 st. 6).
  await tx.timPrijava.deleteMany({ where: { userId: v.userId } });
  if (!v.ugovorZakljucenAt) {
    await tx.timVolonter.delete({ where: { id: v.id } });
    return;
  }
  await tx.timVolonter.update({
    where: { id: v.id },
    data: { status: "PRESTAO", prestaoAt: sada, aktivanKljuc: null, koordinator: false },
  });
}

/** Volonter prestaje kad hoće, bez obrazloženja (čl. 29 st. 2). */
export async function prestani(userId: string) {
  const sada = new Date();
  return prisma.$transaction(async (tx) => {
    const v = await tx.timVolonter.findFirst({ where: { userId, ...ZIV } });
    if (!v) throw new TimGreska("Nisi u Timu Kola.", 404);
    await zavrsiVolontera(tx, v, sada);
    return { ok: true };
  });
}

/**
 * Izlaz naloga iz sistema (istupanje, isključenje, nepostojeći nalog): zove ga
 * `ugasiOznakeNaloga` u ISTOJ transakciji. Lice bez statusa učesnika ne volontira
 * (čl. 28 st. 1), pa volontiranje prestaje kao da je volonter prestao sam.
 */
export async function zatvoriTimKolaPriIzlazu(tx: Tx, userId: string) {
  const sada = new Date();
  await tx.timPrijava.deleteMany({ where: { userId } });
  const zivi = await tx.timVolonter.findMany({ where: { userId, ...ZIV } });
  for (const v of zivi) await zavrsiVolontera(tx, v, sada);
  // Prijave na termine iz ranijih odseka (posle prestanka ih ne bi trebalo biti).
  await tx.timPrijavaTermina.deleteMany({ where: { userId } });
}

// ─── Koordinator, termini, prijave ──────────────────────────────────────────

/** Aktivan volonter odseka čiji status i dalje dozvoljava volontiranje u njemu. */
async function aktivanVolonter(userId: string, odsekKod: string) {
  const o = odsekIliBaci(odsekKod);
  const [v, status] = await Promise.all([
    prisma.timVolonter.findFirst({ where: { userId, odsekKod, status: "AKTIVAN" } }),
    ucitajStatus(userId),
  ]);
  const smeStatusom = status ? smeVolontirati(status, o.ko) : false;
  return { v, smeStatusom, o };
}

/** Koordinator odseka (aktivan, sa statusom koji dozvoljava odsek) ili admin. */
async function koordinatorIliAdmin(userId: string, admin: boolean, odsekKod: string) {
  if (admin) return;
  const { v, smeStatusom } = await aktivanVolonter(userId, odsekKod);
  if (!v?.koordinator || !smeStatusom) throw new TimGreska("Ovo rade koordinator odseka i administratorski tim.", 403);
}

/**
 * Raspored termina odseka. Vide ga samo aktivni volonteri tog odseka i admin
 * (radnja br. 30: koordinator i volonteri odseka vide pseudonim, raspored i prijave).
 * Dolazak i nedolazak drugih vide samo koordinator i admin; volonter vidi svoj.
 */
export async function terminiOdseka(userId: string, admin: boolean, odsekKod: unknown) {
  const o = odsekIliBaci(odsekKod);
  let koordinator = admin;
  if (!admin) {
    await statusIliBaci(userId);
    const { v, smeStatusom } = await aktivanVolonter(userId, o.kod);
    if (!v) throw new TimGreska("Raspored vide volonteri odseka.", 403);
    if (!smeStatusom) throw new TimGreska("Tvoj status trenutno ne dozvoljava volontiranje u ovom odseku.", 403);
    if (trazePoverljivost(o.ko) && !v.poverljivostAt) throw new TimGreska("Pre prvog uvida daje se izjava o poverljivosti.", 428);
    koordinator = v.koordinator;
  }
  const sada = new Date();
  const od = new Date(sada.getTime() - PROSLI_TERMINI_DANA * 24 * 60 * 60 * 1000);
  const termini = await prisma.timTermin.findMany({
    where: { odsekKod: o.kod, pocetak: { gte: od } },
    orderBy: { pocetak: "asc" },
    select: {
      id: true,
      pocetak: true,
      kraj: true,
      opis: true,
      mesta: true,
      otkazanAt: true,
      prijave: {
        where: { status: { in: ["PRIJAVLJEN", "DOSAO", "NIJE_DOSAO"] } },
        orderBy: { createdAt: "asc" },
        select: { userId: true, status: true, user: { select: { pseudonim: true } } },
      },
    },
  });
  return {
    koordinator,
    termini: termini.map((t) => {
      const moja = t.prijave.find((p) => p.userId === userId) ?? null;
      return {
        id: t.id,
        pocetak: t.pocetak.toISOString(),
        kraj: t.kraj.toISOString(),
        opis: t.opis,
        mesta: t.mesta,
        zauzeto: t.prijave.length,
        otkazan: t.otkazanAt != null,
        pocetakProsao: sada.getTime() >= t.pocetak.getTime(),
        mojaPrijava: moja?.status ?? null,
        smePovuci: moja?.status === "PRIJAVLJEN" && smePovuciPrijavu(t.pocetak, sada),
        prijavljeni: t.prijave.map((p) => ({
          pseudonim: p.user.pseudonim,
          ...(koordinator ? { userId: p.userId, status: p.status } : {}),
        })),
      };
    }),
  };
}

/** Nov termin odseka — koordinator ili admin (čl. 30; Prilog 2 čl. 5 st. 1). */
export async function napraviTermin(
  userId: string,
  admin: boolean,
  ulaz: { odsek: unknown; pocetak: unknown; kraj: unknown; opis: unknown; mesta: unknown },
) {
  const o = odsekIliBaci(ulaz.odsek);
  await koordinatorIliAdmin(userId, admin, o.kod);
  const pocetak = new Date(String(ulaz.pocetak));
  const kraj = new Date(String(ulaz.kraj));
  const opis = ocistiTekst(ulaz.opis);
  const mesta = Number(ulaz.mesta);
  baci(proveriTermin({ pocetak, kraj, opis, mesta, sada: new Date() }));
  return prisma.$transaction(async (tx) => {
    const red = await tx.timOdsek.findUnique({ where: { kod: o.kod } });
    if (!jeOtvoren(red)) throw new TimGreska("Odsek nije otvoren.", 409);
    const t = await tx.timTermin.create({
      data: { odsekKod: o.kod, pocetak, kraj, opis, mesta, createdById: userId },
      select: { id: true },
    });
    return { ok: true, id: t.id };
  });
}

/** Otkazivanje termina — koordinator ili admin; prijavljeni dobijaju obaveštenje, posledice nema. */
export async function otkaziTermin(userId: string, admin: boolean, terminId: string) {
  const t = await prisma.timTermin.findUnique({ where: { id: terminId }, select: { odsekKod: true } });
  if (!t) throw new TimGreska("Termin ne postoji.", 404);
  await koordinatorIliAdmin(userId, admin, t.odsekKod);
  const prijavljeni = await prisma.$transaction(async (tx) => {
    const sveze = await tx.timTermin.findUnique({ where: { id: terminId }, select: { otkazanAt: true, pocetak: true } });
    if (!sveze || sveze.otkazanAt) throw new TimGreska("Termin je već otkazan.", 409);
    if (sveze.pocetak.getTime() <= Date.now()) throw new TimGreska("Termin je već počeo.", 409);
    await tx.timTermin.update({ where: { id: terminId }, data: { otkazanAt: new Date() } });
    const p = await tx.timPrijavaTermina.findMany({ where: { terminId, status: "PRIJAVLJEN" }, select: { userId: true } });
    await tx.timPrijavaTermina.updateMany({ where: { terminId, status: "PRIJAVLJEN" }, data: { status: "POVUCEN", povucenAt: new Date() } });
    return p.map((x) => x.userId);
  });
  for (const id of prijavljeni) {
    await obavesti(id, {
      tip: "tim_kola_termin_otkazan",
      kljuc: "notifikacije.tim_kola_termin_otkazan",
      naslov: "Termin je otkazan",
      tekst: "Termin na koji si se prijavio u Timu Kola je otkazan. Prijava se ne računa kao nedolazak.",
      link: "/tim-kola",
      email: false,
    }).catch((e) => console.error("[tim-kola] obaveštenje", terminId, e));
  }
  return { ok: true };
}

/** Volonter se na termin prijavljuje sam (čl. 30 st. 1). Prijava je potvrda dolaska. */
export async function prijaviNaTermin(userId: string, terminId: string) {
  await statusIliBaci(userId);
  const t = await prisma.timTermin.findUnique({ where: { id: terminId }, select: { odsekKod: true } });
  if (!t) throw new TimGreska("Termin ne postoji.", 404);
  const { v, smeStatusom, o } = await aktivanVolonter(userId, t.odsekKod);
  if (v && trazePoverljivost(o.ko) && !v.poverljivostAt) throw new TimGreska("Pre prvog uvida daje se izjava o poverljivosti.", 428);
  const sada = new Date();
  return prisma.$transaction(async (tx) => {
    const termin = await tx.timTermin.findUnique({ where: { id: terminId } });
    if (!termin) throw new TimGreska("Termin ne postoji.", 404);
    const [zauzeto, nedolasci, postoji] = await Promise.all([
      tx.timPrijavaTermina.count({ where: { terminId, status: "PRIJAVLJEN" } }),
      nedolasciU(tx, userId, termin.odsekKod),
      tx.timPrijavaTermina.findUnique({ where: { terminId_userId: { terminId, userId } } }),
    ]);
    if (postoji && postoji.status !== "POVUCEN") throw new TimGreska("Već si prijavljen na ovaj termin.", 409);
    baci(
      smePrijavitiNaTermin({
        aktivanVolonterOdseka: Boolean(v),
        smeStatusom,
        nedolasci,
        pocetak: termin.pocetak,
        otkazan: termin.otkazanAt != null,
        zauzeto,
        mesta: termin.mesta,
        sada,
      }),
    );
    if (postoji) {
      await tx.timPrijavaTermina.update({
        where: { id: postoji.id },
        data: { status: "PRIJAVLJEN", povucenAt: null, createdAt: sada },
      });
    } else {
      await tx.timPrijavaTermina.create({ data: { terminId, userId, status: "PRIJAVLJEN" } });
    }
    return { ok: true };
  });
}

/** Povlačenje prijave bez posledice — najkasnije 24 sata pre početka (čl. 30 st. 1). */
export async function povuciPrijavu(userId: string, terminId: string) {
  const sada = new Date();
  return prisma.$transaction(async (tx) => {
    const p = await tx.timPrijavaTermina.findUnique({
      where: { terminId_userId: { terminId, userId } },
      select: { id: true, status: true, termin: { select: { pocetak: true } } },
    });
    if (!p || p.status !== "PRIJAVLJEN") throw new TimGreska("Nisi prijavljen na ovaj termin.", 404);
    if (!smePovuciPrijavu(p.termin.pocetak, sada)) throw new TimGreska(PORUKA_ROK_POVLACENJA, 409);
    await tx.timPrijavaTermina.update({ where: { id: p.id }, data: { status: "POVUCEN", povucenAt: sada } });
    return { ok: true };
  });
}

const OBAVESTENJE_POSLEDICE: Record<Posledica, { naslov: string; tekst: string }> = {
  PODSETNIK: {
    naslov: "Podsetnik: termin u Timu Kola",
    tekst: "Zabeleženo je da nisi došao na termin na koji si se prijavio. Prijavu možeš da povučeš bez posledice najkasnije 24 sata pre početka.",
  },
  NADOKNADA: {
    naslov: "Drugi nedolazak u 90 dana",
    tekst: "Drugi put u 90 dana nisi došao na termin na koji si se prijavio. Dogovori sa koordinatorom odseka kada nadoknađuješ termin.",
  },
  ZABRANA: {
    naslov: "Treći nedolazak u 90 dana",
    tekst: "Treći put u 90 dana nisi došao na termin. Narednih 30 dana ne možeš da se prijavljuješ na termine ovog odseka. Posledica ne dira tvoj POEN.",
  },
  TRAJNO: {
    naslov: "Ponovljen nedolazak",
    tekst: "Posle zabrane od 30 dana ponovo nisi došao na termin. Na termine ovog odseka više ne možeš da se prijavljuješ. Posledica ne dira tvoj POEN.",
  },
};

/**
 * Koordinator ili admin beleži dolazak posle početka termina. Nedolazak povlači
 * posledicu po čl. 30 st. 2 (samo u KOLO sistemu, bez novca i bez POEN-a), o kojoj
 * volonter dobija obaveštenje. Posle zabrane, odnosno trajne posledice, njegove
 * buduće prijave na termine tog odseka se povlače.
 */
export async function zabeleziDolazak(beleziId: string, admin: boolean, terminId: string, volonterId: unknown, dosao: unknown) {
  if (typeof volonterId !== "string" || typeof dosao !== "boolean") throw new TimGreska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  const t = await prisma.timTermin.findUnique({ where: { id: terminId }, select: { odsekKod: true } });
  if (!t) throw new TimGreska("Termin ne postoji.", 404);
  await koordinatorIliAdmin(beleziId, admin, t.odsekKod);
  if (!admin && volonterId === beleziId) throw new TimGreska("Sopstveni dolazak beleži drugi koordinator ili administratorski tim.", 403);
  const sada = new Date();

  const posledica = await prisma.$transaction(async (tx) => {
    const termin = await tx.timTermin.findUnique({ where: { id: terminId } });
    if (!termin) throw new TimGreska("Termin ne postoji.", 404);
    if (termin.otkazanAt) throw new TimGreska("Termin je otkazan.", 409);
    if (!smeBeleziDolazak(termin.pocetak, sada)) throw new TimGreska("Dolazak se beleži kad termin počne.", 409);
    const p = await tx.timPrijavaTermina.findUnique({ where: { terminId_userId: { terminId, userId: volonterId } } });
    if (!p || p.status !== "PRIJAVLJEN") throw new TimGreska("Za ovu prijavu dolazak je već zabeležen ili prijava ne postoji.", 409);
    let pos: Posledica | null = null;
    if (!dosao) {
      pos = posledicaNedolaska(await nedolasciU(tx, volonterId, termin.odsekKod), sada);
    }
    await tx.timPrijavaTermina.update({
      where: { id: p.id },
      data: { status: dosao ? "DOSAO" : "NIJE_DOSAO", beleziId, belezenoAt: sada },
    });
    if (pos === "ZABRANA" || pos === "TRAJNO") {
      await tx.timPrijavaTermina.updateMany({
        where: { userId: volonterId, status: "PRIJAVLJEN", termin: { odsekKod: termin.odsekKod, pocetak: { gt: sada } } },
        data: { status: "POVUCEN", povucenAt: sada },
      });
    }
    return pos;
  });

  if (posledica) {
    const o = OBAVESTENJE_POSLEDICE[posledica];
    await obavesti(volonterId, {
      tip: "tim_kola_nedolazak",
      kljuc: `notifikacije.tim_kola_nedolazak_${posledica.toLowerCase()}`,
      naslov: o.naslov,
      tekst: o.tekst,
      link: "/tim-kola",
    }).catch((e) => console.error("[tim-kola] obaveštenje", terminId, e));
  }
  return { ok: true, posledica };
}

// ─── Admin (operativa upisuje odluke UO) ────────────────────────────────────

/** Odseci sa stanjem i volonteri sa pseudonimom — samo za admina. Bez ličnih podataka iz ugovora (nema ih u bazi). */
export async function timZaAdmina() {
  const [odseci, volonteri] = await Promise.all([
    prisma.timOdsek.findMany(),
    prisma.timVolonter.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        odsekKod: true,
        status: true,
        ugovorZakljucenAt: true,
        poverljivostAt: true,
        koordinator: true,
        createdAt: true,
        prestaoAt: true,
        user: { select: { pseudonim: true } },
      },
    }),
  ]);
  const poKodu = new Map(odseci.map((o) => [o.kod, o]));
  return {
    sektori: SEKTORI.map((s) => ({
      kod: s.kod,
      odseci: s.odseci.map((o) => {
        const r = poKodu.get(o.kod);
        return {
          kod: o.kod,
          ko: o.ko,
          otvoren: jeOtvoren(r),
          otvorenAt: r?.otvorenAt?.toISOString() ?? null,
          zatvorenAt: r?.zatvorenAt?.toISOString() ?? null,
          napomena: r?.napomena ?? null,
        };
      }),
    })),
    volonteri: volonteri.map((v) => ({
      id: v.id,
      pseudonim: v.user.pseudonim,
      odsek: v.odsekKod,
      status: v.status,
      ugovorZakljucenAt: v.ugovorZakljucenAt?.toISOString() ?? null,
      poverljivostAt: v.poverljivostAt?.toISOString() ?? null,
      koordinator: v.koordinator,
      datum: v.createdAt.toISOString(),
      prestaoAt: v.prestaoAt?.toISOString() ?? null,
    })),
  };
}

/** Upis odluke UO o otvaranju, odnosno zatvaranju odseka (čl. 27 st. 3). Napomena je obavezna. */
export async function promeniOdsek(kod: unknown, radnja: "OTVORI" | "ZATVORI", napomenaSirova: unknown) {
  const o = odsekIliBaci(kod);
  const napomena = ocistiTekst(napomenaSirova);
  baci(proveriNapomenu(napomena));
  const sada = new Date();
  return prisma.$transaction(async (tx) => {
    const red = await tx.timOdsek.findUnique({ where: { kod: o.kod } });
    if (radnja === "OTVORI") {
      if (jeOtvoren(red)) throw new TimGreska("Odsek je već otvoren.", 409);
      await tx.timOdsek.upsert({
        where: { kod: o.kod },
        create: { kod: o.kod, otvorenAt: sada, napomena },
        update: { otvorenAt: sada, zatvorenAt: null, napomena },
      });
    } else {
      if (!jeOtvoren(red)) throw new TimGreska("Odsek nije otvoren.", 409);
      await tx.timOdsek.update({ where: { kod: o.kod }, data: { zatvorenAt: sada, napomena } });
    }
    return { ok: true };
  });
}

/** „Ugovor zaključen" — volonter postaje aktivan (čl. 29 st. 1). Ugovor je na papiru. */
export async function zakljuciUgovor(volonterId: string) {
  const r = await prisma.$transaction(async (tx) => {
    const v = await tx.timVolonter.findUnique({ where: { id: volonterId } });
    if (!v || v.status !== "PRIJAVLJEN") throw new TimGreska("Volonter nije na čekanju ugovora.", 409);
    await tx.timVolonter.update({ where: { id: volonterId }, data: { status: "AKTIVAN", ugovorZakljucenAt: new Date() } });
    return v.userId;
  });
  await obavesti(r, {
    tip: "tim_kola_ugovor",
    kljuc: "notifikacije.tim_kola_ugovor",
    naslov: "Ugovor o volontiranju je upisan",
    tekst: "Sada možeš da se prijavljuješ na termine svog odseka u Timu Kola.",
    link: "/tim-kola",
  }).catch((e) => console.error("[tim-kola] obaveštenje", volonterId, e));
  return { ok: true };
}

/** Admin upisuje prestanak (npr. kad je volonter prestao pisanim obaveštenjem, Prilog 2 čl. 2 st. 3). */
export async function prestanakOdAdmina(volonterId: string) {
  const sada = new Date();
  return prisma.$transaction(async (tx) => {
    const v = await tx.timVolonter.findUnique({ where: { id: volonterId } });
    if (!v || v.status === "PRESTAO") throw new TimGreska("Volonter je već prestao.", 409);
    await zavrsiVolontera(tx, v, sada);
    return { ok: true };
  });
}

/** Koordinatora određuju volonteri dogovorom, a upisuje ga admin. */
export async function postaviKoordinatora(volonterId: string, da: unknown) {
  if (typeof da !== "boolean") throw new TimGreska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  return prisma.$transaction(async (tx) => {
    const v = await tx.timVolonter.findUnique({ where: { id: volonterId } });
    if (!v || v.status !== "AKTIVAN") throw new TimGreska("Koordinator može biti samo aktivan volonter.", 409);
    await tx.timVolonter.update({ where: { id: volonterId }, data: { koordinator: da } });
    return { ok: true };
  });
}

/** Izvoz podataka (Politika čl. 30 st. 6): sopstveni volonterski zapisi i prijave, bez tuđih podataka. */
export async function izvozTimKola(userId: string) {
  const [volonter, prijave] = await Promise.all([
    prisma.timVolonter.findMany({
      where: { userId },
      select: { odsekKod: true, status: true, ugovorZakljucenAt: true, poverljivostAt: true, koordinator: true, createdAt: true, prestaoAt: true },
    }),
    prisma.timPrijavaTermina.findMany({
      where: { userId },
      select: { status: true, createdAt: true, povucenAt: true, belezenoAt: true, termin: { select: { odsekKod: true, pocetak: true, kraj: true } } },
    }),
  ]);
  return { volonter, prijave };
}

// ─── Prijava za Tim Kola (139; operativni čl. 28 st. 6; set 5.3.7) ──────────────

export const MAX_ODGOVOR_TIM = 600;

export type UlazPrijaveTim = {
  imePrezime: string; telefon: string; mesto: string; cimeSeBavi: string; doprinos: string; zasto: string;
};

/** Provera prijave; vraća očišćen ulaz ili baca `TimGreska`. */
export function proveriPrijavuTim(b: Record<string, unknown>): UlazPrijaveTim {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const u = {
    imePrezime: str(b.imePrezime), telefon: str(b.telefon), mesto: str(b.mesto),
    cimeSeBavi: str(b.cimeSeBavi), doprinos: str(b.doprinos), zasto: str(b.zasto),
  };
  if (!procitajImePrezime(u.imePrezime).ok) throw new TimGreska("Upiši ime i prezime.", 400);
  if (!ispravanTelefon(u.telefon)) throw new TimGreska("Upiši ispravan broj telefona.", 400);
  // Mesto sa spiska (odluka vlasnika 22.12.2026): samo otkucan tekst se ne prima.
  const mesto = razresiMesto(u.mesto);
  if (!mesto) throw new TimGreska("Izaberi mesto sa spiska.", 400);
  u.mesto = mesto;
  if (!u.cimeSeBavi || !u.doprinos || !u.zasto) throw new TimGreska("Odgovori na sva tri pitanja.", 400);
  for (const v of [u.cimeSeBavi, u.doprinos, u.zasto]) {
    if (v.length > MAX_ODGOVOR_TIM) throw new TimGreska(`Odgovor može imati najviše ${MAX_ODGOVOR_TIM} znakova.`, 400);
  }
  return u;
}

/** Čovek šalje (ili menja) prijavu za Tim. Samo onaj ko je u Kolu (čl. 28 st. 1). */
export async function posaljiPrijavuTim(userId: string, ulaz: UlazPrijaveTim) {
  return prisma.timPrijava.upsert({ where: { userId }, create: { userId, ...ulaz }, update: { ...ulaz } });
}

/** Povlačenje prijave (čovek) ili neprihvatanje (admin): red se briše. */
export async function obrisiPrijavuTim(userId: string) {
  await prisma.timPrijava.deleteMany({ where: { userId } });
}
