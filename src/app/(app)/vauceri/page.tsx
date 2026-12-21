import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import VauceriKlijent from "./VauceriKlijent";
import { mojiUpisi } from "@/lib/protokol/upis-pokrovitelja";
import { davaociZaposlenog } from "@/lib/protokol/pokroviteljstvo-dobrima";

export const metadata = { title: "Vaučeri — KOLO" };

/**
 * Raspodela dobara iz pokroviteljstva (nabavke Glava VII) i
 * „Moji vaučeri". 🔴 Uz broj POEN-a se nigde ne prikazuje dinarska vrednost.
 */
export default async function VauceriPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  // Mesto sa profila — referenca za „Blizu mene" i udaljenost na kartici, kao na Pijaci.
  const [ja, upisi, davaoci] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { location: true } }),
    mojiUpisi(session.user.id),
    davaociZaposlenog(session.user.id),
  ]);
  // Dugme „Očitaj vaučer“ (425, Z14) vide samo oni koji očitavaju: ko vodi odobren upis
  // pokrovitelja i zaposleni koga je pokrovitelj odredio. Ovlašćenje i dalje proverava server.
  const ocitava = upisi.some((u) => u.status === "ODOBREN" && !u.obrisanAt) || davaoci.length > 0;
  return <VauceriKlijent mojaLokacija={ja?.location ?? null} ocitava={ocitava} />;
}
