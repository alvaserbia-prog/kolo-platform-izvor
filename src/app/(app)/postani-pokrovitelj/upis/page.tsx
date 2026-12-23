import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { imeNaloga } from "@/lib/protokol/identitet";
import { prisma } from "@/lib/prisma";
import { drzavaMesta } from "@/lib/drzava-pravila";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import UpisForma from "./UpisForma";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Kartica from "@/components/ui/Kartica";
import Stranica from "@/components/ui/Stranica";

export async function generateMetadata() {
  const t = await getTranslations("postaniPokrovitelj");
  return { title: `${t("upis_naslov")} — KOLO` };
}

/**
 * Upis pokrovitelja u evidenciju (donacije čl. 16): izbor — pravno lice odnosno
 * preduzetnik ili registrovano poljoprivredno gazdinstvo — pa obrazac na jednoj
 * strani. Upis vrši punoletni verifikovani korisnik sa sopstvenog naloga.
 *
 * Kontakt telefon se predlaže sa profila, a mejl se uzima sa naloga.
 */
export default async function UpisPage({ searchParams }: { searchParams: Promise<{ vrsta?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const t = await getTranslations("postaniPokrovitelj");
  const { vrsta } = await searchParams;

  if (vrsta !== "FIRMA" && vrsta !== "GAZDINSTVO") {
    return (
      <Stranica>
        <NaslovStranice
          nazad={{ href: "/postani-pokrovitelj", oznaka: t("naslov") }}
          naslov={t("upis_naslov")}
          opis={t("upis_uvod")}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Kartica href="/postani-pokrovitelj/upis?vrsta=FIRMA">
            <p className="font-semibold text-kolo-text">{t("upis_vrsta_firma")} <span aria-hidden="true" className="text-kolo-green-700">→</span></p>
            <p className="mt-1 text-sm text-kolo-muted">{t("upis_vrsta_firma_opis")}</p>
          </Kartica>
          <Kartica href="/postani-pokrovitelj/upis?vrsta=GAZDINSTVO">
            <p className="font-semibold text-kolo-text">{t("upis_vrsta_gazdinstvo")} <span aria-hidden="true" className="text-kolo-green-700">→</span></p>
            <p className="mt-1 text-sm text-kolo-muted">{t("upis_vrsta_gazdinstvo_opis")}</p>
          </Kartica>
        </div>
      </Stranica>
    );
  }

  const [upisanoIme, korisnik] = await Promise.all([
    imeNaloga(session.user.id),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { telefon: true, location: true } }),
  ]);

  return (
    <Stranica>
      <NaslovStranice
        nazad={{ href: "/postani-pokrovitelj/upis", oznaka: t("upis_naslov") }}
        naslov={vrsta === "GAZDINSTVO" ? t("upis_vrsta_gazdinstvo") : t("upis_vrsta_firma")}
      />
      <UpisForma vrsta={vrsta} upisanoIme={upisanoIme} telefon={korisnik?.telefon ?? null} pocetnaDrzava={drzavaDavaoca(drzavaMesta(korisnik?.location))} />
    </Stranica>
  );
}
