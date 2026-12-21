/**
 * Brisanje slobodnog teksta, dokaza i opisa pri prestanku statusa — sprovodi
 * `prestanak-sadrzaja-pravila.ts` (Politika čl. 37 st. 2; Pravilnik čl. 55 st. 2).
 *
 * Briše se:
 *  - operativni doprinos: plan izvršenja, snimljena izjava, opis i dokaz o izvršenju,
 *    uključujući fotografiju u skladištu; brojčani podaci ostaju pod pseudonimom
 *    (Politika čl. 30 st. 5);
 *  - opis i drugi slobodan tekst prigovora, prijava oglasa i prijava razmene (i
 *    izjašnjenje druge strane koje je ovaj nalog dao); odluka i njeno dejstvo
 *    ostaju pod pseudonimom (Politika čl. 32 st. 7);
 *  - prijava greške u celini (Politika čl. 32 st. 7);
 *  - praćene kategorije oglasa;
 *  - opis zapisa koji sadrži podatak o ličnosti (Pravilnik čl. 55 st. 2; Politika
 *    čl. 29 st. 3) — iznos, strane, vreme i vrsta zapisa se ne menjaju.
 *
 * Zove se u ISTOJ transakciji sa pseudonimizacijom naloga; fotografije sa R2 briše
 * pozivalac posle nje (best-effort, ne sme da obori prestanak).
 */
import { Prisma } from "@/generated/prisma/client";
import { TIPOVI_OPISA_SA_PODATKOM_O_LICNOSTI } from "@/lib/prestanak-sadrzaja-pravila";

type Tx = Prisma.TransactionClient;

export type ObrisanSadrzaj = {
  /** Javni URL-ovi fotografija dokaza koje pozivalac briše sa R2 posle transakcije. */
  slike: string[];
};

export async function obrisiSadrzajPriPrestanku(
  tx: Tx,
  userId: string,
  walletId: string | null,
): Promise<ObrisanSadrzaj> {
  // 1. Operativni doprinos (Politika čl. 30 st. 5). Od 19.12.2026 (krug 4 doktrine u aktima,
  // Akti I br. 128) briše se i snimljena izjava: čuvala se kao dokaz pravne prirode doprinosa.
  await tx.oglasPrijava.updateMany({
    where: { userId, OR: [{ planIzvrsenja: { not: null } }, { izjavaTekst: { not: null } }] },
    data: { planIzvrsenja: null, izjavaTekst: null },
  });
  const evidencije = await tx.oglasEvidencija.findMany({
    where: { userId, dokaz: { not: null } },
    select: { dokaz: true },
  });
  await tx.oglasEvidencija.updateMany({
    where: { userId },
    data: { dokaz: null, description: "" },
  });

  // 2. Prigovori, prijave oglasa i prijave razmene (Politika čl. 32 st. 7).
  await tx.prigovorNaOdluku.updateMany({ where: { userId }, data: { opis: "" } });
  await tx.prijavaOglasa.updateMany({ where: { prijaviocId: userId }, data: { opis: null } });
  await tx.prijavaRazmene.updateMany({ where: { prijaviocId: userId }, data: { opis: "" } });
  await tx.prijavaRazmene.updateMany({
    where: { protivId: userId, odgovorProtiv: { not: null } },
    data: { odgovorProtiv: null },
  });

  // 3. Prijava greške se briše u celini.
  await tx.bug.deleteMany({ where: { userId } });

  // 4. Praćene kategorije oglasa (dobrovoljno uneti podaci).
  await tx.followedCategory.deleteMany({ where: { userId } });

  // 5. Opis zapisa koji sadrži podatak o ličnosti (Pravilnik čl. 55 st. 2).
  if (walletId) {
    await tx.transaction.updateMany({
      where: {
        type: { in: [...TIPOVI_OPISA_SA_PODATKOM_O_LICNOSTI] },
        OR: [{ fromWalletId: walletId }, { toWalletId: walletId }],
      },
      data: { description: null, opisKljuc: null, opisParametri: Prisma.DbNull },
    });
  }

  return { slike: evidencije.map((e) => e.dokaz).filter((d): d is string => !!d) };
}
