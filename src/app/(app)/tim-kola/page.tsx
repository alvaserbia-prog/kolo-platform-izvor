import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ucitajStatus } from "@/lib/protokol/status";
import { jeVerifikovan } from "@/lib/status-ucesnika-pravila";
import TimKolaKlijent from "./TimKolaKlijent";
import PrijavaZaTim from "./PrijavaZaTim";
import { prisma } from "@/lib/prisma";
import { podaciZaSpisak } from "@/lib/protokol/zahtev-razgovor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("timKola");
  return { title: t("naslov") };
}

/**
 * Tim Kola (Pravilnik o operativnom doprinosu Glava VIII, čl. 26–31). Mapa sektora i
 * odseka vidi svako sa nalogom; javlja se samo učesnik kome status dozvoljava odsek
 * (čl. 28). Kandidat Kola ne volontira. Sadržaj čita klijent sa
 * `/api/tim-kola`, koji vidljivost i prava sprovodi sam.
 */
export default async function TimKolaPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const status = await ucitajStatus(session.user.id);
  if (!status) redirect("/login");
  const vrsta = jeVerifikovan(status) ? "ucesnik" : "kandidat";
  // Ko već volontira ili se javio u odsek, vidi svoj odsek i raspored kao i do sada.
  // Ostalima, ko je u Kolu, strana je poziv sa predstavljanjem (139).
  const volonter = await prisma.timVolonter.count({ where: { userId: session.user.id, status: { not: "PRESTAO" } } });
  if (vrsta === "kandidat" || volonter > 0) return <TimKolaKlijent vrsta={vrsta} />;
  const [prijava, profil] = await Promise.all([
    prisma.timPrijava.findUnique({ where: { userId: session.user.id } }),
    podaciZaSpisak(session.user.id),
  ]);
  return (
    <PrijavaZaTim
      poslato={!!prijava}
      pocetno={{
        imePrezime: prijava?.imePrezime ?? profil.imePrezime ?? "",
        telefon: prijava?.telefon ?? profil.telefon ?? "",
        mesto: prijava?.mesto ?? profil.mesto ?? "",
        cimeSeBavi: prijava?.cimeSeBavi ?? "",
        doprinos: prijava?.doprinos ?? "",
        zasto: prijava?.zasto ?? "",
      }}
    />
  );
}
