import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { imeNaloga } from "@/lib/protokol/identitet";
import { drzavaMesta } from "@/lib/drzava-pravila";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Stranica from "@/components/ui/Stranica";
import ZakljucanModul from "@/components/ui/ZakljucanModul";
import UpisForma from "./UpisForma";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("postaniPokrovitelj");
  return { title: `${t("upis_naslov")} — KOLO` };
}

/**
 * Upis firme ili gazdinstva (donacije čl. 16) — jedan obrazac, sa izborom vrste na vrhu; stare
 * veze sa `?vrsta=` otvaraju izabranu. Vidi ga samo ko je u Kolu (odluka vlasnika 24.12.2026,
 * br. 13); pripadnost se čita iz baze.
 */
export default async function UpisPage({ searchParams }: { searchParams: Promise<{ vrsta?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const t = await getTranslations("postaniPokrovitelj");
  const [{ vrsta }, upisanoIme, korisnik] = await Promise.all([
    searchParams,
    imeNaloga(session.user.id),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { telefon: true, location: true, verified: true } }),
  ]);

  return (
    <Stranica>
      <NaslovStranice nazad={{ href: "/postani-pokrovitelj", oznaka: t("naslov") }} naslov={t("upis_naslov")} />
      {korisnik?.verified ? (
        <UpisForma
          pocetnaVrsta={vrsta === "GAZDINSTVO" ? "GAZDINSTVO" : "FIRMA"}
          upisanoIme={upisanoIme}
          telefon={korisnik.telefon ?? null}
          pocetnaDrzava={drzavaDavaoca(drzavaMesta(korisnik.location))}
        />
      ) : (
        <ZakljucanModul poruka={t("samo_u_kolu")} />
      )}
    </Stranica>
  );
}
