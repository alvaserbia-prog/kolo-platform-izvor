import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import DonacijeKlijent from "./DonacijeKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("donacije");
  return { title: t("naslov") };
}

/**
 * Listu donacija vidi i korisnik (donacije čl. 11 st. 1; Uslovi čl. 16 st. 3, 5):
 * ime, iznos i datum, bez pseudonima — isto kao verifikovani učesnik. Do
 * 22.10.2026 je ova stranica korisnika vraćala na početnu, iako mu `/api/donacije`
 * listu daje.
 */
export default async function DonacijePage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  return <DonacijeKlijent />;
}
