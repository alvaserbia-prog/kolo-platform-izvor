import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import NoviOglasForma from "./NoviOglasForma";
import { deoOtvorenZaMesto } from "@/lib/drzava-pravila";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pijaca");
  return { title: t("novi_oglas") };
}

export default async function NoviOglasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametri = await searchParams;
  const session = await getServerSession(authOptions);
  if (!session) {
    // Posle prijave nazad na obrazac, sa istim upitom (?tip=).
    const upit = new URLSearchParams();
    for (const [k, v] of Object.entries(parametri)) {
      for (const jedna of Array.isArray(v) ? v : v === undefined ? [] : [v]) upit.append(k, jedna);
    }
    const qs = upit.toString();
    const nazad = `/pijaca/novi-oglas${qs ? `?${qs}` : ""}`;
    redirect(`/login?callbackUrl=${encodeURIComponent(nazad)}`);
  }

  const prvi = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const tip = prvi(parametri.tip);

  // Forma je otvorena i neverifikovanom korisniku (Pravilnik 4.1.1 čl. 16 st. 5).
  // Verifikovanost se čita IZ BAZE, ne iz sesije: token se osvežava sa zakašnjenjem,
  // pa bi tek verifikovan korisnik još neko vreme gledao zaključan izbor tipa oglasa.
  const korisnik = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      location: true, telefon: true, verified: true,
      // Živ doprinos (za domaću hranu ili zatečen, gazdinstva) je jedan po licu.
      doprinosiGazdinstva: { where: { aktivanKljuc: { not: null } }, select: { id: true } },
      proizvodjacHrane: { select: { status: true } },
    },
  });
  const verifikovan = korisnik?.verified ?? false;

  // Doprinos za prvi oglas (Pravilnik čl. 38) je jednokratan: kad zapis postoji
  // (zabeležen, evidentiran ili poništen), kanal je iskorišćen i obrazac ga više
  // ne obećava. Odbijen doprinos se briše, pa se tada ponovo nudi.
  const doprinos = verifikovan
    ? null
    : await prisma.doprinosSadrzaju.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  // Posle objave korisniku se nudi sledeći korak — „Želim da me neko nazove" — osim
  // kad je već na spisku za poziv (29.11.2026).
  const naSpisku = verifikovan
    ? false
    : !!(await prisma.zahtevZaRazgovor.findUnique({ where: { userId: session.user.id }, select: { id: true } }));

  return (
    <NoviOglasForma
      // Promena tipa u adresi pravi formu iznova, da izbor iz prethodne ne ostane (10.12.2026).
      key={tip?.toUpperCase() === "POTRAZNJA" ? "POTRAZNJA" : "PONUDA"}
      smeDomacaHrana={deoOtvorenZaMesto("GAZDINSTVA", korisnik?.location)}
      ponudiDomacuHranu={
        korisnik?.doprinosiGazdinstva.length === 0 &&
        korisnik.proizvodjacHrane?.status !== "ODOBREN" && korisnik.proizvodjacHrane?.status !== "PONISTEN"
      }
      defaultLocation={korisnik?.location ?? ""}
      defaultPhone={korisnik?.telefon ?? ""}
      initialTip={tip?.toUpperCase() === "POTRAZNJA" ? "POTRAZNJA" : "PONUDA"}
      verifikovan={verifikovan}
      ponudiDoprinos={!doprinos}
      naSpisku={naSpisku}
    />
  );
}
