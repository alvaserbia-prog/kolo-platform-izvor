import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { pocetni } from "@/lib/pocetni";
import { pregledNabavke } from "@/lib/protokol/nabavka-pregled";
import NabavkaDetaljKlijent from "./NabavkaDetaljKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nabavke");
  return { title: t("naslov") };
}

export default async function NabavkaPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await sesija();
  if (!session) redirect("/login");
  const { id } = await params;
  return <NabavkaDetaljKlijent key={id} id={id} pocetni={await pocetni("nabavka", pregledNabavke(id, session.user))} />;
}
