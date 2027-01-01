import type { Metadata } from "next";
/**
 * /verifikacija — stranica Potvrde (dokaz stvarnosti, set 4.8.2; spec §4.4).
 *
 * Status stoji u zelenom zaglavlju, kao oznaka u redu brojki, uz ukupan i današnji broj
 * verifikacija (odluka vlasnika 29.11.2026); zasebne kartice statusa nema. Tri pogleda:
 *  - KORISNIK — „Pokaži svoj kod" i „Želim da me neko nazove" u zaglavlju; kartica
 *    poziva tek kad je na spisku (dokaz čl. 8);
 *  - ČLAN BEZ POTVRDE — obavezne rečenice u polju njegovog kruga u zaglavlju (crta ih
 *    `OznakaStatusa`, varijanta `obaveze`), „Moj kod", „Želim da me neko nazove radi
 *    potvrde" (čl. 16), „Uvedi u Kolo" (čl. 4 st. 2), „Koga si uveo" i lanac;
 *  - ČLAN KOLA, ČUVAR KOLA, OSNIVAČ — spisak povezanih (`#povezani`, čl. 17),
 *    „Potvrdi", spisak „Žele da ih neko nazove" (`#zahtevi`; zahteve radi potvrde
 *    vide samo čuvari), zahtevi za potvrdu postojanja deteta (`#postojanje-deteta`),
 *    lanac sa oznakom vrste po čvoru, oznake i prijava pogrešne verifikacije.
 *
 * Raspored: LEVO „Moj kod", potvrđivanje i zabeležene potvrde; DESNO lanac potvrda
 * (korisniku se ne prikazuje). Na telefonu se kolone slažu jedna ispod druge.
 */
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { getTranslations } from "next-intl/server";
import { jePotvrdjen, jeVerifikovan, potvrdjenIzPolja } from "@/lib/status-ucesnika-pravila";
import { prikazStatusa } from "@/lib/status-prikaz";
import { jeAdmin, mozeNadzor } from "@/lib/dozvole";
import { izracunajNadzorBroj } from "@/lib/chrome-podaci";
import Link from "next/link";
import PokaziKodDugme from "@/components/verifikacija/PokaziKodDugme";
import { sledecaMogucaOd } from "@/lib/potvrde-dnevno-pravila";
import { spisakPovezanihZa, spisakRazmenaZa, vremenaPotvrdaUProzoru } from "@/lib/protokol/verifikacija-service";
import { mojZahtev, osnoviZaSpisak, spisakZaPoziv, upisaoZrno, uslovRazgovoraRadiPotvrde } from "@/lib/protokol/zahtev-razgovor";
import OznakaStatusa from "@/components/OznakaStatusa";
import { dohvatiZabelezenePotvrde } from "@/lib/protokol/potvrda-poen";
import SpisakCekanja from "@/components/SpisakCekanja";
import SpisakZaPoziv from "@/components/verifikacija/SpisakZaPoziv";
import ZelimDaMeNekoNazove, { StanjeNaSpisku, type MojZahtevNaSpisku, type UslovPrikaz } from "@/components/verifikacija/ZelimDaMeNekoNazove";
import SpisakRazmena from "@/components/verifikacija/SpisakRazmena";
import SpisakPovezanih from "@/components/verifikacija/SpisakPovezanih";
import { POEN_VERIFIKATOR } from "@/lib/protokol/dokaz-stvarnosti";
import { PotvrdaPoenStatus } from "@/generated/prisma/client";
import MiniStablo, {
  type CvorVerifikator,
  type CvorVerifikovani,
} from "@/components/verifikacija/MiniStablo";
import VerifikujNekoga from "@/components/verifikacija/VerifikujNekoga";
import MojeOznake, { type VerifikovanaOsoba } from "@/components/verifikacija/MojeOznake";
import PrijaviVerifikaciju from "@/components/verifikacija/PrijaviVerifikaciju";
import NaslovStranice from "@/components/ui/NaslovStranice";
import { klaseDugmeta } from "@/components/ui/Dugme";
import Kartica, { klaseKartice } from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import KrugoviKola, { type Dugme, type KodKruga, type Krug } from "@/components/verifikacija/KrugoviKola";
import { mojKodPozivnice, stanjePozvanog, stigliPrekoPozivnice } from "@/lib/protokol/pozivnica";
import PozivnicaQr from "@/components/pozivnica/PozivnicaQr";
import StigliPrekoPozivnice from "@/components/pozivnica/StigliPrekoPozivnice";
import PozivnicaStanjePozvanog from "@/components/pozivnica/PozivnicaStanjePozvanog";
import { dajPoen } from "@/lib/mera";
import { SaZnakom } from "@/components/Mera";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("verifikacija");
  return { title: t("page_naslov") };
}

/** Spisak koji ne uspe ne ruši stranu: kartica ga tada sama zatraži iz pregledača. */
function iliNull<T>(p: Promise<T>): Promise<T | null> {
  return p.catch((e) => {
    console.error("[verifikacija] spisak nije pročitan uz stranu", e);
    return null;
  });
}

const POLJA_POTVRDJENOSTI = {
  jeOsnivac: true,
  verified: true,
  indeksStvarnosti: true,
  potvrdjenAt: true,
} as const;

export default async function VerifikacijaPage() {
  const t = await getTranslations("verifikacija");
  const session = await sesija();
  if (!session) redirect("/login");
  const userId = session.user.id;
  const tVodic = await getTranslations("dobrodosli");

  const prikaz = await prikazStatusa(userId);
  if (!prikaz) redirect("/login");
  const { status } = prikaz;
  // 🔴 Podaci o nadzoru ne prikazuju se ni verifikatoru ni verifikovanom (Politika
  // čl. 15 st. 7) — samo administratorskom timu, isto kao u ruti lanca potvrda.
  const admin = jeAdmin(session.user);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      pseudonim: true,
      jeOsnivac: true,
      verifikacijeKojeSuMeVerifikovale: {
        orderBy: { vremenskiZig: "asc" },
        select: {
          vrsta: true,
          verifikator: { select: { id: true, pseudonim: true } },
        },
      },
      verifikacijeKojeSamObavio: {
        orderBy: { vremenskiZig: "asc" },
        select: {
          id: true,
          vrsta: true,
          oznakaVerifikatora: true,
          podlezeNadzoru: true,
          nadzornikId: true,
          // Da li je POEN po toj verifikaciji upisan (dokaz stvarnosti čl. 19).
          poenStatus: true,
          verifikovani: { select: { id: true, pseudonim: true, ...POLJA_POTVRDJENOSTI } },
        },
      },
    },
  });
  if (!user) redirect("/login");

  const korisnik = status === "KORISNIK";
  const bezPotvrde = status === "CLAN_BEZ_POTVRDE";
  const potvrdjen = jePotvrdjen(status);
  // Verifikuje svaki verifikovan učesnik: gost Kola UVODI (čl. 4 st. 2),
  // član Kola, čuvar i osnivač POTVRĐUJU. Kočnica je dnevni tempo (čl. 21), a broj
  // verifikacija u poslednja 24 časa ide formi, koja sama pokazuje upozorenje.
  const mozeDaVerifikuje = jeVerifikovan(status);
  // Sve što strana prikazuje čita se ovde, uporedo. 🔴 Spiskovi se ne prepuštaju pregledaču:
  // tada se kartice pojavljuju tek posle, kad strana već stoji (odluka vlasnika 31.12.2026).
  const jeNadzornik = mozeNadzor(session.user);
  const [vremenaPotvrda, zabelezenePotvrde, cekaDate, kodPozivnice, brojZaNadzor, zaPoziv, razmene, povezani, stigli] =
    await Promise.all([
      mozeDaVerifikuje ? vremenaPotvrdaUProzoru(userId) : [],
      // POEN po potvrdi čeka trag stvarnog učešća (dokaz stvarnosti čl. 19). Red stoji i
      // onome ko je potvrdu dobio i onome ko ju je dao — on čeka TUĐI potez.
      dohvatiZabelezenePotvrde(userId),
      prisma.verifikacionaVeza.findMany({
        where: { verifikatorId: userId, poenStatus: PotvrdaPoenStatus.ZABELEZEN },
        select: { id: true, verifikovani: { select: { id: true, pseudonim: true } } },
        orderBy: { vremenskiZig: "desc" },
      }),
      mozeDaVerifikuje ? mojKodPozivnice(userId) : null,
      // Nadzor kao blok na Poznanstvima (141): broj predmeta, isti izvor kao u meniju.
      jeNadzornik ? izracunajNadzorBroj(userId, session.user) : 0,
      potvrdjen ? iliNull(spisakZaPoziv(userId)) : null,
      potvrdjen ? iliNull(spisakRazmenaZa(userId)) : null,
      potvrdjen ? iliNull(spisakPovezanihZa(userId)) : null,
      mozeDaVerifikuje ? iliNull(stigliPrekoPozivnice(userId)) : null,
    ]);
  const sadaServera = new Date().getTime();
  const sledecaOd = sledecaMogucaOd(vremenaPotvrda);
  // „Moj kod" služi onome ko verifikaciju još može da primi: korisnik (od bilo kog
  // verifikovanog) i gost Kola (samo potvrdu člana Kola). Osnivač nikad.

  // Ko je ovog učesnika verifikovao — jedna verifikacija (dokaz stvarnosti čl. 15).

  const verifikatorCvorovi: CvorVerifikator[] = user.verifikacijeKojeSuMeVerifikovale.map((v) => ({
    id: v.verifikator.id,
    pseudonim: v.verifikator.pseudonim,
    vrsta: v.vrsta,
    potvrdjen,
  }));

  const verifikovaniCvorovi: CvorVerifikovani[] = user.verifikacijeKojeSamObavio.map((v) => ({
    id: v.verifikovani.id,
    pseudonim: v.verifikovani.pseudonim,
    statusNadzora: !admin || !v.podlezeNadzoru ? "ne-podleze" : v.nadzornikId ? "nadzirano" : "ceka-nadzor",
    vrsta: v.vrsta,
    potvrdjen: potvrdjenIzPolja(v.verifikovani),
  }));

  // 🔴 Zabeležene potvrde idu NA VRH spiska — da se vidi koga treba podsetiti.
  const mojeOznake: VerifikovanaOsoba[] = user.verifikacijeKojeSamObavio
    .map((v) => ({
      verifikacijaId: v.id,
      korisnikId: v.verifikovani.id,
      pseudonim: v.verifikovani.pseudonim,
      oznaka: v.oznakaVerifikatora,
      cekaDoprinos: v.poenStatus === PotvrdaPoenStatus.ZABELEZEN,
      vrsta: v.vrsta,
      potvrdjen: potvrdjenIzPolja(v.verifikovani),
      statusNadzora: (!admin || !v.podlezeNadzoru ? "ne-podleze" : v.nadzornikId ? "nadzirano" : "ceka-nadzor") as VerifikovanaOsoba["statusNadzora"],
    }))
    .sort((a, b) => Number(b.cekaDoprinos) - Number(a.cekaDoprinos));

  const cekaMoje = zabelezenePotvrde.kaoPotvrdjeni;
  const cekaDateLjudi = cekaDate.map((v) => ({
    id: v.verifikovani.id,
    pseudonim: v.verifikovani.pseudonim,
  }));

  // „Želim da me neko nazove" — korisnik (dokaz čl. 8; tabela dozvola br. 12) i,
  // radi potvrde, gost Kola (čl. 16; br. 12a).
  const [osnovi, mojUpis] = korisnik
    ? await Promise.all([osnoviZaSpisak(userId), mojZahtev(userId)])
    : bezPotvrde
      ? [[], await mojZahtev(userId)]
      : [[], null];
  let uslovRazgovora: UslovPrikaz | undefined;
  if (bezPotvrde) {
    const u = await uslovRazgovoraRadiPotvrde(userId);
    uslovRazgovora = u.ok ? { ok: true } : { ok: false, uslov: u.uslov, odDana: u.odDana?.toISOString() ?? null };
  }
  // Rok poziva upisniku ZRNA je kraći (dokaz stvarnosti čl. 11 st. 2); kartica ga
  // izvodi iz pravila, pa joj treba samo da li je upisnik.
  const moj: MojZahtevNaSpisku = mojUpis
    ? { ...mojUpis, upisnikZrna: mojUpis.osnov === "POTVRDA" && (await upisaoZrno(userId)) }
    : null;
  // Korisniku dugmad u zaglavlju rade na mestu, pa se kartice ispod ne ponavljaju
  // (odluka vlasnika 29.11.2026): kartica „Želim da me neko nazove" stoji tek kad je na
  // spisku (stanje, „Izmeni", „Povuci", „Dok čekaš"), a obrazac se otvara iz zaglavlja,
  // uz osnov koji je Fondacija utvrdila (donacija, pokroviteljstvo, gazdinstvo), ako ga ima.
  const osnovVan = osnovi.find((o) => o !== "ZAHTEV");
  const nazoveHref = osnovVan ? `/kontaktiraj-nas?osnov=${osnovVan}` : "/kontaktiraj-nas";
  const naSpisku =
    moj?.createdAt && (korisnik || bezPotvrde)
      ? { od: moj.createdAt, radiPotvrde: bezPotvrde, upisnikZrna: moj.upisnikZrna ?? false }
      : null;

  // Krugovi Kola u zelenom zaglavlju (odluka vlasnika 29.11.2026): položaj iz gotovog
  // statusa; osnivač je početni čuvar, pa je u sredini. Brojevi idu iz pravila.
  const tvojKrug: KodKruga =
    status === "KORISNIK" ? "korisnik" : status === "CLAN_BEZ_POTVRDE" ? "bez_potvrde" : status === "CLAN_KOLA" ? "clan" : "cuvar";
  const krugovi: Krug[] = (["korisnik", "bez_potvrde", "clan", "cuvar"] as const).map((k) => ({
    kod: k,
    naziv: t(`krug_${k}_naziv`),
    opis: t(`krug_${k}_opis`),
    tekst: t(`krug_${k}_tekst`),
  }));
  // Dugmad rade na mestu (odluka vlasnika 29.11.2026): „Pokaži svoj kod" otvara kod u
  // prozoru, a „Želim da me neko nazove" vodi pravo na obrazac — ne spuštaju niz stranicu.
  // Gostu Kola koji još ne ispunjava uslov obrazac vraća na `#nazove`, gde piše koji.
  const dugmad: Dugme[] =
    tvojKrug === "korisnik"
      ? [
          { tekst: t("zaglavlje_pokazi_kod"), pokaziKod: { zaClanaBezPotvrde: false } },
          ...(naSpisku ? [] : [{ tekst: t("krugovi_dugme_nazove"), href: nazoveHref }]),
        ]
      : tvojKrug === "bez_potvrde"
        ? [
            { tekst: t("zaglavlje_pokazi_kod"), pokaziKod: { zaClanaBezPotvrde: true } },
            ...(naSpisku ? [] : [{ tekst: t("krugovi_dugme_nazove_potvrda"), href: "/kontaktiraj-nas" }]),
          ]
        // Član Kola nema „sledeći korak" ka ZRNU: krugovi nose jedan tekst po
        // nazivu (CLAUDE.md, 01.12.2026; odluka vlasnika 05.12.2026).
        : [];

  // Pozivnica (stavke 444–468): kandidat vidi stanje svoje pozivnice, a ko je u Kolu
  // svoj link i one koji su stigli preko njega.
  const pozivnicaPozvanog = korisnik ? await stanjePozvanog(userId) : null;

  return (
    <Stranica sirina="siroka">
      {/* Zeleno zaglavlje (odluka vlasnika 02.11.2026): rečenica, brojke koliko ih
          podaci daju; od 29.11.2026 krugovi Kola sa strelicom „Ti si ovde" i poljem
          sa opisom tvog kruga i sledećim korakom (sa „Pokaži svoj kod" onome ko verifikaciju još može da primi). */}
      {/* Zeleno zaglavlje (140, 163; odluke vlasnika 20.12.2026). Kandidatu: „Uđi u Kolo" sa
          četiri rečenice iz vodiča i dva dugmeta. Ostalima: oznaka statusa pored naslova i
          jedan red sa brojevima; bez „Tvoj status", „Uveo te", „Potvrdio te". Crtež krugova i
          opisi statusa su u sklopljenom bloku „Vrste statusa" na dnu strane. */}
      <NaslovStranice
        varijanta="istaknuto"
        naslov={korisnik ? t("page_naslov_korisnik") : (
          <span className="inline-flex flex-wrap items-center gap-3">
            {t("page_naslov")} <OznakaStatusa status={status} />
          </span>
        )}
        opis={mozeDaVerifikuje
          ? t(bezPotvrde ? "zaglavlje_red_uvodjenja" : "zaglavlje_red_potvrda", {
              n: user.verifikacijeKojeSamObavio.length,
              danas: vremenaPotvrda.length,
            })
          : undefined}
      >
        {korisnik ? (
          <div className="space-y-2 text-sm leading-relaxed text-white/90">
            {/* Pozivnica (463): pitanje, čekanje ili „ne važi" stoji na vrhu; dok pozvani
                čeka pozivaoca, rečenica o čekanju zamenjuje uputstvo, a dugmad ostaju. */}
            {pozivnicaPozvanog && <PozivnicaStanjePozvanog stanje={pozivnicaPozvanog} />}
            {pozivnicaPozvanog?.stanje !== "CEKA_POZIVAOCA" &&
              (["vodic2_p1", "vodic2_p3", "vodic2_p4"] as const).map((k) => (
                <p key={k}>{tVodic(k)}</p>
              ))}
            {naSpisku && (
              <StanjeNaSpisku od={naSpisku.od} radiPotvrde={false} upisnikZrna={naSpisku.upisnikZrna} className="text-white" />
            )}
            <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:flex-wrap">
              <PokaziKodDugme tekst={t("zaglavlje_pokazi_kod")} className="w-full sm:w-auto" />
              {!naSpisku && (
                <Link href={nazoveHref} className={`${klaseDugmeta({ varijanta: "sekundarno" })} w-full sm:w-auto`}>
                  {t("krugovi_dugme_nazove")}
                </Link>
              )}
            </div>
          </div>
        ) : dugmad.length > 0 || naSpisku ? (
          <div className="space-y-2">
            {naSpisku && (
              <StanjeNaSpisku od={naSpisku.od} radiPotvrde={naSpisku.radiPotvrde} upisnikZrna={naSpisku.upisnikZrna} className="text-sm text-white" />
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {dugmad.map((d) =>
                "pokaziKod" in d ? (
                  <PokaziKodDugme key="kod" tekst={d.tekst} zaClanaBezPotvrde={d.pokaziKod.zaClanaBezPotvrde} className="w-full sm:w-auto" />
                ) : (
                  <Link key={d.href} href={d.href} className={`${klaseDugmeta({ varijanta: "sekundarno" })} w-full sm:w-auto`}>
                    {d.tekst}
                  </Link>
                ),
              )}
            </div>
          </div>
        ) : null}
      </NaslovStranice>

      {/* Nadzor (136, 141): blok odmah ispod zelenog, samo kad ima predmeta. */}
      {jeNadzornik && brojZaNadzor > 0 && (
        <Kartica className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-kolo-text">{t("nadzor_blok", { n: brojZaNadzor })}</p>
          <Link href="/nadzor" className={klaseDugmeta()}>{t("nadzor_otvori")}</Link>
        </Kartica>
      )}

      {/* Dve kolone samo kad postoji lanac (kandidat ga nema), poravnate gore, da se
          kraća kolona ne rasteže u praznu karticu (pregled izgleda 05.12.2026). */}
      <div className={`grid items-start gap-6 ${korisnik ? "" : "lg:grid-cols-2"}`}>
        <div className="flex flex-col gap-6">
          {/* Kartica za kod je uvek prva, a spisak za poziv ispod nje (odluka vlasnika
              28.12.2026, menja onu od 24.10.2026). */}
          {mozeDaVerifikuje && (
            <VerifikujNekoga
              mozeDaVerifikuje={mozeDaVerifikuje}
              potvrdaUProzoru={vremenaPotvrda.length}
              sledecaOd={sledecaOd?.toISOString() ?? null}
              rezim={bezPotvrde ? "UVODJENJE" : "POTVRDA"}
            />
          )}

          {/* Pozivnica (456): ko je stigao preko nje, odmah ispod „Poznajemo se". Poziva se iz
              menija i sa Početne; ovde je samo QR (odluka vlasnika 22.12.2026). */}
          {mozeDaVerifikuje && <StigliPrekoPozivnice uvodjenje={bezPotvrde} pocetni={stigli} />}

          {/* Status je u zelenom zaglavlju (oznaka u redu brojki), a obavezne rečenice
              gosta Kola (dokaz stvarnosti čl. 6) u polju njegovog kruga — zasebne
              kartice statusa nema (odluka vlasnika 29.11.2026). */}
          {korisnik && moj && <ZelimDaMeNekoNazove osnovi={osnovi} mojZahtev={moj} dokCekas />}

          {/* Kandidatu i gostu kod otvara dugme u zaglavlju (prozor), pa kartice nema, a
              „Želim da me neko nazove radi potvrde" stoji kao kartica samo kad je gost na
              spisku ili kad mu uslov još nije ispunjen — tada kartica kaže koji
              (odluka vlasnika 05.12.2026: bez ponavljanja radnji iz zaglavlja). */}
          {bezPotvrde && (moj || (uslovRazgovora && !uslovRazgovora.ok)) && (
            <ZelimDaMeNekoNazove osnovi={[]} mojZahtev={moj} radiPotvrde uslov={uslovRazgovora} />
          )}

          {/* Tuđi zahtevi koji čekaju: spisak za poziv (crveni krug kad rok prođe, dokaz
              čl. 8 i 11) i spisak povezanih (dokaz čl. 17). Samo član Kola, čuvar Kola i
              osnivač. Sidra `#zahtevi` i `#povezani` nose same komponente. */}
          {potvrdjen && <SpisakZaPoziv pocetni={zaPoziv} sadaServera={sadaServera} />}
          {potvrdjen && <SpisakRazmena pocetni={razmene?.map((p) => ({ id: p.userId, pseudonim: p.pseudonim })) ?? null} />}
          {potvrdjen && <SpisakPovezanih pocetni={povezani?.map((p) => ({ id: p.userId, pseudonim: p.pseudonim, smer: p.smer })) ?? null} />}

          {kodPozivnice && <PozivnicaQr kod={kodPozivnice} />}

          {/* Zabeležene potvrde stoje LEVO, ispod koda i potvrđivanja, a pored lanca
              potvrda (odluka vlasnika, 20.10.2026). */}
          {(cekaMoje > 0 || cekaDate.length > 0) && (
            <Kartica id="zabelezene">
              <NaslovSekcije>{t("ceka_naslov")}</NaslovSekcije>
              {cekaMoje > 0 && (
                <p className="mt-2 text-sm text-kolo-text">
                  <SaZnakom>{t("ceka_moja", { iznos: (await dajPoen()).poen(cekaMoje) })}</SaZnakom>
                </p>
              )}
              {cekaDate.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-kolo-text">
                    <SaZnakom>{t("ceka_dao_zbir", {
                      iznos: (await dajPoen()).poen(cekaDate.length * POEN_VERIFIKATOR),
                    })}</SaZnakom>
                  </p>
                  <SpisakCekanja ljudi={cekaDateLjudi} />
                </div>
              )}
              {/* 🔴 Klase `kolo-dugme-primarno`/`-sekundarno` NE POSTOJE — dugme ide
                  kroz `klaseDugmeta()` iz dizajn sistema. */}
              {/* Samo „Objavi ponudu" (odluka vlasnika, 24.10.2026): dugme „Doniraj"
                  pored „čeka te 1.000 POENA" čitalo se kao „uplati pa dobij POEN" —
                  POEN se ne kupuje, a donacija nije njegova cena. */}
              {cekaMoje > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href="/pijaca/novi-oglas"
                    className={klaseDugmeta()}
                  >
                    {t("ceka_dugme_oglas")}
                  </a>
                </div>
              )}
            </Kartica>
          )}
        </div>

        {/* Korisniku je lanac prazan i ne može da potvrđuje — kartica se ne prikazuje. */}
        {!korisnik && (
        <div className="flex flex-col gap-6">
          <MiniStablo
            className="flex-1"
            ja={{ pseudonim: user.pseudonim }}
            verifikatori={verifikatorCvorovi}
            verifikovani={verifikovaniCvorovi}
            // Koga je potvrdio stoji jednom — u spisku sa oznakama ispod.
            verifikovaniIspod={mozeDaVerifikuje}
            jeJaPocetni={user.jeOsnivac}
            prikaziNadzor={admin}
            // Gost Kola ne potvrđuje, nego uvodi (dokaz stvarnosti čl. 4).
            tekstovi={bezPotvrde ? { bezVerifikovanih: t("stablo_bez_uvedenih") } : undefined}
          />
        </div>
        )}
      </div>

      {/* Gost Kola: „Koga si uveo" (kad njega neko potvrdi, oni mu dolaze na
          spisak povezanih — čl. 17). Član Kola, čuvar, osnivač: oznake. */}
      {mozeDaVerifikuje && <MojeOznake osobe={mojeOznake} rezim={bezPotvrde ? "UVODJENJE" : "POTVRDA"} />}

      {/* Diskretna prijava pogrešne/neželjene verifikacije (hrani nadzor integriteta). */}
      {mozeDaVerifikuje && verifikatorCvorovi.length > 0 && <PrijaviVerifikaciju uvodjenje={bezPotvrde} />}
      {/* Vrste statusa (137, 163): crtež krugova i opisi, sklopljeno na dnu strane. */}
      <details className={`group ${klaseKartice({ padding: "nema" })}`}>
        <summary className="cursor-pointer list-none px-5 py-3.5 text-sm font-semibold text-kolo-text">
          {t("vrste_statusa")} <span aria-hidden className="ml-1 inline-block transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="m-3 mt-0 rounded-kontrola bg-linear-to-br from-kolo-green-900 to-kolo-green-800 p-4 text-white">
          <KrugoviKola
            krugovi={krugovi}
            tvoj={tvojKrug}
            sledece={{ dugmad: [], naSpisku: null }}
            tekstovi={{
              oznaka: t("krugovi_oznaka"),
              tiSiOvde: t("krugovi_ti_si_ovde"),
              savet: t("krugovi_savet"),
            }}
            obaveze={status === "CLAN_BEZ_POTVRDE" ? <OznakaStatusa status={status} varijanta="obaveze" zrno={prikaz.zrno} /> : undefined}
          />
        </div>
      </details>
    </Stranica>
  );
}
