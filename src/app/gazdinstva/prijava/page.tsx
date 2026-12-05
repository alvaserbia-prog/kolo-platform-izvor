import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { aktivnoClanstvo, smeImatiClanove } from "@/lib/protokol/gazdinstvo";
import { ucitajStatus, jePotvrdjen } from "@/lib/protokol/status";
import { imeNaloga } from "@/lib/protokol/identitet";
import PrijavaForma from "./PrijavaForma";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Stranica from "@/components/ui/Stranica";
import { MIN_OGLASA_UZ_PRIJAVU } from "@/lib/gazdinstvo-pravila";
import Obavestenje from "@/components/ui/Obavestenje";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("gazdinstva");
  return { title: t("prijava_naslov") };
}

/**
 * Prijava gazdinstva (Pravilnik o gazdinstvima čl. 5), odnosno izmena prijave
 * dok nije odobrena (`?izmena=<id>`, samo onaj ko upravlja).
 *
 * Ruta je pod javnim prefiksom `/gazdinstva` (mapa je javna), pa sesiju
 * proverava sama. Maloletni nalog ne može biti član gazdinstva.
 *
 * Ko šta sme da prijavi zavisi od statusa (čl. 4): korisnik i gost Kola
 * samo kao nosilac, bez članova; izvod iz Registra se ne prilaže (čl. 3 st. 3).
 * Forma to prikazuje; server (`smePrijaviti`) proverava isto.
 */
export default async function PrijavaGazdinstvaPage({
  searchParams,
}: {
  searchParams: Promise<{ izmena?: string }>;
}) {
  const session = await sesija();
  if (!session) redirect("/login");
  if (session.user.maloletan) redirect("/pocetna");
  const t = await getTranslations("gazdinstva");
  const { izmena } = await searchParams;

  const clanstvo = await aktivnoClanstvo(session.user.id);
  // Sopstveno upisano ime — vidi ga samo vlasnik naloga (evidencija identiteta, Pravilnik čl. 31).
  const upisanoIme = await imeNaloga(session.user.id);
  const status = await ucitajStatus(session.user.id);
  const samoNosilac = !status || !jePotvrdjen(status);

  if (izmena) {
    const g = await prisma.gazdinstvo.findUnique({
      where: { id: izmena },
      select: {
        id: true, naziv: true, opis: true, bpg: true, neregistrovano: true, naselje: true, adresa: true, lat: true, lng: true,
        izjavaAdresaAt: true, smeClanoveOd: true, telefonZaRazgovor: true, razgovorObavljenAt: true,
        status: true, upravljaId: true,
        clanovi: { where: { userId: session.user.id }, select: { uloga: true } },
      },
    });
    if (!g || g.upravljaId !== session.user.id || (g.status !== "NACRT" && g.status !== "VRACENO")) {
      redirect(`/gazdinstva/${izmena}`);
    }
    return (
      <Stranica>
        <NaslovStranice naslov={t("izmena_naslov")} />
        <PrijavaForma
          izmenaId={g.id}
          upisanoIme={upisanoIme}
          samoNosilac={samoNosilac && !smeImatiClanove(g)}
          trebaTelefon={!g.telefonZaRazgovor && !g.razgovorObavljenAt}
          pocetno={{
            naziv: g.naziv,
            opis: g.opis,
            bpg: g.bpg ?? "",
            adresa: g.adresa ?? "",
            neregistrovano: g.neregistrovano,
            naselje: g.naselje,
            lat: g.lat,
            lng: g.lng,
            uloga: g.clanovi[0]?.uloga ?? "CLAN",
            imaIzjavuAdrese: !!g.izjavaAdresaAt,
          }}
        />
      </Stranica>
    );
  }

  // Lice može biti član samo jednog gazdinstva (čl. 9 st. 5).
  if (clanstvo) redirect(`/gazdinstva/${clanstvo.gazdinstvo.id}`);

  return (
    <Stranica>
      {/* Uvod u jednu-dve rečenice, ostatak iza „Saznaj više" (odluka vlasnika 05.12.2026). */}
      <NaslovStranice naslov={t("prijava_naslov")} opis={t("prijava_uvod_kratko", { min: MIN_OGLASA_UZ_PRIJAVU })} />
      <details className="group -mt-2 text-sm text-kolo-muted">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium text-kolo-green-700 underline [&::-webkit-details-marker]:hidden">
          {t("saznaj_vise")}
          <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
        </summary>
        <p className="mt-1">{t("prijava_uvod", { min: MIN_OGLASA_UZ_PRIJAVU })}</p>
      </details>
      {samoNosilac && <Obavestenje vrsta="upozorenje">{t("prijava_samo_rpg")}</Obavestenje>}
      <PrijavaForma upisanoIme={upisanoIme} samoNosilac={samoNosilac} trebaTelefon />
    </Stranica>
  );
}
