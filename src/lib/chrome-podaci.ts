import { prisma } from "@/lib/prisma";
import { jeAdmin, jeSuperadmin, mozeNadzor, type KorisnikDozvole } from "@/lib/dozvole";
import { brojeviCekanjaAdmina, zbirCekanja } from "@/lib/admin-cekanje";
import { brojVerifikacijaZaNadzor } from "@/lib/protokol/nadzor-service";
import { usloviSobeOdraslih } from "@/lib/protokol/pricaonica";
import { brojZakasnelihPoziva } from "@/lib/protokol/zahtev-razgovor";

/**
 * Zajednička logika za podatke „chrome"-a (Header + Sidebar badge-evi).
 *
 * Izvučeno iz `/api/dnevni-brojevi` i `/api/nadzor` da bi se isti račun delio sa
 * konsolidovanim `/api/me` endpointom (jedan zahtev za ceo chrome umesto 6).
 */

export interface DnevniBrojevi {
  pocetna: number;
  novcanik: number;
  pijaca: number;
  adminCekanje: number;
  /**
   * Crveni krug (odluka vlasnika, 24.10.2026): zahtevi sa spiska za poziv čiji je
   * rok prošao bez otvaranja. `hitnoPozivi` uz „Potvrde" — redovi koje posmatrač
   * sme da vidi (član Kola; radi potvrde samo čuvar); `hitnoAdmin` uz „Admin" — svi.
   * Žuti krug ostaje za ono što je novo; crveno znači samo „rok je prošao".
   */
  hitnoPozivi: number;
  hitnoAdmin: number;
}

/**
 * Badge uz „Početna" — šta je novo na tom ekranu od poslednjeg otvaranja.
 *
 * Ekran nosi Pričaonicu i Vesti Fondacije, pa se broji tačno to što se na njemu
 * vidi. Brojanje šire od vidljivog dalo bi badge koji se ne može spustiti —
 * otvoriš ekran, a poruke koja ga je podigla nema.
 *
 * Uklonjene poruke (Uslovi čl. 29 st. 2) i sopstvene poruke se ne broje.
 */
async function brojNovoNaPocetnoj(userId: string, od: Date): Promise<number> {
  // Isti uslov koji sprovode i ruta i ekran (`protokol/pricaonica.ts`).
  const uslovi = usloviSobeOdraslih(userId, { bezSvojih: true });
  const [chatNove, blogNove] = await Promise.all([
    prisma.chatMessage.count({ where: { ...uslovi, createdAt: { gt: od } } }),
    prisma.blogPost.count({ where: { publishedAt: { gt: od } } }),
  ]);
  return chatNove + blogNove;
}

/** Badge brojevi uz sidebar linkove + admin „na čekanju". */
export async function izracunajDnevniBrojeve(
  userId: string,
  korisnik: KorisnikDozvole,
): Promise<DnevniBrojevi> {
  const danas = new Date();
  danas.setHours(0, 0, 0, 0);

  // "Viđeno" vremena: badge broji samo ono što je stiglo POSLE poslednjeg
  // otvaranja taba. Ako tab još nije otvaran (null), pada na ponoć ("novo danas").
  const meUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      vidjenoNovcanikAt: true,
      vidjenoPijacaAt: true,
      vidjenoPocetnaAt: true,
    },
  });
  const odNovcanik = meUser?.vidjenoNovcanikAt ?? danas;
  const odPijaca = meUser?.vidjenoPijacaAt ?? danas;
  const odPocetna = meUser?.vidjenoPocetnaAt ?? danas;

  // "Novo od poslednje posete" — informativni brojači uz linkove
  const [wallet, pijaca, pocetna] = await Promise.all([
    prisma.wallet.findUnique({ where: { userId }, select: { id: true } }),
    prisma.marketplaceListing.count({ where: { createdAt: { gt: odPijaca } } }),
    brojNovoNaPocetnoj(userId, odPocetna),
  ]);

  const novcanik = wallet
    ? await prisma.transaction.count({ where: { toWalletId: wallet.id, createdAt: { gt: odNovcanik } } })
    : 0;

  // Akcioni badge za admina: zbir stavki "na čekanju" koje traže admin radnju —
  // isti račun kao brojevi u samom panelu (`admin-cekanje.ts`), pa se slažu.
  const adminCekanje = jeAdmin(korisnik)
    ? zbirCekanja(await brojeviCekanjaAdmina(jeSuperadmin(korisnik)))
    : 0;

  const [hitnoPozivi, hitnoAdmin] = await Promise.all([
    brojZakasnelihPoziva(userId, false),
    jeAdmin(korisnik) ? brojZakasnelihPoziva(userId, true) : Promise.resolve(0),
  ]);

  return { pocetna, novcanik, pijaca, adminCekanje, hitnoPozivi, hitnoAdmin };
}

/**
 * Broj verifikacija koje čekaju nadzor — samo čuvaru Kola i osnivaču (`mozeNadzor`,
 * dokaz stvarnosti čl. 23 st. 1; set 4.8.2). Ovaj fajl ne broji naloge po statusu
 * i ne imenuje status (to radi `OznakaStatusa`).
 */
export async function izracunajNadzorBroj(
  userId: string,
  korisnik: KorisnikDozvole,
): Promise<number> {
  if (!mozeNadzor(korisnik)) return 0;
  return brojVerifikacijaZaNadzor(userId);
}
