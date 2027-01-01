/**
 * Pregled profila — jedno mesto koje čita tuđi (i sopstveni) javni profil. Zovu ga strana
 * `/profil/[id]`, da podaci stignu sa stranom, i ruta `GET /api/profil/[id]`, kojom ih
 * pregledač osvežava i dopisuje knjigu zapisa (odluka vlasnika 31.12.2026,
 * `docs/brzina-sajta-2026-12-26.md`).
 *
 * 🔴 Ko šta vidi odlučuje se OVDE, na serveru. Strana i ruta ne čitaju bazu same i ništa ne
 * dodaju: što ovde nije izostavljeno, stiže u pregledač.
 *
 * Vraća samo ono što staje u JSON (datumi su tekst), da strana i ruta daju isti oblik.
 */
import type { Session } from "next-auth";
import { oznakaSlike } from "@/lib/slika-oglasa-pravila";
import { straneVidiKandidat, USLOV_RAZMENE } from "@/lib/razmena-brojac-pravila";
import { grubaStarost } from "@/lib/profil-aktivnost-pravila";
import { opisTransakcije } from "@/lib/prevod-servera";
import { prisma } from "@/lib/prisma";
import { jeAdmin, smeProsireno } from "@/lib/dozvole";
import { razresiKorisnikaIzAdrese } from "@/lib/pseudonim";
import { stanjePreporuka } from "@/lib/protokol/preporuka";
import { ucitajStatus } from "@/lib/protokol/status";
import { uslovVauceraKorisnika } from "@/lib/protokol/ponuda-vaucera";
import { mojaMera } from "@/lib/mera";

const ZAPISA_PO_STRANI = 10;

/** Zapisi od najnovijeg, jedan više od strane: ako stigne, ima ih još. */
function procitajZapise(walletId: string, cursor: string | null) {
  return prisma.transaction.findMany({
    where: { OR: [{ fromWalletId: walletId }, { toWalletId: walletId }] },
    orderBy: { createdAt: "desc" },
    take: ZAPISA_PO_STRANI + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    select: {
      id: true,
      amount: true,
      type: true,
      description: true,
      opisKljuc: true,
      opisParametri: true,
      createdAt: true,
      fromWallet: { select: { user: { select: { id: true, pseudonim: true } } } },
      toWallet: { select: { user: { select: { id: true, pseudonim: true } } } },
    },
  });
}

/**
 * Aktivnost (odluke vlasnika 10.12.2026; Politika čl. 9 st. 2, DPIA R32 i tačka 5.26):
 * broj razmena (`USLOV_RAZMENE`, kao svuda gde se razmene javno broje), poslednja razmena
 * i poslednja poseta Platformi. 🔴 Samo grubo vreme (`grubaStarost`) — tačan trenutak i
 * otvorene stranice ne izlaze sa servera. Samo uz pun profil.
 */
async function procitajAktivnost(id: string, walletId: string | null) {
  const uslovRazmene = walletId
    ? { ...USLOV_RAZMENE, OR: [{ fromWalletId: walletId }, { toWalletId: walletId }] }
    : null;
  const [razmena, poslednja, poseta] = await Promise.all([
    uslovRazmene ? prisma.transaction.count({ where: uslovRazmene }) : 0,
    uslovRazmene
      ? prisma.transaction.findFirst({ where: uslovRazmene, orderBy: { createdAt: "desc" }, select: { createdAt: true } })
      : null,
    prisma.aktivnostLog.findFirst({ where: { userId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  return {
    razmena,
    poslednjaRazmena: poslednja ? grubaStarost(poslednja.createdAt) : null,
    vidjen: poseta ? grubaStarost(poseta.createdAt) : null,
  };
}

/**
 * Oznake verifikatora — vidljive ISKLJUČIVO UO Fondacije (admin), nikad drugim
 * korisnicima (dopuna 3.9.1, Pravilnik o dokazu stvarnosti čl. 31). Admin vidi:
 *  - kako su VERIFIKATORI ovog korisnika označili njega (dolazne oznake), i
 *  - kako je OVAJ korisnik označio one koje je verifikovao (odlazne oznake).
 */
async function procitajOznake(id: string) {
  const [dolazne, odlazne] = await Promise.all([
    prisma.verifikacionaVeza.findMany({
      where: { verifikovaniId: id, oznakaVerifikatora: { not: null } },
      orderBy: { vremenskiZig: "asc" },
      select: { oznakaVerifikatora: true, verifikator: { select: { pseudonim: true } } },
    }),
    prisma.verifikacionaVeza.findMany({
      where: { verifikatorId: id, oznakaVerifikatora: { not: null } },
      orderBy: { vremenskiZig: "asc" },
      select: { oznakaVerifikatora: true, verifikovani: { select: { pseudonim: true } } },
    }),
  ]);
  return {
    dolazne: dolazne.map((v) => ({ pseudonim: v.verifikator.pseudonim, oznaka: v.oznakaVerifikatora as string })),
    odlazne: odlazne.map((v) => ({ pseudonim: v.verifikovani.pseudonim, oznaka: v.oznakaVerifikatora as string })),
  };
}

/**
 * Profil iz ugla posmatrača, ili `null` kad ga nema (nepoznata adresa, isključen nalog).
 * `adresa` je pseudonim, interni id ili napušten pseudonim; `cursor` je poslednji prikazan
 * zapis, za „Prikaži više".
 */
export async function ucitajProfil(
  posmatrac: Session["user"],
  adresa: string,
  locale: string,
  cursor: string | null = null,
) {
  // U adresi stoji pseudonim (`/profil/Marko`), ali i dalje rade interni id (stari
  // linkovi, linkovi zapisani u notifikacijama) i napušteni pseudonim (link podeljen
  // pre preimenovanja). Sve troje se ovde svodi na interni id.
  const id = await razresiKorisnikaIzAdrese(adresa);
  if (!id) return null;

  // Kapija "samo verifikovani vide profile" odnosi se na TUĐE profile (Pravilnik čl. 28,
  // 56): nepotvrđen član ne vidi pseudonime/profile drugih. Sopstveni profil korisnik uvek
  // sme da vidi — inače bi klik na "Moj profil" blokirao i njega samog.
  //
  // R-01, mera M-9: članu čiji je identitet utvrđen na donatorskom putu profil se
  // OTVARA, ali OLJUŠTEN — vidi ono što mu treba da bi stupio u kontakt povodom
  // oglasa (pseudonim, oglasi, dugme za kontakt), a ne stanje POEN-a, ZRNO i rang,
  // istoriju i telefon. Odluka je NA SERVERU, ne u komponenti.
  // 🔴 Od seta 4.8.1 (odluka vlasnika 20.10.2026) sužen pregled dobija i NOV ČLAN:
  // pseudonim, slika, mesto (ako ga je vlasnik odlučio da prikaže), status, od kada
  // je član, aktivni oglasi i broj preporuka (Uslovi čl. 16 st. 3). Stanje POEN-a,
  // istorija, rang, telefon, ime i opis ostaju potvrđenima.

  // Vlasnik na sopstvenom profilu vidi SVE svoje podatke bez obzira na togglove
  // vidljivosti; togglovi i dalje važe za druge posetioce.
  const jeVlasnik = id === posmatrac.id;

  // V3: neverifikovan korisnik (na sopstvenom profilu — jedini koji ovde dospeva bez
  // punog pristupa) sme da vidi iznose/vremena, ali NE pseudonime druge strane ni
  // stanje računa (Pravilnik čl. 28, 56). Maskiramo protivstranu i izostavljamo bilans.
  const punPristup = smeProsireno(posmatrac);
  // Sužen pregled: nov član gleda TUĐI profil (set 4.8.1). Na sopstvenom
  // profilu se ništa ne sužava — tamo važi zatečeno maskiranje protivstrane.
  const suzen = !punPristup && !jeVlasnik;

  // Knjiga zapisa i aktivnost traže novčanik; ostalo ga ne čeka. Sužen pregled ih ne dobija,
  // pa se za njega i ne čitaju.
  const poNovcaniku = async () => {
    if (suzen) return { zapisi: [], aktivnost: null };
    const novcanik = await prisma.wallet.findUnique({ where: { userId: id }, select: { id: true } });
    const [zapisi, aktivnost] = await Promise.all([
      novcanik ? procitajZapise(novcanik.id, cursor) : [],
      procitajAktivnost(id, novcanik?.id ?? null),
    ]);
    return { zapisi, aktivnost };
  };

  // Sve ide uporedo: jedan za drugim, ovi upiti su bili najveći deo čekanja.
  const [korisnik, { zapisi, aktivnost }, adminOznake, oglasiRedovi, oglasiUkupno, vauceriRedovi, preporuke, statusUcesnika] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          pseudonim: true,
          verified: true,
          verifiedAt: true,
          location: true,
          telefon: true,
          avatar: true,
          createdAt: true,
          tipKorisnika: true,
          status: true,
          podaci: {
            select: {
              punoIme: true,
              opis: true,
              prikaziOpis: true,
              prikaziPunoIme: true,
              prikaziTelefon: true,
              prikaziBilans: true,
              prikaziZrno: true,
              prikaziOglase: true,
            },
          },
          krugClanstva: {
            where: { leftAt: null },
            include: { krug: { select: { id: true, name: true } } },
            take: 1,
          },
          wallet: { select: { balance: true } },
        },
      }),
      poNovcaniku(),
      jeAdmin(posmatrac) ? procitajOznake(id) : null,
      // Oglasi — uvek vidljivi. Na profilu stoji najviše šest sličica i ukupan broj; svi
      // oglasi se otvaraju na Pijaci sa filterom po oglašivaču (`/pijaca?oglasivac=`).
      prisma.marketplaceListing.findMany({
        where: { sellerId: id, status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: { id: true, title: true, cenaTip: true, price: true, cenaDo: true, category: true, createdAt: true, images: true },
      }),
      prisma.marketplaceListing.count({ where: { sellerId: id, status: "ACTIVE" } }),
      // Vaučeri u ponudi firme, odnosno gazdinstva koje ovaj korisnik vodi (zahtev vlasnika
      // 26.12.2026). 🔴 Sužen pregled ih ne dobija: šta kandidat Kola vidi na tuđem profilu
      // nabrojano je u Uslovima čl. 16 st. 3. Dinarska vrednost se nikad ne vraća.
      suzen
        ? []
        : prisma.ugovorDobra.findMany({
            where: uslovVauceraKorisnika(id),
            orderBy: { potpisanoAt: "desc" },
            select: {
              id: true, upisId: true, opis: true, vrsta: true, naziv: true, poenaPoVauceru: true,
              upis: { select: { naziv: true } },
              _count: { select: { vauceri: { where: { status: "SLOBODAN" } } } },
            },
          }),
      // Preporuka člana (dokaz stvarnosti čl. 20): broj, da li ju je posmatrač dao i — od
      // seta 5.3.5 — spisak sa autorom i tekstom. 🔴 Spisak dobija samo onaj ko vidi pun
      // profil i vlasnik profila; sužen pregled (kandidat Kola) vidi samo broj (Uslovi čl. 16 st. 3).
      // Preporuku daje samo član Kola, odnosno osnivač (dokaz stvarnosti čl. 20 st. 1, set 4.8.2).
      stanjePreporuka(posmatrac.id, id, posmatrac.potvrdjen === true, !suzen),
      // Status učesnika (set 4.8.2) za `OznakaStatusa` — izvodi se iz jezgra statusa.
      ucitajStatus(id),
    ]);

  if (!korisnik || korisnik.status === "EXCLUDED") {
    return null;
  }

  const podaci = korisnik.podaci;
  const krug = korisnik.krugClanstva[0]?.krug ?? null;

  // 🔴 Nivoa donacija više nema (odluka vlasnika 18.12.2026, „donacije 1:1“): profil ne
  // nosi oznaku nivoa ni ranga donacija. Ne vraćati — oznaka bi i otkrivala da je čovek donirao.

  const imaJos = zapisi.length > ZAPISA_PO_STRANI;
  const mera = await mojaMera();
  // Opis se prevodi preko ključa na jeziku posmatrača; ključ i parametri ne idu klijentu.
  const transakcijeSlice = zapisi.slice(0, ZAPISA_PO_STRANI).map(
    ({ opisKljuc, opisParametri, ...t }) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      // Smer se računa PRE maskiranja protivstrane — posle njega se iz zapisa ne vidi.
      izlaz: t.fromWallet?.user?.id === korisnik.id,
      description: opisTransakcije(locale, { opisKljuc, opisParametri, description: t.description }, mera),
      // Pseudonim koji opis pominje („Potvrda člana {pseudonim}"), da bi ga ekran pretvorio u
      // vezu ka profilu (10.12.2026). Snimljen je u trenutku zapisa; napušten pseudonim i dalje
      // vodi na isti profil (`razresiKorisnikaIzAdrese`).
      pominje: pominjaniPseudonim(opisParametri),
    }),
  );
  const nextCursor = imaJos ? transakcijeSlice[ZAPISA_PO_STRANI - 1].id : null;

  const transakcijeIzlaz = punPristup
    ? transakcijeSlice
    : transakcijeSlice.map((t) =>
        // Set 5.3.2 (O4): uz zapis razmene kandidat vidi pseudonime strana.
        straneVidiKandidat(t.type, !!t.fromWallet?.user, !!t.toWallet?.user)
          ? t
          : { ...t, fromWallet: { user: null }, toWallet: { user: null }, pominje: null },
      );

  // Adrese slika ne izlaze — sličica ide kroz `/api/pijaca/slika/[id]/0`, kao na Pijaci.
  const oglasi = oglasiRedovi.map(({ images, createdAt, ...o }) => ({
    ...o,
    createdAt: createdAt.toISOString(),
    slike: images.length,
    oznakaSlike: oznakaSlike(images[0]),
  }));

  const vauceri = vauceriRedovi.map((u) => ({
    id: u.id,
    upisId: u.upisId,
    opis: u.opis,
    vrsta: u.vrsta,
    davalac: u.upis?.naziv ?? u.naziv,
    poen: u.poenaPoVauceru ?? 0,
    preostalo: u._count.vauceri,
  }));

  return {
    id: korisnik.id,
    pseudonim: korisnik.pseudonim,
    preporuke: {
      ...preporuke,
      spisak: preporuke.spisak?.map((p) => ({
        ...p,
        datum: p.datum.toISOString(),
        izmenjenAt: p.izmenjenAt?.toISOString() ?? null,
      })) ?? null,
    },
    // Lanac potvrda se crta samo na sopstvenom profilu (Politika čl. 15 st. 7).
    jaSam: jeVlasnik,
    verified: korisnik.verified,
    statusUcesnika,
    verifiedAt: suzen ? null : (korisnik.verifiedAt?.toISOString() ?? null),
    status: korisnik.status,
    avatar: korisnik.avatar,
    createdAt: korisnik.createdAt.toISOString(),
    krug: suzen ? null : krug,
    // Opcioni podaci
    lokacija: korisnik.location,
    opis: (!suzen && (jeVlasnik || podaci?.prikaziOpis)) ? podaci?.opis ?? null : null,
    punoIme: (!suzen && (jeVlasnik || podaci?.prikaziPunoIme)) ? podaci?.punoIme ?? null : null,
    // Telefon ostaje zatvoren i identifikovanom članu: Politika čl. 12 st. 2 obećava da ga
    // vide samo učesnici (ranije: „isključivo verifikovani korisnici"), pa bi širenje prešlo dati pristanak.
    telefon: (!suzen && (jeVlasnik || podaci?.prikaziTelefon)) ? korisnik.telefon : null,
    // POEN balans i oglasi su uvek vidljivi (ne podležu togglu)
    // — osim za neverifikovanog na sopstvenom profilu, kome se stanje računa ne prikazuje (V3).
    bilans: punPristup ? (korisnik.wallet?.balance ?? 0) : null,
    // ZRNO se na profilu više ne prikazuje (odluka vlasnika, 18.10.2026): ZRNO
    // ekran je privremeno uklonjen, pa je broj kod svakog naloga bio nula.
    aktivnost,
    transakcije: suzen ? [] : transakcijeIzlaz,
    nextCursor: suzen ? null : nextCursor,
    suzen,
    oglasi,
    oglasiUkupno,
    vauceri,
    adminOznake,
  };
}

/** Pseudonim iz parametara opisa zapisa, ako ga opis pominje; inače `null`. */
function pominjaniPseudonim(parametri: unknown): string | null {
  if (!parametri || typeof parametri !== "object") return null;
  const p = (parametri as Record<string, unknown>).pseudonim;
  return typeof p === "string" && p.trim() && p !== "?" ? p : null;
}

/** Oblik koji strana i ruta šalju pregledaču. */
export type PregledProfila = NonNullable<Awaited<ReturnType<typeof ucitajProfil>>>;
