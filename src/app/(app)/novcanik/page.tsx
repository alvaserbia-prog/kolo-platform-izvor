import { zabelezenoPartnerstvo } from "@/lib/protokol/partnerstvo";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sesija } from "@/lib/sesija";
import NovcanikKartice from "./NovcanikKartice";
import IstorijaTransakcija, { IstorijaSkeleton, procitajIstoriju } from "./IstorijaTransakcija";
import { dohvatiZabelezen } from "@/lib/protokol/doprinos-sadrzaju";
import { dohvatiZabelezenePotvrde } from "@/lib/protokol/potvrda-poen";
import { smeDaSalje as smePrepisPravilo } from "@/lib/doprinos-pravila";
import { rezervisanoZaNabavku } from "@/lib/protokol/nabavka";
import { dohvatiZabelezenuDomacuHranu } from "@/lib/protokol/domaca-hrana";
import Stranica from "@/components/ui/Stranica";
import { ucitajStatus } from "@/lib/protokol/status";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("novcanik") };
}

/**
 * Korisnik koji još nije objavio nijednu ponudu i nema doprinos za prvi oglas
 * (Pravilnik čl. 38) dobija karticu „Objavi šta nudiš ili umeš" — kad mu je i
 * raspoloživo nula, odlučuje kartica. Bez zapisa o doprinosu rečenica o prvom
 * oglasu je tačna.
 */
async function kandidatBezPonude(userId: string) {
  if ((await ucitajStatus(userId)) !== "KORISNIK") return { jeKandidat: false, korisnikBezPonude: false };
  const [ponuda, doprinosa] = await Promise.all([
    prisma.marketplaceListing.count({ where: { sellerId: userId, tip: "PONUDA" } }),
    prisma.doprinosSadrzaju.count({ where: { userId } }),
  ]);
  return { jeKandidat: true, korisnikBezPonude: ponuda === 0 && doprinosa === 0 };
}

export default async function NovcanikPage({
  searchParams,
}: {
  searchParams: Promise<{ plati?: string; primalac?: string; iznos?: string; description?: string }>;
}) {
  // `sesija()` je keširan po request-u (deli rezultat sa (app) layout-om — bez
  // dodatnog dekodiranja JWT-a / DB poziva).
  const session = await sesija();
  if (!session) redirect("/login");
  const { plati, primalac, iznos, description } = await searchParams;

  // Istorija se čita odmah, uporedo sa karticom; komponenta ispod sačeka isto čitanje
  // (`cache`). Grešku prijavljuje ona, ne ovaj poziv.
  void procitajIstoriju(session.user.id).catch(() => {});

  // Laki upiti potrebni za gornju karticu (stanje POEN). ZRNO kartica je
  // privremeno uklonjena iz Novčanika (ostaje dostupna preko sidebara /zrno).
  const [wallet, dbUser, zabelezenOglas, rezervisano,
    zabelezenePotvrde, zabelezenGazdinstva,
    zabelezenPokr, zabelezenDobra, zabelezenPartnerstvo, zabelezenDonacija,
    { jeKandidat, korisnikBezPonude },
  ] = await Promise.all([
    prisma.wallet.findUnique({
      where: { userId: session.user.id },
      select: { id: true, balance: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { memberHash: true, tipKorisnika: true },
    }),
    // Zabeležen doprinos vidi SAMO vlasnik naloga (Pravilnik čl. 56) i nikad se
    // ne sabira sa stanjem — do evidentiranja to nije zapis POEN-a (čl. 38 st. 2).
    dohvatiZabelezen(session.user.id),
    // Rezervisano za kolektivnu nabavku (nabavke čl. 21 st. 3). Zaseban red, nikad sabran
    // sa stanjem: do preuzimanja POEN nije poništen (nabavke čl. 25 st. 2).
    rezervisanoZaNabavku(session.user.id),
    // POEN po potvrdama koji čeka prvi doprinos (dokaz stvarnosti čl. 19). Dva
    // broja, jer čekaju različite stvari: tvoj prvi doprinos i tuđi.
    dohvatiZabelezenePotvrde(session.user.id),
    // Doprinos gazdinstva (gazdinstva čl. 16) čeka sopstveni potez člana — objavljen
    // oglas i potvrdu — pa ide u red „čeka tebe", ne „čeka Fondaciju".
    dohvatiZabelezenuDomacuHranu(session.user.id),
    // 🔴 Za vaučere nema reda „rezervisano": POEN se poništava pri dodeli (nabavke
    // čl. 33), pa je već van stanja.
    // Set 5.0.9: zabeleženo pokroviteljstvo (čeka naredni obračunski period) — zaseban red,
    // nikad uz stanje.
    // Set 5.1.2: i doprinos po zaključenom ugovoru o pokroviteljstvu dobrima (donacije čl. 33).
    // Set 5.1.2: i doprinos po potvrđenom izvršenju partnerstva (donacije čl. 40 st. 1).
    // Set 5.3.2 (O8): i lična donacija do noćnog obračuna.
    prisma.pokroviteljBonusEmisija.aggregate({
      where: { vlasnikId: session.user.id, cekaPeriod: true, transactionId: null },
      _sum: { bonusPoen: true },
    }),
    prisma.ugovorDobra.aggregate({
      where: { podnosilacId: session.user.id, status: "POTPISAN", cekaPeriod: true, emisijaTxId: null },
      _sum: { poenEvidentirano: true },
    }),
    zabelezenoPartnerstvo(session.user.id),
    prisma.donationRecord.aggregate({
      where: { userId: session.user.id, cekaPeriod: true, poenTxId: null, javno: true },
      _sum: { poenEmitted: true },
    }),
    // Status se čita iz jezgra, ne iz keš kolone; prvi oglas se proverava samo kandidatu.
    kandidatBezPonude(session.user.id),
  ]);
  const zabelezenDoprinos = zabelezenOglas;

  // 🔴 Pravilo se NE prepisuje u ekran — čita se iz `smeDaSalje` (`doprinos-pravila`),
  // isto mesto kroz koje odlučuje `/api/transfer`. Do seta 4.6.6 je ovde stajao
  // prepisan uslov `tipKorisnika !== "NEVERIFIKOVAN"`, pa je ekran ostao stroži od
  // rute.
  const smePrepis = smePrepisPravilo(dbUser?.tipKorisnika ?? "NEVERIFIKOVAN");

  return (
    <Stranica sirina="siroka">
      {/* Bez vidljivog naslova „POEN" (odluka vlasnika 02.11.2026): zeleno zaglavlje
          sa stanjem JESTE zaglavlje stranice i nosi jedini h1 (uz ime ekrana za čitač
          ekrana) — vidi `NovcanikKartice`. */}
      <NovcanikKartice
        balance={wallet?.balance ?? 0}
        pseudonim={session.user.pseudonim}
        memberHash={dbUser?.memberHash ?? ""}
        platiPseudonim={plati ?? primalac}
        prefillIznos={iznos}
        prefillOpis={description}
        zabelezenDoprinos={zabelezenDoprinos}
        zabelezenGazdinstvo={zabelezenGazdinstva?.iznos ?? 0}
        zabelezenePotvrdeMoje={zabelezenePotvrde.kaoPotvrdjeni}
        zabelezenePotvrdeTudje={zabelezenePotvrde.kaoPotvrdjivac}
        // Spisak ljudi čiji se prvi doprinos čeka — bez njega iznos ne kaže šta
        // vlasnik naloga može da uradi (POEN otključava TUĐI potez, pa je jedina
        // radnja podsetiti baš tog čoveka).
        cekamPotvrdjene={zabelezenePotvrde.cekamPotvrdjene}
        rezervisanoNabavka={rezervisano}
        zabelezenPokroviteljstvo={(zabelezenPokr._sum.bonusPoen ?? 0) + (zabelezenDobra._sum.poenEvidentirano ?? 0) + zabelezenPartnerstvo + (zabelezenDonacija._sum.poenEmitted ?? 0)}
        // Kandidat Kola prepisuje i prima prepis (Uslovi čl. 14 st. 3);
        // da li dugme stoji, odlučuje samo `smeDaSalje`.
        smeDaSalje={smePrepis}
        jeKandidat={jeKandidat}
        korisnikBezPonude={korisnikBezPonude}
      />

      {/* Istorija transakcija je najteži upit (100 redova + ugnežđeni JOIN-ovi):
          striminguje se odvojeno da kartice ne čekaju na nju. */}
      <Suspense fallback={<IstorijaSkeleton />}>
        <IstorijaTransakcija
          userId={session.user.id}
          walletId={wallet?.id ?? ""}
          pseudonim={session.user.pseudonim}
        />
      </Suspense>
    </Stranica>
  );
}
