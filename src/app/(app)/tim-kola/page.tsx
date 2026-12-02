import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ucitajStatus } from "@/lib/protokol/status";
import { jeDete, jeVerifikovan } from "@/lib/status-ucesnika-pravila";
import TimKolaKlijent from "./TimKolaKlijent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("timKola");
  return { title: t("naslov") };
}

/**
 * Tim Kola (Pravilnik o operativnom doprinosu Glava VIII, čl. 26–31). Mapa sektora i
 * odseka vidi svako sa nalogom; javlja se samo učesnik kome status dozvoljava odsek
 * (čl. 28). Dete i kandidat Kola ne volontiraju. Sadržaj čita klijent sa
 * `/api/tim-kola`, koji vidljivost i prava sprovodi sam.
 */
export default async function TimKolaPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const status = await ucitajStatus(session.user.id);
  if (!status) redirect("/login");
  const vrsta = jeDete(status) ? "dete" : jeVerifikovan(status) ? "ucesnik" : "kandidat";
  return <TimKolaKlijent vrsta={vrsta} />;
}
