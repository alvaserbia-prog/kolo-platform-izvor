import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { spisakBagova } from "@/lib/bagovi-spisak";
import { pocetni } from "@/lib/pocetni";
import BagoviKlijent from "./BagoviKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("bagovi");
  return { title: t("naslov") };
}

export default async function BagoviPage() {
  const session = await sesija();
  if (!session) redirect("/login");

  const procitanAt = new Date().getTime();
  return <BagoviKlijent pocetni={await pocetni("bagovi", spisakBagova(session.user))} procitanAt={procitanAt} />;
}
