import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import {
  neoznaceniOglasiHrane, oglasiDomaceHrane, proizvodjaciZaMapu, IZNOS_DOMACA_HRANA, MIN_OGLASA_DOMACE_HRANE,
} from "@/lib/protokol/domaca-hrana";
import Kartica from "@/components/ui/Kartica";
import Stranica from "@/components/ui/Stranica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { klaseDugmeta } from "@/components/ui/Dugme";
import Pseudonim from "@/components/Pseudonim";
import MestoForma from "./MestoForma";
import PotvrdiOglas from "./PotvrdiOglas";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("domaca_hrana");
  return { title: t("naslov"), description: t("meta_opis") };
}

/**
 * Domaća hrana — javna strana: kako se dobija doprinos i spisak odobrenih proizvođača po
 * mestima (isti podaci kao na mapi). Prijavljen korisnik vidi dokle je stigao sa oglasima,
 * šta je Fondacija odlučila i, posle odobrenja, upisuje mesto i adresu. Na ovu stranu vode
 * obaveštenja o odluci i stare veze modula gazdinstava.
 */
export default async function DomacaHranaPage() {
  const session = await sesija();
  const t = await getTranslations("domaca_hrana");
  const proizvodjaci = await proizvodjaciZaMapu();

  const poMestima = new Map<string, typeof proizvodjaci>();
  for (const p of proizvodjaci) poMestima.set(p.mesto, [...(poMestima.get(p.mesto) ?? []), p]);
  const mesta = [...poMestima.keys()].sort((a, b) => a.localeCompare(b, "sr"));

  return (
    <Stranica>
      <NaslovStranice
        naslov={t("naslov")}
        opis={t("uvod", { broj: MIN_OGLASA_DOMACE_HRANE, iznos: IZNOS_DOMACA_HRANA.toLocaleString("sr-RS") })}
      />
      {session ? (
        <MojaDomacaHrana userId={session.user.id} />
      ) : (
        <Link href="/registracija" className={klaseDugmeta()}>{t("gost_dugme")}</Link>
      )}

      <section className="space-y-4">
        <NaslovSekcije>{t("spisak_naslov")}</NaslovSekcije>
        {mesta.length === 0 ? (
          <Kartica padding="nema"><PraznoStanje kompaktno naslov={t("spisak_prazno")} /></Kartica>
        ) : (
          <>
            {mesta.map((m) => (
              <div key={m} className="space-y-2">
                <NaslovSekcije nivo={3} varijanta="oznaka">{m}</NaslovSekcije>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {poMestima.get(m)!.map((p) => (
                    <li key={p.id}>
                      <Kartica href={`/pijaca?oglasivac=${encodeURIComponent(p.id)}`} padding="sm">
                        <Pseudonim className="font-semibold text-kolo-text">{p.naziv}</Pseudonim>
                      </Kartica>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <Link href="/mapa?prikaz=firme" className={klaseDugmeta({ varijanta: "sekundarno" })}>{t("mapa")}</Link>
          </>
        )}
      </section>

      {/* Registrovano gazdinstvo je pokrovitelj i ne zavisi od domaće hrane. */}
      <p className="text-sm text-kolo-muted">
        {t("gazdinstvo_tekst")}{" "}
        <Link href="/postani-pokrovitelj/upis?vrsta=GAZDINSTVO" className="font-medium text-kolo-green-700 hover:underline">{t("gazdinstvo_veza")}</Link>
      </p>
    </Stranica>
  );
}

async function MojaDomacaHrana({ userId }: { userId: string }) {
  const t = await getTranslations("domaca_hrana");
  const [u, oglasi, neoznaceni] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        location: true,
        proizvodjacHrane: { select: { status: true, razlog: true, mesto: true, adresa: true, lat: true, lng: true } },
      },
    }),
    oglasiDomaceHrane(userId),
    neoznaceniOglasiHrane(userId),
  ]);
  const p = u?.proizvodjacHrane ?? null;

  if (p?.status === "ODOBREN") {
    return (
      <>
        {!p.mesto && <Obavestenje vrsta="info">{t("upisi_mesto")}</Obavestenje>}
        <MestoForma
          pocetno={{ mesto: p.mesto ?? u?.location ?? "", adresa: p.adresa ?? "", tacka: p.adresa && p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null }}
          sacuvano={!!p.mesto}
        />
      </>
    );
  }
  if (p?.status === "PONISTEN") {
    return <Obavestenje vrsta="upozorenje">{t("ponisteno", { razlog: p.razlog ?? "" })}</Obavestenje>;
  }
  return (
    <Kartica className="space-y-3">
      {p?.status === "VRACEN" && <Obavestenje vrsta="upozorenje">{t("vraceno", { razlog: p.razlog ?? "" })}</Obavestenje>}
      <p className="text-sm text-kolo-text">
        {p?.status === "NA_PREGLEDU" ? t("na_pregledu") : t("napredak", { n: oglasi.length, broj: MIN_OGLASA_DOMACE_HRANE })}
      </p>
      {oglasi.length > 0 && (
        <ul className="space-y-1 text-sm">
          {oglasi.map((o) => (
            <li key={o.id}>
              <Link href={`/pijaca/${o.id}`} className="font-medium text-kolo-green-700 hover:underline">{o.title}</Link>
            </li>
          ))}
        </ul>
      )}
      {neoznaceni.length > 0 && (
        <div className="space-y-2 border-t border-kolo-border pt-3">
          <p className="text-sm text-kolo-text">{t("imas_oglase")}</p>
          <ul className="space-y-3 text-sm">
            {neoznaceni.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/pijaca/${o.id}`} className="font-medium text-kolo-green-700 hover:underline">{o.title}</Link>
                <PotvrdiOglas oglasId={o.id} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {p?.status !== "NA_PREGLEDU" && (
        <Link href="/pijaca/novi-oglas" className={klaseDugmeta()}>{t("postavi_oglas")}</Link>
      )}
    </Kartica>
  );
}
