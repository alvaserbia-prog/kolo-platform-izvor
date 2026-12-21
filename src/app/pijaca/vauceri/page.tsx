import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import VauceriKlijent from "@/app/(app)/vauceri/VauceriKlijent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vauceri");
  return { title: t("naslov") };
}

/**
 * /pijaca/vauceri — vaučeri na Pijaci za onoga ko nije prijavljen (odluka vlasnika
 * 21.12.2026): ponuda vaučera bez „Moji vaučeri"; uzimanje traži nalog. Prijavljen ide
 * na `/vauceri`, gde je i „Moji vaučeri".
 */
export default async function VauceriJavnoPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/vauceri");
  return <VauceriKlijent prijavljen={false} />;
}
