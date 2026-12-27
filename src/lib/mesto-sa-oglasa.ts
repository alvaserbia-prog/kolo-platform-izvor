import { prisma } from "@/lib/prisma";
import { razresiMesto } from "@/lib/naselje";

/**
 * Nalog bez mesta dobija glavno mesto svog oglasa (odluka vlasnika 27.12.2026). Tiče se
 * samo zatečenih naloga: nov nalog bez mesta ne može da nastane. Pijaca je van `AppShell`-a,
 * pa oglas može da objavi i ko ekran `MestoPotrebno` nije video.
 *
 * 🔴 Upisuje se samo prazno mesto; ono što je čovek sam upisao se ne menja. Ne baca: oglas
 * je već sačuvan. Zatečene oglase je prenela migracija `20261227120000_mesto_sa_oglasa`.
 */
export async function upisiMestoSaOglasa(userId: string, mestoOglasa: string | null): Promise<void> {
  const mesto = razresiMesto(mestoOglasa);
  if (!mesto) return;
  try {
    await prisma.user.updateMany({
      where: { id: userId, OR: [{ location: null }, { location: "" }] },
      data: { location: mesto },
    });
  } catch (e) {
    console.error("[mesto sa oglasa]", e);
  }
}
