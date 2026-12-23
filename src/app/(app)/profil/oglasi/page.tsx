import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { stanjeDomaceHrane } from "@/lib/protokol/domaca-hrana";
import MojiOglasiKlijent from "./MojiOglasiKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("profil");
  return { title: t("naslov") };
}

export default async function MojiOglasiPage({
  searchParams,
}: {
  searchParams: Promise<{ provera?: string | string[] }>;
}) {
  const session = await getServerSession(authOptions);
  const sp = await searchParams;
  // `?provera=1` iz pitanja „Da li tvoji oglasi još važe?" (podsetnici, 29.11.2026).
  const provera = (Array.isArray(sp.provera) ? sp.provera[0] : sp.provera) === "1";
  if (!session) redirect("/login");

  const listings = await prisma.marketplaceListing.findMany({
    where: { sellerId: session.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true,
      cenaTip: true, price: true, cenaDo: true, category: true,
      status: true, images: true, createdAt: true, razmenjenoAt: true,
      uklonjenRazlog: true,
    },
  });

  const hrana = await stanjeDomaceHrane(session.user.id);

  return (
    <MojiOglasiKlijent
      domacaHrana={hrana && { status: hrana.status, razlog: hrana.razlog ?? null, imaMesto: !!hrana.mesto, n: hrana.n }}
      provera={provera}
      listings={listings.map((l) => ({
        id: l.id,
        title: l.title,
        cenaTip: l.cenaTip,
        price: l.price,
        cenaDo: l.cenaDo,
        category: l.category,
        status: l.status,
        slike: l.images.length,
        createdAt: l.createdAt.toISOString(),
        razmenjenoAt: l.razmenjenoAt?.toISOString() ?? null,
        uklonjenRazlog: l.uklonjenRazlog,
      }))}
    />
  );
}
