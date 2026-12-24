import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { USLOV_CLANA_U_SPISKU } from "@/lib/clanovi-spisak";
import { USLOV_RAZMENE } from "@/lib/razmena-brojac-pravila";
import { IZBOR_STATUSA, statusUcesnika } from "@/lib/protokol/status";
import { grubaStarost } from "@/lib/profil-aktivnost-pravila";
import { koordinateZaMesto, udaljenostKm } from "@/lib/udaljenost";
import { redPoPoseti, type KorisnikUSpisku } from "@/lib/korisnici-spisak-pravila";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Stranica from "@/components/ui/Stranica";
import ZakljucanModul from "@/components/ui/ZakljucanModul";
import KorisniciKlijent from "./KorisniciKlijent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("korisnici");
  return { title: `${t("naslov")} — KOLO`, robots: { index: false } };
}

/**
 * Korisnici — samo spisak ljudi, bez brojki sistema (odluka vlasnika 21.12.2026).
 * 🔴 Spisak čita samo ko je u Kolu (Uslovi čl. 16 st. 3 i 4); kandidatu server ne šalje ništa.
 */
export default async function KorisniciPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const t = await getTranslations("korisnici");

  if (!session.user.verified) {
    return (
      <Stranica>
        <NaslovStranice naslov={t("naslov")} />
        <ZakljucanModul poruka={t("zakljucano")} />
      </Stranica>
    );
  }

  const [ja, korisnici, poslato, primljeno, posete] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { location: true } }),
    prisma.user.findMany({
      where: USLOV_CLANA_U_SPISKU,
      select: {
        id: true,
        pseudonim: true,
        avatar: true,
        location: true,
        createdAt: true,
        ...IZBOR_STATUSA,
        podaci: { select: { prikaziLokaciju: true } },
        wallet: { select: { id: true, balance: true } },
        listings: { where: { status: "ACTIVE" }, select: { id: true }, take: 1 },
      },
    }),
    // Isti uslov kao broj razmena na profilu, da jedan čovek nema dva broja.
    prisma.transaction.groupBy({ by: ["fromWalletId"], where: USLOV_RAZMENE, _count: { _all: true } }),
    prisma.transaction.groupBy({ by: ["toWalletId"], where: USLOV_RAZMENE, _count: { _all: true } }),
    prisma.aktivnostLog.groupBy({ by: ["userId"], _max: { createdAt: true } }),
  ]);

  const razmene = new Map<string, number>();
  const dodaj = (id: string | null, n: number) => id && razmene.set(id, (razmene.get(id) ?? 0) + n);
  for (const r of poslato) dodaj(r.fromWalletId, r._count._all);
  for (const r of primljeno) dodaj(r.toWalletId, r._count._all);
  const uSpisku = new Set(korisnici.map((k) => k.id));
  const poseta = new Map(posete.flatMap((p) => (p._max.createdAt && uSpisku.has(p.userId) ? [[p.userId, p._max.createdAt] as const] : [])));
  const redPosete = redPoPoseti(poseta);
  const mojeMesto = koordinateZaMesto(ja?.location);

  const spisak: KorisnikUSpisku[] = korisnici.map((k) => {
    // 🔴 Sakriveno mesto ne izlazi sa servera ni kao naziv ni kao udaljenost. Ko podešavanja
    // nije dirao nema red u `podaci`, a prekidač na njegovom profilu stoji uključen.
    const mesto = k.podaci?.prikaziLokaciju === false ? null : k.location;
    const tacka = mojeMesto ? koordinateZaMesto(mesto) : null;
    const vidjen = poseta.get(k.id);
    return {
      id: k.id,
      pseudonim: k.pseudonim,
      avatar: k.avatar,
      status: statusUcesnika(k),
      mesto,
      km: mojeMesto && tacka ? Math.round(udaljenostKm(mojeMesto, tacka)) : null,
      poen: k.wallet?.balance ?? 0,
      razmena: k.wallet ? (razmene.get(k.wallet.id) ?? 0) : 0,
      // Samo grubo vreme (Politika čl. 9 st. 2).
      vidjen: vidjen ? grubaStarost(vidjen) : null,
      redPosete: redPosete.get(k.id) ?? null,
      imaOglas: k.listings.length > 0,
      createdAt: k.createdAt.toISOString(),
    };
  });

  return (
    <Stranica>
      <NaslovStranice naslov={t("naslov")} />
      <KorisniciKlijent spisak={spisak} znaSeMojeMesto={mojeMesto !== null} />
    </Stranica>
  );
}
