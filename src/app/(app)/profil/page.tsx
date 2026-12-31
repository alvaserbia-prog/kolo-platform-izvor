import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProfilKlijent from "./ProfilKlijent";
import Stranica from "@/components/ui/Stranica";
import { getTranslations } from "next-intl/server";
import { prikazStatusa } from "@/lib/status-prikaz";
import { ponudaMestaGazdinstva, stanjeDomaceHrane } from "@/lib/protokol/domaca-hrana";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("profil");
  return { title: t("naslov") };
}

export default async function ProfilPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { wallet: true, podaci: true, praceneKategorije: { select: { category: true } } },
  });
  if (!user) redirect("/login");

  // Status učesnika (set 4.8.2) — izvodi ga jezgro; ekran ga samo crta.
  const [prikaz, hrana] = await Promise.all([prikazStatusa(user.id), stanjeDomaceHrane(user.id)]);
  const ponudaMesta = hrana?.status === "ODOBREN" && !hrana.mesto ? await ponudaMestaGazdinstva(user.id) : null;

  return (
    <Stranica>
    <ProfilKlijent
      praceneKategorije={user.praceneKategorije.map((p) => p.category)}
      status={prikaz?.status ?? null}
      zrno={prikaz?.zrno ?? null}
      domacaHrana={
        hrana?.status === "ODOBREN"
          ? {
              mesto: hrana.mesto ?? null,
              adresa: hrana.adresa ?? null,
              tacka: hrana.adresa && hrana.lat != null && hrana.lng != null ? { lat: hrana.lat, lng: hrana.lng } : null,
              ponuda: ponudaMesta && { mesto: ponudaMesta.mesto, adresa: ponudaMesta.adresa },
            }
          : null
      }
      user={{
        id: user.id,
        pseudonim: user.pseudonim,
        verified: user.verified,
        verifiedAt: user.verifiedAt?.toISOString() ?? null,
        pseudonimChangedAt: user.pseudonimChangedAt?.toISOString() ?? null,
        balance: user.wallet?.balance ?? 0,
        createdAt: user.createdAt.toISOString(),
        location: user.location ?? null,
        telefon: user.telefon ?? null,
        punoIme: user.podaci?.punoIme ?? null,
        imePotvrdjeno: !!user.podaci?.imePotvrdjenoAt,
        opis: user.podaci?.opis ?? null,
        avatar: user.avatar ?? null,
        prikaziOpis: user.podaci?.prikaziOpis ?? false,
        prikaziPunoIme: user.podaci?.prikaziPunoIme ?? false,
        prikaziTelefon: user.podaci?.prikaziTelefon ?? false,
        prikaziBilans: user.podaci?.prikaziBilans ?? true,
        prikaziZrno: user.podaci?.prikaziZrno ?? true,
        prikaziOglase: user.podaci?.prikaziOglase ?? true,
        emailObavestenja: user.emailObavestenja,
      }}
    />
    </Stranica>
  );
}

