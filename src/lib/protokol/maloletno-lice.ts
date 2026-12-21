/**
 * Gašenje naloga koji je otvorilo maloletno lice (Pravilnik o KOLO sistemu čl. 52;
 * Uslovi korišćenja čl. 7 st. 2; set 5.3.6).
 *
 * KOLO je samo za punoletne. Uzrast se ne proverava; kada Fondacija utvrdi da je
 * nalog otvorilo maloletno lice, nalog se gasi. Status time prestaje i nastupaju
 * posledice iz čl. 33 — isti koraci kao pri istupanju (`gasenje-naloga.ts`,
 * `izlaz-naloga.ts`). Razlike prema istupanju i isključenju:
 *  - to NIJE isključenje: adresa se briše, pa lice može otvoriti nalog kada postane
 *    punoletno (čl. 52 st. 3);
 *  - ime, mesto i broj se uz negativan zapis NE čuvaju (čl. 33 st. 7 važi samo za
 *    istupanje i isključenje);
 *  - POEN se ne prenosi nikome: zapis se poništava uz protivzapis Protokola.
 *
 * Jedini ulaz je odluka Fondacije za pojedinačan nalog (admin ruta
 * `/api/admin/korisnici/[id]/maloletno-lice`), uz obrazloženje na adresu naloga.
 * Zatečeni nalozi maloletnih korisnika nisu ugašeni nego su postali obični nalozi
 * (čl. 52 st. 4; migracija `20261219120000_zateceni_maloletni_nalozi`).
 */
import { prisma } from "@/lib/prisma";
import { UserStatus } from "@/generated/prisma/client";
import { logAdminAkcija } from "@/lib/audit";
import { jeSuperadmin } from "@/lib/dozvole";
import { emailLayout, posaljiEmailRaw } from "@/lib/email";
import { prevedi } from "@/lib/prevod-servera";
import {
  obrisiOpisePrepisaPriGasenju,
  otpisiZrnoPriGasenju,
  ponistiPrimljenePotvrdePriGasenju,
  ponistiZapisPoenaPriGasenju,
  pseudonimizujIUgasiNalog,
  ukloniOglasePriGasenju,
} from "./gasenje-naloga";


/** Adresa Fondacije za prigovor koji se ne podnosi putem Platforme (Uslovi čl. 3 st. 2). */
const ADRESA_FONDACIJE = "kontakt@ekolo.rs";

export class MaloletnoLiceGreska extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
    this.name = "MaloletnoLiceGreska";
  }
}

export type IshodGasenjaMaloletnog = {
  /** Pseudonim koji je nalog nosio do gašenja. */
  pseudonim: string;
  /** Da li je obrazloženje otišlo na adresu naloga; `null` kad se ne šalje. */
  obrazlozenjePoslato: boolean | null;
};

/** Obrazloženje na adresu naloga (Uslovi čl. 7 st. 2). Ne baca; vraća da li je poslato. */
async function posaljiObrazlozenje(
  email: string,
  pseudonim: string,
  jezik: string | null,
  obrazlozenje: string | null,
): Promise<boolean> {
  try {
    const naslov = prevedi(jezik, "mejl.maloletno_lice_naslov", null, "Nalog je ugašen");
    const html = emailLayout({
      naslov,
      pozdrav: pseudonim,
      telo: [
        prevedi(
          jezik,
          "mejl.maloletno_lice_razlog",
          null,
          "Tvoj nalog na KOLU je ugašen, jer je Fondacija utvrdila da ga je otvorilo maloletno lice. Nalog može imati samo punoletno lice (Uslovi korišćenja, član 7 stav 2).",
        ),
        ...(obrazlozenje
          ? [
              prevedi(
                jezik,
                "mejl.maloletno_lice_obrazlozenje",
                { tekst: obrazlozenje },
                `Obrazloženje Fondacije: ${obrazlozenje}`,
              ),
            ]
          : []),
        prevedi(
          jezik,
          "mejl.maloletno_lice_ponovo",
          null,
          "Ovo nije isključenje: nalog možeš da otvoriš kada navršiš 18 godina.",
        ),
        prevedi(
          jezik,
          "mejl.maloletno_lice_prigovor",
          { adresa: ADRESA_FONDACIJE },
          `Na ovu odluku možeš da podneseš prigovor Fondaciji, na adresu ${ADRESA_FONDACIJE}.`,
        ),
      ],
      jezik,
    });
    return await posaljiEmailRaw(email, `${naslov} — KOLO`, html, "maloletno-lice");
  } catch (e) {
    console.error("[maloletno-lice] obrazloženje nije poslato", e);
    return false;
  }
}

/**
 * Gasi nalog za koji je utvrđeno da ga je otvorilo maloletno lice. Adresa naloga se
 * čita PRE gašenja (briše se), a obrazloženje se šalje tek kad je gašenje uspelo.
 */
export async function ugasiNalogMaloletnogLica(
  userId: string,
  opcije: { adminId: string; obrazlozenje: string },
): Promise<IshodGasenjaMaloletnog> {
  const nalog = await prisma.user.findUnique({
    where: { id: userId },
    select: { pseudonim: true, email: true, jezik: true, admin: true, status: true, deaktiviranAt: true },
  });
  if (!nalog) throw new MaloletnoLiceGreska("Nalog nije pronađen.", 404);
  if (jeSuperadmin(nalog)) throw new MaloletnoLiceGreska("Nalog administratora se ovim putem ne gasi.", 400);
  if (nalog.status === UserStatus.EXCLUDED || nalog.deaktiviranAt) {
    throw new MaloletnoLiceGreska("Status ovog naloga je već prestao.", 409);
  }

  // Posledice prestanka statusa (Pravilnik čl. 33), istim koracima kao istupanje.
  await otpisiZrnoPriGasenju(userId);
  await ponistiPrimljenePotvrdePriGasenju(userId);
  // POEN se ne prenosi nikome: zapis se poništava uz protivzapis Protokola.
  await ponistiZapisPoenaPriGasenju(userId);
  await ukloniOglasePriGasenju(userId);
  await obrisiOpisePrepisaPriGasenju(userId);
  // Ime, mesto i broj se uz negativan zapis ne čuvaju (čl. 52 st. 3).
  await pseudonimizujIUgasiNalog(userId, { negativanZapis: null });

  const obrazlozenjePoslato = nalog.email
    ? await posaljiObrazlozenje(nalog.email, nalog.pseudonim, nalog.jezik, opcije.obrazlozenje)
    : null;

  await logAdminAkcija(opcije.adminId, "NALOG_MALOLETNOG_LICA_UGASEN", userId, `${nalog.pseudonim} — ${opcije.obrazlozenje}`);

  return { pseudonim: nalog.pseudonim, obrazlozenjePoslato };
}
