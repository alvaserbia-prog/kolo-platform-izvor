import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import Kartica from "@/components/ui/Kartica";
import PraznoStanje from "@/components/ui/PraznoStanje";
import Stranica from "@/components/ui/Stranica";
import { ucitajProfil } from "@/lib/protokol/profil-pregled";
import { sesija } from "@/lib/sesija";
import JavniProfilKlijent from "./JavniProfilKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("profil");
  return { title: t("naslov") };
}

/** Next strani daje deo adrese kodiran (`%C5%A1`), a ruti dekodiran. */
function dekodiraj(deo: string): string {
  try {
    return decodeURIComponent(deo);
  } catch {
    return deo;
  }
}

/**
 * Tuđi profil. Podatke čita server i šalje ih sa stranom (31.12.2026); ranije ih je tražio tek
 * pregledač, pa je do odgovora stajao prazan obris. Šta ko sme da vidi odlučuje `ucitajProfil`.
 */
export default async function JavniProfilPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await sesija();
  if (!session) redirect("/login");

  const adresa = dekodiraj((await params).id);
  const procitanAt = new Date().getTime();
  // Greška pri čitanju ne ruši stranu: profil tada zatraži pregledač.
  const profil = await ucitajProfil(session.user, adresa, await getLocale()).catch((e) => {
    console.error("[profil] profil nije pročitan uz stranu", e);
    return undefined;
  });

  if (profil === null) {
    const t = await getTranslations("profil");
    return (
      <Stranica>
        <Kartica>
          <PraznoStanje naslov={t("profil_nije_pronadjen")} />
        </Kartica>
      </Stranica>
    );
  }

  return <JavniProfilKlijent key={adresa} adresa={adresa} pocetni={profil ?? null} procitanAt={procitanAt} />;
}
