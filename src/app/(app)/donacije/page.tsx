import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { pocetni } from "@/lib/pocetni";
import { pregledDonacija } from "@/lib/protokol/donacije-pregled";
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
  const session = await sesija();
  if (!session) redirect("/login");

  return <DonacijeKlijent pocetni={await pocetni("donacije", pregledDonacija(session.user.id))} />;
}
