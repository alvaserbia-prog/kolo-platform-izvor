import { redirect } from "next/navigation";

/**
 * Raniji ekran za prihvatanje pravilnika. Nijedan ekran ne vodi ovamo: pristanak na
 * nove akte ide kroz prekrivač `PolitikaPristanak` (AppShell). Uklonjen je odlukom
 * vlasnika 20.12.2026 (Z6); stara adresa vodi na početnu (CLAUDE.md pravilo 12).
 */
export default function PravilnikPrihvatiPage() {
  redirect("/pocetna");
}
