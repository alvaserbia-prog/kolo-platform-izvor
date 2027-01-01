import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { ucitajStatus } from "@/lib/protokol/status";
import { jeVerifikovan } from "@/lib/status-ucesnika-pravila";
import { jeAdmin } from "@/lib/dozvole";
import { pocetni } from "@/lib/pocetni";
import { mapaTima, terminiOdseka } from "@/lib/protokol/tim-kola";
import TimKolaKlijent, { type RasporedOdseka } from "./TimKolaKlijent";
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
 * (čl. 28). Kandidat Kola ne volontira. Vidljivost i prava sprovode
 * `mapaTima` i `terminiOdseka`; sadržaj stiže sa stranom, a pregledač ga osvežava.
 */
export default async function TimKolaPage() {
  const session = await sesija();
  if (!session) redirect("/login");
  const [status, volonter] = await Promise.all([
    ucitajStatus(session.user.id),
    prisma.timVolonter.count({ where: { userId: session.user.id, status: { not: "PRESTAO" } } }),
  ]);
  if (!status) redirect("/login");
  const vrsta = jeVerifikovan(status) ? "ucesnik" : "kandidat";
  // Ko već volontira ili se javio u odsek, vidi svoj odsek i raspored kao i do sada.
  // Ostalima, ko je u Kolu, strana je poziv sa predstavljanjem (139).
  if (vrsta === "kandidat" || volonter > 0) {
    const mapa = await pocetni("tim-kola", mapaTima(session.user.id));
    // Povučene prijave servis izostavlja, pa je oblik uži od enuma u bazi.
    // Raspored vidi samo aktivan volonter; pravo i dalje proverava `terminiOdseka`.
    const raspored =
      mapa?.moj?.status === "AKTIVAN" && mapa.moj.smeStatusom
        ? await pocetni("tim-kola", terminiOdseka(session.user.id, jeAdmin(session.user), mapa.moj.odsek))
        : null;
    return <TimKolaKlijent vrsta={vrsta} pocetni={mapa} pocetniRaspored={raspored as RasporedOdseka | null} />;
  }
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
