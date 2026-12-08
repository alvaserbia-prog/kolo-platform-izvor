import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { jeAdmin } from "@/lib/dozvole";
import { ucitajUcesnika, usloviVidljivostiOglasa } from "@/lib/protokol/deca";
import {
  brojOglasaUzPrijavu,
  MIN_OGLASA_UZ_PRIJAVU,
  adresaZaMapu,
  pravaUGazdinstvu,
  posledicaIzlaska,
  trebaIzvod,
  pristupanjeSmeOdobriti,
} from "@/lib/protokol/gazdinstvo";
import { ucitajStatus } from "@/lib/protokol/status";
import { kategorijaEmoji } from "@/lib/kategorije";
import MapaJavna from "../MapaJavna";
import UpravljanjeGazdinstvom from "./UpravljanjeGazdinstvom";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";

type Props = { params: Promise<{ id: string }>; searchParams?: Promise<{ otvoreno?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const g = await prisma.gazdinstvo.findUnique({ where: { id }, select: { naziv: true, naselje: true, status: true } });
  if (!g || g.status !== "ODOBRENO") return { title: "KOLO" };
  return { title: `${g.naziv} · ${g.naselje} — KOLO` };
}

/**
 * Profil gazdinstva (Pravilnik o gazdinstvima čl. 7 i 19).
 *
 * Odobreno gazdinstvo je javno: naziv, naselje, opis, tačka na mapi, oglasi u ime
 * gazdinstva i pseudonimi članova. Adresa se ispisuje uz tačku SAMO kad je data
 * izjava iz čl. 5 st. 1 t. 3 (`adresaZaMapu`). 🔴 BPG se ne prikazuje nikome ovde.
 * Gazdinstvo koje nije odobreno vide samo njegovi članovi, pozvani i admin.
 *
 * Radnje člana se izvode iz statusa (set 4.8.2, `pravaUGazdinstvu`): upravlja
 * član Kola i podnosilac koji radi bez članova (čl. 11, 14), poziva član Kola kad
 * gazdinstvo prima članove (čl. 4, 9), a izjavu, izmenu podataka, izvod i
 * brisanje vodi lice koje odgovara za izjavu (čl. 12, 21).
 */
export default async function GazdinstvoPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { otvoreno } = (await searchParams) ?? {};
  const session = await sesija();
  if (session?.user.maloletan) redirect("/pocetna");
  const t = await getTranslations("gazdinstva");
  const tPijaca = await getTranslations("pijaca");

  const g = await prisma.gazdinstvo.findUnique({
    where: { id },
    select: {
      id: true,
      naziv: true,
      naselje: true,
      opis: true,
      lat: true,
      lng: true,
      adresa: true,
      izjavaAdresaAt: true,
      status: true,
      razlogVracanja: true,
      upravljaId: true,
      neregistrovano: true,
      izvodRpg: { select: { id: true } },
      clanovi: {
        where: { status: { in: ["POZVAN", "PRISTUPIO", "ODOBREN"] } },
        orderBy: { pristupioAt: "asc" },
        select: { id: true, userId: true, status: true, uloga: true, user: { select: { pseudonim: true } } },
      },
    },
  });
  if (!g) notFound();

  const moje = session ? g.clanovi.find((c) => c.userId === session.user.id) ?? null : null;
  const admin = jeAdmin(session?.user);
  const odobreno = g.status === "ODOBRENO";
  if (!odobreno && !moje && !admin) notFound();

  const posmatrac = session ? await ucitajUcesnika(session.user.id) : null;
  const oglasi = await prisma.marketplaceListing.findMany({
    where: {
      gazdinstvoId: g.id,
      status: "ACTIVE",
      tip: "PONUDA",
      uklonjenAt: null,
      // Oglas alkoholnog pića ostaje na Pijaci, ali se ne vezuje za gazdinstvo: ne nosi
      // DOMAĆE i ne vodi na profil (gazdinstva čl. 18 st. 2, set 5.3.2).
      alkoholnoPice: false,
      seller: {
        AND: [
          usloviVidljivostiOglasa(posmatrac),
          // Pre odobrenja oglas stoji u ime gazdinstva i kad je oglašivač tek
          // pristupio; posle odobrenja oznaku nosi samo odobren član (čl. 18 st. 2).
          { clanstvaGazdinstva: { some: { gazdinstvoId: g.id, status: { in: odobreno ? ["ODOBREN"] : ["PRISTUPIO", "ODOBREN"] } } } },
        ],
      },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, category: true, location: true, seller: { select: { pseudonim: true, verified: true } } },
  });

  const javniClanovi = g.clanovi.filter((c) => c.status === (odobreno ? "ODOBREN" : "PRISTUPIO") || c.status === "ODOBREN");
  const jeClan = moje?.status === "PRISTUPIO" || moje?.status === "ODOBREN";
  const brojValidnih = jeClan || admin ? await brojOglasaUzPrijavu(g.id) : 0;
  // Samo da li ime postoji — samo ime se ovde ne čita (ime na profilu, Pravilnik čl. 31).
  const imaIme = moje
    ? (await prisma.userPodaci.count({ where: { userId: moje.userId, punoIme: { not: null } } })) > 0
    : false;

  // Prava i obaveze člana (set 4.8.2) — sve se izvodi na serveru.
  const prava = jeClan && session ? await pravaUGazdinstvu(session.user.id, g.id) : null;
  const mojStatusUcesnika = moje && session ? await ucitajStatus(session.user.id) : null;
  const upit =
    prava && moje
      ? await prisma.upitIzjaveGazdinstva.findFirst({
          where: { clanId: moje.id, status: "CEKA" },
          select: { id: true, rokDo: true },
        })
      : null;
  const posledica = jeClan && session ? await posledicaIzlaska(session.user.id, g.id) : null;

  // Radnje člana. Dok gazdinstvo nije odobreno, one su glavni sadržaj strane (koraci do
  // odobrenja, B8), pa idu odmah ispod naslova; kod odobrenog stoje na dnu, kao ranije.
  const upravljanje =
    session && moje ? (
      <UpravljanjeGazdinstvom
        gazdinstvoId={g.id}
        status={g.status}
        mojStatus={moje.status}
        mojaUloga={moje.uloga}
        odgovaram={g.upravljaId === session.user.id}
        upravlja={prava?.upravlja ?? false}
        poziva={prava?.poziva ?? false}
        smeClanove={prava?.smeClanove ?? false}
        uKolu={mojStatusUcesnika ? pristupanjeSmeOdobriti(mojStatusUcesnika) : false}
        trebaIzvod={!!prava?.jePodnosilac && !!mojStatusUcesnika && trebaIzvod(mojStatusUcesnika, !g.neregistrovano)}
        imaIzvod={!!g.izvodRpg}
        upit={upit ? { id: upit.id, rokDo: upit.rokDo.toISOString() } : null}
        posledica={posledica}
        opis={g.opis}
        imaNosioca={g.clanovi.some((c) => c.uloga === "NOSILAC" && c.status !== "POZVAN")}
        registrovano={!g.neregistrovano}
        brojOglasa={brojValidnih}
        minOglasa={MIN_OGLASA_UZ_PRIJAVU}
        clanId={moje.id}
        pozvani={g.clanovi.filter((c) => c.status === "POZVAN").map((c) => c.user.pseudonim)}
        naCekanju={g.clanovi.filter((c) => odobreno && c.status === "PRISTUPIO").map((c) => c.user.pseudonim)}
        imaIme={imaIme}
        imaIzjavuAdrese={!!g.izjavaAdresaAt}
      />
    ) : null;

  return (
    <Stranica>
      <NaslovStranice
        nazad={{ href: "/gazdinstva", oznaka: t("nazad") }}
        naslov={g.naziv || t("bez_naziva")}
        opis={
          <>
            {g.naselje}
            {odobreno && adresaZaMapu(g.adresa, g.izjavaAdresaAt) && `, ${adresaZaMapu(g.adresa, g.izjavaAdresaAt)}`}
            {!odobreno && ` · ${t(`status_${g.status}`)}`}
          </>
        }
      />

      {g.status === "VRACENO" && g.razlogVracanja && jeClan && (
        <Obavestenje vrsta="upozorenje">
          {t("vraceno_razlog", { razlog: g.razlogVracanja })}
        </Obavestenje>
      )}

      {otvoreno === "1" && g.status === "NACRT" && jeClan && (
        <Obavestenje vrsta="uspeh">{t("prijava_otvorena")}</Obavestenje>
      )}

      {!odobreno && upravljanje}

      {g.opis && <p className="whitespace-pre-line text-sm text-kolo-text">{g.opis}</p>}

      {g.lat !== null && g.lng !== null && (
        <MapaJavna tacke={[{ id: g.id, naziv: g.naziv, naselje: g.naselje, lat: g.lat, lng: g.lng }]} visina={300} />
      )}

      <section>
        <div className="mb-2"><NaslovSekcije>{t("clanovi")}</NaslovSekcije></div>
        <ul className="flex flex-wrap gap-2 text-sm">
          {javniClanovi.map((c) => (
            <li key={c.id} className="rounded-full border border-kolo-border bg-kolo-surface px-3 py-1">
              {c.user.pseudonim}
              {c.uloga === "NOSILAC" && <span className="text-kolo-muted"> · {t("uloga_nosilac")}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="mb-2"><NaslovSekcije>{t("ponuda")}</NaslovSekcije></div>
        {oglasi.length === 0 ? (
          <p className="text-sm text-kolo-muted">{t("nema_oglasa")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {oglasi.map((o) => (
              <li key={o.id}>
                <Kartica href={`/pijaca/${o.id}`} padding="sm" className="flex items-center gap-3">
                  <span className="text-2xl">{kategorijaEmoji(o.category)}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-sm text-kolo-text truncate">{o.title}</span>
                    <span className="block text-xs text-kolo-muted">
                      {o.seller.pseudonim}
                      {o.location ? ` · ${o.location}` : ""}
                    </span>
                    {/* Uslovi čl. 18 st. 2: oznaka svuda gde je oglas vidljiv. */}
                    {!o.seller.verified && (
                      <span className="mt-1 inline-block rounded-kontrola border border-kolo-border px-2 py-0.5 text-xs font-medium text-kolo-muted">
                        {tPijaca("oznaka_neverifikovan")}
                      </span>
                    )}
                  </span>
                </Kartica>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-kolo-muted">{t("domace_napomena")}</p>
      </section>

      {odobreno && upravljanje}
    </Stranica>
  );
}
