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
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTranslations } from "next-intl/server";
import { jePotvrdjen, jeVerifikovan, potvrdjenIzPolja } from "@/lib/status-ucesnika-pravila";
import { prikazStatusa } from "@/lib/status-prikaz";
import { jeAdmin } from "@/lib/dozvole";
import { brojVerifikacijaDanas } from "@/lib/protokol/verifikacija-service";
import { mojZahtev, osnoviZaSpisak, upisaoZrno, uslovRazgovoraRadiPotvrde } from "@/lib/protokol/zahtev-razgovor";
import OznakaStatusa from "@/components/OznakaStatusa";
import { dohvatiZabelezenePotvrde } from "@/lib/protokol/potvrda-poen";
import SpisakCekanja from "@/components/SpisakCekanja";
import SpisakZaPoziv from "@/components/verifikacija/SpisakZaPoziv";
import ZelimDaMeNekoNazove, { type MojZahtevNaSpisku, type UslovPrikaz } from "@/components/verifikacija/ZelimDaMeNekoNazove";
import SpisakRazmena from "@/components/verifikacija/SpisakRazmena";
import SpisakPovezanih from "@/components/verifikacija/SpisakPovezanih";
import ZahteviPostojanjaDeteta from "@/components/verifikacija/ZahteviPostojanjaDeteta";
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
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import KrugoviKola, { type Dugme, type KodKruga, type Krug } from "@/components/verifikacija/KrugoviKola";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("verifikacija");
  return { title: t("page_naslov") };
}

const POLJA_POTVRDJENOSTI = {
  maloletan: true,
  jeOsnivac: true,
  verified: true,
  indeksStvarnosti: true,
  potvrdjenAt: true,
} as const;

export default async function VerifikacijaPage() {
  const t = await getTranslations("verifikacija");
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const userId = session.user.id;

  const prikaz = await prikazStatusa(userId);
  if (!prikaz) redirect("/login");
  const { status } = prikaz;
  // 🔴 Podaci o nadzoru ne prikazuju se ni verifikatoru ni verifikovanom (Politika
  // čl. 15 st. 7) — samo administratorskom timu, isto kao u ruti lanca potvrda.
  const admin = jeAdmin(session.user);

  // 🔴 Dete ne ulazi u lanac potvrda ni kao meta (Pravilnik o učešću dece čl. 29 st. 2):
  // nikoga ne potvrđuje i njega niko ne potvrđuje. Njegovo mesto u mreži su
  // prijatelji, pa se sa ove stranice šalje tamo.
  if (status.startsWith("DETE_")) redirect("/prijatelji");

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
  // današnjih verifikacija ide formi, koja sama pokazuje upozorenje.
  const mozeDaVerifikuje = jeVerifikovan(status);
  const potvrdaDanas = mozeDaVerifikuje ? await brojVerifikacijaDanas(userId) : 0;
  // „Moj kod" služi onome ko verifikaciju još može da primi: korisnik (od bilo kog
  // verifikovanog) i gost Kola (samo potvrdu člana Kola). Osnivač nikad.

  // Ko je ovog učesnika verifikovao — jedna verifikacija (dokaz stvarnosti čl. 15).
  const mojVerifikator = user.verifikacijeKojeSuMeVerifikovale[0] ?? null;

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

  // POEN po potvrdi čeka trag stvarnog učešća (dokaz stvarnosti čl. 19). Red stoji i
  // onome ko je potvrdu dobio i onome ko ju je dao — on čeka TUĐI potez.
  const zabelezenePotvrde = await dohvatiZabelezenePotvrde(userId);
  const cekaMoje = zabelezenePotvrde.kaoPotvrdjeni;
  const cekaDate = await prisma.verifikacionaVeza.findMany({
    where: { verifikatorId: userId, poenStatus: PotvrdaPoenStatus.ZABELEZEN },
    select: { id: true, verifikovani: { select: { id: true, pseudonim: true } } },
    orderBy: { vremenskiZig: "desc" },
  });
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
  // Sledeći korak ide kao poslednji stav opisa tvog kruga; čuvar ga nema, jer bi
  // ponovio ono što opis njegovog kruga već kaže.
  const sledece = { dugmad, naSpisku };

  return (
    <Stranica sirina="siroka">
      {/* Zeleno zaglavlje (odluka vlasnika 02.11.2026): rečenica, brojke koliko ih
          podaci daju; od 29.11.2026 krugovi Kola sa strelicom „Ti si ovde" i poljem
          sa opisom tvog kruga i sledećim korakom (sa „Pokaži svoj kod" onome ko verifikaciju još može da primi). */}
      <NaslovStranice
        varijanta="istaknuto"
        // Korisniku ista stranica nosi ime „Ulazak u Kolo" (29.11.2026), kao i u meniju.
        naslov={korisnik ? t("page_naslov_korisnik") : t("page_naslov")}
        // Status i današnji broj stoje u redu brojki, pored ukupnog — zasebne kartice
        // statusa ispod zaglavlja više nema (odluka vlasnika 29.11.2026).
        brojke={[
          { vrednost: <OznakaStatusa status={status} />, oznaka: t("zaglavlje_status"), oznakaIspred: true },
          ...(mojVerifikator
            ? [{
                vrednost: mojVerifikator.verifikator.pseudonim,
                oznaka: mojVerifikator.vrsta === "UVODJENJE" ? t("zaglavlje_uveo_te") : t("zaglavlje_potvrdio_te"),
                oznakaIspred: true,
              }]
            : []),
          ...(mozeDaVerifikuje
            ? [{
                vrednost: user.verifikacijeKojeSamObavio.length.toLocaleString("sr-RS"),
                oznaka: t(bezPotvrde ? "zaglavlje_uveo_si" : "zaglavlje_potvrdio_si", { broj: user.verifikacijeKojeSamObavio.length }),
              },
              {
                vrednost: potvrdaDanas.toLocaleString("sr-RS"),
                oznaka: t(bezPotvrde ? "zaglavlje_danas_uvodjenja" : "zaglavlje_danas_potvrda", { broj: potvrdaDanas }),
              }]
            : []),
        ]}
      >
        <KrugoviKola
          krugovi={krugovi}
          tvoj={tvojKrug}
          sledece={sledece}
          tekstovi={{
            oznaka: t("krugovi_oznaka"),
            tiSiOvde: t("krugovi_ti_si_ovde"),
            savet: t("krugovi_savet"),
          }}
          obaveze={status === "CLAN_BEZ_POTVRDE" ? <OznakaStatusa status={status} varijanta="obaveze" zrno={prikaz.zrno} /> : undefined}
        />
      </NaslovStranice>

      {/* Dve kolone samo kad postoji lanac (kandidat ga nema), poravnate gore, da se
          kraća kolona ne rasteže u praznu karticu (pregled izgleda 05.12.2026). */}
      <div className={`grid items-start gap-6 ${korisnik ? "" : "lg:grid-cols-2"}`}>
        <div className="flex flex-col gap-6">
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

          {/* „Čeka na tebe" ide pre obrasca (odluka vlasnika, 24.10.2026): tuđi zahtevi
              koji čekaju — spisak za poziv (crveni krug kad rok prođe, dokaz čl. 8
              i 11), zahtevi za potvrdu postojanja deteta (deca čl. 13)
              i spisak povezanih (dokaz čl. 17). Samo član Kola, čuvar Kola i osnivač. Sidra
              `#zahtevi`, `#postojanje-deteta` i `#povezani` nose same komponente. */}
          {potvrdjen && <SpisakZaPoziv />}
          {potvrdjen && <ZahteviPostojanjaDeteta />}
          {potvrdjen && <SpisakRazmena />}
          {potvrdjen && <SpisakPovezanih />}

          {mozeDaVerifikuje && (
            <VerifikujNekoga
              mozeDaVerifikuje={mozeDaVerifikuje}
              potvrdaDanas={potvrdaDanas}
              rezim={bezPotvrde ? "UVODJENJE" : "POTVRDA"}
            />
          )}

          {/* Zabeležene potvrde stoje LEVO, ispod koda i potvrđivanja, a pored lanca
              potvrda (odluka vlasnika, 20.10.2026). */}
          {(cekaMoje > 0 || cekaDate.length > 0) && (
            <Kartica id="zabelezene">
              <NaslovSekcije>{t("ceka_naslov")}</NaslovSekcije>
              {cekaMoje > 0 && (
                <p className="mt-2 text-sm text-kolo-text">
                  {t("ceka_moja", { iznos: cekaMoje.toLocaleString("sr-RS") })}
                </p>
              )}
              {cekaDate.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-kolo-text">
                    {t("ceka_dao_zbir", {
                      iznos: (cekaDate.length * POEN_VERIFIKATOR).toLocaleString("sr-RS"),
                    })}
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
    </Stranica>
  );
}
