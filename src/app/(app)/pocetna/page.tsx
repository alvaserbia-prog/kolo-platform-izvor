import type { Metadata } from "next";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { ucitajStatus } from "@/lib/protokol/status";
import CekaNaTebe from "@/components/CekaNaTebe";
import { smeVidetiRed } from "@/lib/spisak-za-poziv-pravila";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import PocetnaKlijent from "./PocetnaKlijent";
import { jeAdmin } from "@/lib/dozvole";
import { usloviSobeOdraslih } from "@/lib/protokol/pricaonica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import TvojaTriKoraka from "@/components/pocetna/TvojaTriKoraka";
import { brojStiglih, stanjePozvanog } from "@/lib/protokol/pozivnica";
import KarticaPozovi from "@/components/pozivnica/KarticaPozovi";
import { IZNOS as IZNOS_PRVOG_OGLASA } from "@/lib/doprinos-pravila";
import { dajPoen } from "@/lib/mera";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("pocetna") };
}

export default async function PocetnaPage() {
  const session = await sesija();
  if (!session) redirect("/login");

  // Sve što strana prikazuje čita se uporedo: ono što zavisi od statusa u svom nizu
  // (`poStatusu`), a ostalo ga ne čeka (`docs/brzina-sajta-2026-12-26.md`).
  // Brojke zajednice (korisnici, oglasi, razmene, ukupno POEN-a) više nisu na
  // Početnoj — ostaju na /sistem (odluka vlasnika 02.11.2026).
  const poStatusu = async () => {
    // Status učesnika (set 4.8.2): jezgro ga izvodi, ekran ga samo crta.
    const status = await ucitajStatus(session.user.id);
    // Korisniku Početna vodi isti put kao vodič (odluke vlasnika 29.11.2026): kartica
    // „Tvoja tri koraka" — nalog, prvi oglas, upoznavanje — sa stanjem svakog koraka.
    const jeKorisnik = status === "KORISNIK";
    // Članu Kola, čuvaru i osnivaču Početna kaže šta čeka baš njega (spisak za
    // poziv; nadzor dodaje klijent iz `useMe`).
    const jePotvrdjen = status === "CLAN_KOLA" || status === "CUVAR_KOLA" || status === "OSNIVAC";
    const [ponuda, mojDoprinos, mojZahtevNaSpisku, pozivnicaPozvanog, stigliPrekoPozivnice, naSpisku] = await Promise.all([
      // Bilo koji oglas kojim nudi, u bilo kom stanju (i istekao, i uklonjen): kartica
      // govori o PRVOM oglasu, pa je onome ko je već objavio ponudu ne nudi.
      jeKorisnik ? prisma.marketplaceListing.count({ where: { sellerId: session.user.id, tip: "PONUDA" } }) : 0,
      // Kartica „Tvoja tri koraka" (29.11.2026): stanje prvog oglasa i zahteva za poziv.
      // 🔴 Korisnik mora da vidi do kog dana će ga nazvati (dokaz stvarnosti čl. 11 st. 3),
      // pa Početna čita i SOPSTVENI zahtev — ranije ga nije čitala i posle slanja je
      // i dalje pisala „Još nisi u Kolu." sa istim dugmetom.
      jeKorisnik
        ? prisma.doprinosSadrzaju.findUnique({ where: { userId: session.user.id }, select: { status: true } })
        : null,
      jeKorisnik
        ? prisma.zahtevZaRazgovor.findUnique({ where: { userId: session.user.id }, select: { createdAt: true } })
        : null,
      // Pozivnica (459, 463): kandidat vidi koga čeka, a ko je u Kolu koliko ih je stiglo.
      jeKorisnik ? stanjePozvanog(session.user.id) : null,
      jeKorisnik ? 0 : brojStiglih(session.user.id),
      // Broj, ne spisak: `spisakZaPoziv` usput čisti istekla otvaranja (upis), a
      // Početna se otvara često. Isti uslov kao spisak na Potvrdama.
      // 🔴 Broje se samo redovi koje posmatrač sme da vidi (radi potvrde samo
      // čuvar, `smeVidetiRed`), isto kao crveni broj uz Poznanstva u meniju —
      // ranije je Početna brojala ceo spisak, pa su se dva broja razilazila.
      jePotvrdjen
        ? prisma.zahtevZaRazgovor
            .findMany({
              where: {
                userId: { not: session.user.id },
                user: { status: "ACTIVE", deaktiviranAt: null },
              },
              select: { osnov: true },
            })
            .then((redovi) => redovi.filter((r) => smeVidetiRed(r.osnov, status)).length)
        : 0,
    ]);
    return {
      status, jeKorisnik, jePotvrdjen, imaPonudu: !jeKorisnik || ponuda > 0,
      mojDoprinos, mojZahtevNaSpisku, pozivnicaPozvanog, stigliPrekoPozivnice, naSpisku,
    };
  };

  const [
    { status, jeKorisnik, jePotvrdjen, imaPonudu, mojDoprinos, mojZahtevNaSpisku, pozivnicaPozvanog, stigliPrekoPozivnice, naSpisku },
    blogObjave,
    chatPoruke,
    noviOglasiRedovi,
    tPocetna,
  ] = await Promise.all([
    poStatusu(),
    // Na Početnoj jedna vest, najnovija, i veza „Sve vesti" (129).
    prisma.blogPost.findMany({
      orderBy: { publishedAt: "desc" },
      take: 1,
      include: { author: { select: { pseudonim: true } } },
    }),
    // Isti uslov kao `GET /api/chat` (`protokol/pricaonica.ts`).
    prisma.chatMessage.findMany({
      where: usloviSobeOdraslih(session.user.id),
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { id: true, pseudonim: true, verified: true, avatar: true } } },
    }),
    // „Novo na Pijaci" (128): nekoliko najnovijih ponuda, istim uslovom kao spisak na Pijaci.
    prisma.marketplaceListing.findMany({
      where: { status: "ACTIVE", tip: "PONUDA" },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: { id: true, title: true, images: true, location: true },
    }),
    getTranslations("pocetna"),
  ]);
  const prviOglas =
    mojDoprinos?.status === "EVIDENTIRAN" ? "ODOBREN" : mojDoprinos?.status === "ZABELEZEN" ? "CEKA" : null;
  const noviOglasi = noviOglasiRedovi.map((o) => ({ id: o.id, naslov: o.title, slika: o.images[0] ?? null, mesto: o.location }));

  const blog = blogObjave.map((o) => ({
    id: o.id,
    title: o.title,
    content: o.content,
    authorPseudonim: o.author.pseudonim,
    publishedAt: o.publishedAt.toISOString(),
  }));

  const chat = chatPoruke
    .map((p) => ({
      id: p.id,
      userId: p.user.id,
      pseudonim: p.user.pseudonim,
      verified: p.user.verified,
      avatar: p.user.avatar,
      content: p.content,
      createdAt: p.createdAt.toISOString(),
      izmenjeno: p.izmenjenoAt !== null,
    }))
    .reverse();

  return (
    <PocetnaKlijent
      pseudonim={session.user.pseudonim}
      currentUserId={session.user.id}
      blog={blog}
      chatInicijalno={chat}
      jeAdminViewer={jeAdmin(session.user)}
      noviOglasi={noviOglasi}
      // Kartica „Tvoj POEN" (173): svima osim kandidatu, koji ima „Tvoja dva koraka".
      prikaziPoen={!jeKorisnik}
      // Po statusu (set 4.8.2; odluke vlasnika 02.11. i 29.11.2026): korisniku
      // kartica „Tvoja tri koraka" (nalog, prvi oglas, upoznavanje); gostu Kola kartica sa
      // obaveznim rečenicama (Pravilnik čl. 2, 28; dokaz stvarnosti čl. 6; Uslovi
      // čl. 2). Član Kola, čuvar i osnivač dobijaju samo „Čeka na tebe".
      karticaStatusa={
        jeKorisnik ? (
          <div className="space-y-4">
            <TvojaTriKoraka
              imaPonudu={imaPonudu}
              prviOglas={prviOglas}
              zahtevOd={mojZahtevNaSpisku ? mojZahtevNaSpisku.createdAt.toISOString() : null}
              iznosOglasa={(await dajPoen()).poen(IZNOS_PRVOG_OGLASA)}
              pozivnicaCeka={pozivnicaPozvanog?.stanje === "CEKA_POZIVAOCA" ? pozivnicaPozvanog.pseudonim : null}
            />
          </div>
        ) : status === "CLAN_BEZ_POTVRDE" ? (
          // Gost Kola (176): kartica „Postani član Kola" sa jednom rečenicom i Pijacom.
          <div className="grid grid-cols-1 gap-4 items-start lg:grid-cols-[repeat(auto-fit,minmax(20rem,1fr))]">
            <Kartica padding="lg">
              <NaslovSekcije>{tPocetna("postani_clan_naslov")}</NaslovSekcije>
              <p className="mt-2 text-sm text-kolo-text">{tPocetna("postani_clan_tekst")}</p>
              <Link href="/pijaca" className={klaseDugmeta() + " mt-4"}>
                {tPocetna("dugme_otvori_pijacu")}
              </Link>
            </Kartica>
            <CekaNaTebe pozivnica={stigliPrekoPozivnice} />
            <KarticaPozovi />
          </div>
        ) : jePotvrdjen ? (
          // Prvo ono što čeka (bez ičega se ne crta), pa pozivnica.
          <div className="space-y-4">
            <CekaNaTebe spisak={naSpisku} pozivnica={stigliPrekoPozivnice} />
            <KarticaPozovi />
          </div>
        ) : null
      }
    />
  );
}
