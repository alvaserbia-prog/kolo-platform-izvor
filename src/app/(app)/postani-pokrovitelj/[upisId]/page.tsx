import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { upisNaListiZabrane, upisSpremanZaPrijavu } from "@/lib/protokol/upis-pokrovitelja";
import { jePrviUgovor } from "@/lib/protokol/pokroviteljstvo-dobrima";
import { statusZatvaraPokroviteljstvo } from "@/lib/pokroviteljstvo-dobrima-pravila";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import UpisProfil from "./UpisProfil";

export const metadata = { title: "Moje firme i gazdinstva — KOLO" };

/**
 * Strana firme ili gazdinstva (Pravilnik o pokroviteljstvu i donacijama čl. 16, 19, 28; odluke
 * vlasnika 24.12.2026, br. 15 i 16), bez kartica: logotip, naziv i status, „+ Novi vaučer“,
 * spisak vaučera, a na dnu „Izmeni podatke“ i „Obriši upis“.
 *
 * Vidi je SAMO korisnik koji vodi upis — tuđ upis izgleda kao nepostojeći (404).
 */
export default async function UpisPokroviteljaPage({ params }: { params: Promise<{ upisId: string }> }) {
  const { upisId } = await params;
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const u = await prisma.upisPokrovitelja.findUnique({ where: { id: upisId } });
  if (!u || u.vlasnikUserId !== session.user.id || u.obrisanAt) notFound();
  const naListiZabrane = await upisNaListiZabrane(u.id);
  // Pripadnost Kolu se čita iz baze, ne iz tokena (čl. 16 st. 1, čl. 28 st. 1).
  const ja = await prisma.user.findUnique({ where: { id: session.user.id }, select: { verified: true } });
  const ucesnik = !!ja?.verified;
  // Zašto dugme nije dostupno — kod, a tekst bira ekran iz `messages/`. Lista zabrane zatvara
  // samo vaučere; van Srbije su otvoreni samo vaučeri.
  const razlog = (vrstaPrijave: "NOVAC" | "DOBRA" | "PARTNERSTVO") =>
    upisSpremanZaPrijavu(u, { userId: session.user.id, vrstaPrijave, naListiZabrane, ucesnik }).ok ? null
      : !ucesnik ? "NIJE_U_KOLU" as const
      : u.status !== "ODOBREN" ? "NIJE_ODOBREN" as const
      : statusZatvaraPokroviteljstvo(u.statusURegistru) ? "STATUS_REGISTRA" as const
      : vrstaPrijave !== "DOBRA" && drzavaDavaoca(u.drzava) !== "RS" ? "SAMO_DOBRA" as const
      : vrstaPrijave === "DOBRA" && naListiZabrane ? "ZABRANA" as const
      : "NEPOTPUN" as const;

  return (
    <UpisProfil
      upis={{
        id: u.id,
        vrsta: u.vrsta,
        drzava: drzavaDavaoca(u.drzava),
        status: u.status,
        naziv: u.naziv,
        logoUrl: u.logoUrl,
        maticniBroj: u.maticniBroj,
        pib: u.pib,
        bpg: u.bpg,
        imePrezime: u.imePrezime,
        kontaktEmail: u.kontaktEmail,
        kontaktTelefon: u.kontaktTelefon,
        mapaMesto: u.mapaMesto,
        mapaAdresa: u.mapaAdresa,
        mapaLat: u.mapaLat,
        mapaLng: u.mapaLng,
        odbijenoRazlog: u.odbijenoRazlog,
        izmenaNaziv: u.izmenaNaziv,
        izmenaMaticniBroj: u.izmenaMaticniBroj,
        izmenaLogoUrl: u.izmenaLogoUrl,
        izmenaNaProveri: !!u.izmenaPodnetaAt,
        izmenaOdbijenaRazlog: u.izmenaOdbijenaRazlog,
        statusURegistru: u.vrsta === "FIRMA" ? u.statusURegistru : null,
      }}
      novac={razlog("NOVAC")}
      dobra={razlog("DOBRA")}
      partnerstvo={razlog("PARTNERSTVO")}
      prviUgovor={await jePrviUgovor(u.id)}
    />
  );
}
