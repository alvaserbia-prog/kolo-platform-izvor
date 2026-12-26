import { oznakaSlike } from "@/lib/slika-oglasa-pravila";
import { NextRequest, NextResponse } from "next/server";
import { straneVidiKandidat, USLOV_RAZMENE } from "@/lib/razmena-brojac-pravila";
import { grubaStarost } from "@/lib/profil-aktivnost-pravila";
import { greska } from "@/lib/greska-api";
import { getLocale } from "next-intl/server";
import { opisTransakcije } from "@/lib/prevod-servera";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeAdmin, smeProsireno } from "@/lib/dozvole";
import { razresiKorisnikaIzAdrese } from "@/lib/pseudonim";
import { stanjePreporuka } from "@/lib/protokol/preporuka";
import { ucitajStatus } from "@/lib/protokol/status";
import { uslovVauceraKorisnika } from "@/lib/protokol/ponuda-vaucera";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);

  const { id: adresa } = await params;

  // U adresi stoji pseudonim (`/profil/Marko`), ali i dalje rade interni id (stari
  // linkovi, linkovi zapisani u notifikacijama) i napušteni pseudonim (link podeljen
  // pre preimenovanja). Sve troje se ovde svodi na interni id.
  const id = await razresiKorisnikaIzAdrese(adresa);
  if (!id) {
    return await greska("Profil nije pronađen.", 404);
  }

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
  const jeVlasnik = id === session.user.id;

  const korisnik = await prisma.user.findUnique({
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
      wallet: { select: { id: true, balance: true } },
    },
  });

  if (!korisnik || korisnik.status === "EXCLUDED") {
    return await greska("Profil nije pronađen.", 404);
  }

  const podaci = korisnik.podaci;
  const krug = korisnik.krugClanstva[0]?.krug ?? null;

  // 🔴 Nivoa donacija više nema (odluka vlasnika 18.12.2026, „donacije 1:1“): profil ne
  // nosi oznaku nivoa ni ranga donacija. Ne vraćati — oznaka bi i otkrivala da je čovek donirao.

  // Transakcije — uvek prikazujemo, poslednjih 10
  const { cursor } = Object.fromEntries(req.nextUrl.searchParams);
  const walletId = korisnik.wallet?.id ?? null;
  const transakcije = walletId ? await prisma.transaction.findMany({
    where: {
      OR: [{ fromWalletId: walletId }, { toWalletId: walletId }],
    },
    orderBy: { createdAt: "desc" },
    take: 11,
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
  }) : [];

  const imaJos = transakcije.length === 11;
  // Opis se prevodi preko ključa na jeziku posmatrača; ključ i parametri ne idu klijentu.
  const locale = await getLocale();
  const transakcijeSlice = (imaJos ? transakcije.slice(0, 10) : transakcije).map(
    ({ opisKljuc, opisParametri, ...t }) => ({
      ...t,
      // Smer se računa PRE maskiranja protivstrane — posle njega se iz zapisa ne vidi.
      izlaz: t.fromWallet?.user?.id === korisnik.id,
      description: opisTransakcije(locale, { opisKljuc, opisParametri, description: t.description }),
      // Pseudonim koji opis pominje („Potvrda člana {pseudonim}"), da bi ga ekran pretvorio u
      // vezu ka profilu (10.12.2026). Snimljen je u trenutku zapisa; napušten pseudonim i dalje
      // vodi na isti profil (`razresiKorisnikaIzAdrese`).
      pominje: pominjaniPseudonim(opisParametri),
    }),
  );
  const nextCursor = imaJos ? transakcijeSlice[9].id : null;

  // V3: neverifikovan korisnik (na sopstvenom profilu — jedini koji ovde dospeva bez
  // punog pristupa) sme da vidi iznose/vremena, ali NE pseudonime druge strane ni
  // stanje računa (Pravilnik čl. 28, 56). Maskiramo protivstranu i izostavljamo bilans.
  const punPristup = smeProsireno(session.user);
  // Sužen pregled: nov član gleda TUĐI profil (set 4.8.1). Na sopstvenom
  // profilu se ništa ne sužava — tamo važi zatečeno maskiranje protivstrane.
  const suzen = !punPristup && !jeVlasnik;
  const transakcijeIzlaz = punPristup
    ? transakcijeSlice
    : transakcijeSlice.map((t) =>
        // Set 5.3.2 (O4): uz zapis razmene kandidat vidi pseudonime strana.
        straneVidiKandidat(t.type, !!t.fromWallet?.user, !!t.toWallet?.user)
          ? t
          : { ...t, fromWallet: { user: null }, toWallet: { user: null }, pominje: null },
      );

  // Oznake verifikatora — vidljive ISKLJUČIVO UO Fondacije (admin), nikad drugim
  // korisnicima (dopuna 3.9.1, Pravilnik o dokazu stvarnosti čl. 31). Admin vidi:
  //  - kako su VERIFIKATORI ovog korisnika označili njega (dolazne oznake), i
  //  - kako je OVAJ korisnik označio one koje je verifikovao (odlazne oznake).
  let adminOznake:
    | {
        dolazne: { pseudonim: string; oznaka: string }[];
        odlazne: { pseudonim: string; oznaka: string }[];
      }
    | null = null;
  if (jeAdmin({ admin: session.user.admin })) {
    const [dolazneRaw, odlazneRaw] = await Promise.all([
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
    adminOznake = {
      dolazne: dolazneRaw.map((v) => ({
        pseudonim: v.verifikator.pseudonim,
        oznaka: v.oznakaVerifikatora as string,
      })),
      odlazne: odlazneRaw.map((v) => ({
        pseudonim: v.verifikovani.pseudonim,
        oznaka: v.oznakaVerifikatora as string,
      })),
    };
  }

  // Oglasi — uvek vidljivi. Na profilu stoji najviše šest sličica i ukupan broj; svi
  // oglasi se otvaraju na Pijaci sa filterom po oglašivaču (`/pijaca?oglasivac=`).
  const [oglasiRedovi, oglasiUkupno] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where: { sellerId: id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, title: true, cenaTip: true, price: true, cenaDo: true, category: true, createdAt: true, images: true },
    }),
    prisma.marketplaceListing.count({ where: { sellerId: id, status: "ACTIVE" } }),
  ]);
  // Adrese slika ne izlaze — sličica ide kroz `/api/pijaca/slika/[id]/0`, kao na Pijaci.
  const oglasi = oglasiRedovi.map(({ images, ...o }) => ({ ...o, slike: images.length, oznakaSlike: oznakaSlike(images[0]) }));

  // Vaučeri u ponudi firme, odnosno gazdinstva koje ovaj korisnik vodi (zahtev vlasnika
  // 26.12.2026). 🔴 Sužen pregled ih ne dobija: šta kandidat Kola vidi na tuđem profilu
  // nabrojano je u Uslovima čl. 16 st. 3. Dinarska vrednost se nikad ne vraća.
  const vauceri = suzen
    ? []
    : (
        await prisma.ugovorDobra.findMany({
          where: uslovVauceraKorisnika(id),
          orderBy: { potpisanoAt: "desc" },
          select: {
            id: true, upisId: true, opis: true, vrsta: true, naziv: true, poenaPoVauceru: true,
            upis: { select: { naziv: true } },
            _count: { select: { vauceri: { where: { status: "SLOBODAN" } } } },
          },
        })
      ).map((u) => ({
        id: u.id,
        upisId: u.upisId,
        opis: u.opis,
        vrsta: u.vrsta,
        davalac: u.upis?.naziv ?? u.naziv,
        poen: u.poenaPoVauceru ?? 0,
        preostalo: u._count.vauceri,
      }));

  // Preporuka člana (dokaz stvarnosti čl. 20): broj, da li ju je posmatrač dao i — od
  // seta 5.3.5 — spisak sa autorom i tekstom. 🔴 Spisak dobija samo onaj ko vidi pun
  // profil i vlasnik profila; sužen pregled (kandidat Kola) vidi samo broj (Uslovi čl. 16 st. 3).
  // Preporuku daje samo član Kola, odnosno osnivač (dokaz stvarnosti čl. 20 st. 1, set 4.8.2).
  const preporuke = await stanjePreporuka(session.user.id, id, session.user.potvrdjen === true, !suzen);

  // Aktivnost (odluke vlasnika 10.12.2026; Politika čl. 9 st. 2, DPIA R32 i tačka 5.26):
  // broj razmena (`USLOV_RAZMENE`, kao svuda gde se razmene javno broje), poslednja razmena
  // i poslednja poseta Platformi. 🔴 Samo grubo vreme (`grubaStarost`) — tačan trenutak i
  // otvorene stranice ne izlaze sa servera. Samo uz pun profil.
  let aktivnost: {
    razmena: number;
    poslednjaRazmena: ReturnType<typeof grubaStarost> | null;
    vidjen: ReturnType<typeof grubaStarost> | null;
  } | null = null;
  if (!suzen) {
    const uslovRazmene = walletId
      ? { ...USLOV_RAZMENE, OR: [{ fromWalletId: walletId }, { toWalletId: walletId }] }
      : null;
    const [razmena, poslednja, poseta] = await Promise.all([
      uslovRazmene ? prisma.transaction.count({ where: uslovRazmene }) : Promise.resolve(0),
      uslovRazmene
        ? prisma.transaction.findFirst({ where: uslovRazmene, orderBy: { createdAt: "desc" }, select: { createdAt: true } })
        : Promise.resolve(null),
      prisma.aktivnostLog.findFirst({ where: { userId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    ]);
    aktivnost = {
      razmena,
      poslednjaRazmena: poslednja ? grubaStarost(poslednja.createdAt) : null,
      vidjen: poseta ? grubaStarost(poseta.createdAt) : null,
    };
  }

  // Status učesnika (set 4.8.2) za `OznakaStatusa` — izvodi se iz jezgra statusa.
  const statusUcesnika = await ucitajStatus(id);

  return NextResponse.json({
    id: korisnik.id,
    pseudonim: korisnik.pseudonim,
    preporuke,
    // Lanac potvrda se crta samo na sopstvenom profilu (Politika čl. 15 st. 7).
    jaSam: jeVlasnik,
    verified: korisnik.verified,
    statusUcesnika,
    verifiedAt: suzen ? null : korisnik.verifiedAt,
    status: korisnik.status,
    avatar: korisnik.avatar,
    createdAt: korisnik.createdAt,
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
  });
}

/** Pseudonim iz parametara opisa zapisa, ako ga opis pominje; inače `null`. */
function pominjaniPseudonim(parametri: unknown): string | null {
  if (!parametri || typeof parametri !== "object") return null;
  const p = (parametri as Record<string, unknown>).pseudonim;
  return typeof p === "string" && p.trim() && p !== "?" ? p : null;
}
