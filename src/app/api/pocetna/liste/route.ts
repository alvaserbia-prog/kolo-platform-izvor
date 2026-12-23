import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { greska } from "@/lib/greska-api";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { USLOV_RAZMENE, jeRazmenaVaucerom, straneVidiKandidat } from "@/lib/razmena-brojac-pravila";
import { ljudiZaKartice } from "@/lib/protokol/sistem-ljudi";
import { PO_UCITAVANJU } from "@/lib/sistem-kartice-pravila";
import { idZapisaRazmenaVaucerom } from "@/lib/protokol/razmene-vaucerom";
import { uslovZapisaProtokola, opisZapisaProtokola, VEZA_PROGRAMA } from "@/lib/protokol/program-prikaz";

/**
 * Spiskovi ispod kartica na `/sistem` — ljudi, razmene, zapisi Protokola, svi zapisi. (Ime
 * rute je iz vremena kad su kartice stajale na početnoj; interni identifikator se ne menja.)
 *
 * Zašto ruta a ne SSR: kartica se otvara dodirom, pa se i podaci dižu tek tada — zatvorena
 * kartica ne sme da košta nijedan upit.
 *
 * 🔴 Vidljivost se sprovodi OVDE, ne samo u prikazu. Pseudonim u evidenciji doprinosa vidi
 * samo onaj ko je u Kolu (Pravilnik čl. 56, Politika čl. 11), pa se kandidatu strane
 * maskiraju na serveru (`null`), a spisak ljudi mu se ne šalje uopšte. Gost ne dobija ništa.
 */

export async function GET(req: Request) {
  const session = await sesija();
  if (!session) return await greska("Unauthorized", 401);

  const upit = new URL(req.url).searchParams;
  const sekcija = upit.get("sekcija");
  const verified = session.user.verified;

  // Četiri kartice o ljudima čitaju isti spisak; redosled bira ekran (`sistem-kartice-pravila.ts`).
  if (sekcija === "ljudi") {
    return NextResponse.json({ ljudi: verified ? await ljudiZaKartice() : [] });
  }

  if (sekcija !== "razmene" && sekcija !== "protokol" && sekcija !== "svi") {
    return await greska("Nepoznata sekcija.", 400);
  }

  const sirovOd = Number(upit.get("od") ?? "0");
  const od = Number.isInteger(sirovOd) && sirovOd > 0 ? Math.min(sirovOd, 100_000) : 0;

  const zapisi = await prisma.transaction.findMany({
    where:
      sekcija === "razmene"
        ? {
            // Prepisi i uzeti vaučeri (odluka vlasnika 07.12.2026), isto kao `/sistem`.
            OR: [{ ...USLOV_RAZMENE }, { id: { in: await idZapisaRazmenaVaucerom(od + PO_UCITAVANJU) } }],
          }
        : {
            // Zapisi Protokola = sve što nije prepis između korisnika.
            // 🔴 Zapis socijalnog programa ulazi samo verifikovanom posmatraču
            // (Pravilnik o programima podrške čl. 20 st. 1–2, set 4.6.7). Uslov je
            // ISTI onaj koji koristi `/api/javno/feed`, ne njegova
            // kopija — razlaz dva takva upita je već jednom proizveo kvar.
            // Osnov po kome je pravo ostvareno se ne prikazuje nikome (čl. 20 st. 3).
            // „Svi zapisi" (odluka vlasnika 23.12.2026): isto to i svi prepisi između korisnika.
            OR: [uslovZapisaProtokola(verified), ...(sekcija === "svi" ? [{ type: "TRANSFER" as const }] : [])],
          },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: od,
    take: PO_UCITAVANJU + 1,
    include: {
      ...VEZA_PROGRAMA,
      fromWallet: { include: { user: { select: { id: true, pseudonim: true } } } },
      toWallet: { include: { user: { select: { id: true, pseudonim: true } } } },
    },
  });

  /**
   * Strana u zapisu. Zapis Protokola nema korisnika i njegovo ime se NE krije —
   * bez njega bi red glasio „— → —". Kandidatu Kola korisnik se imenuje samo uz
   * zapis razmene (Pravilnik čl. 56 st. 2; set 5.3.2, O4).
   */
  const strana = (korisnik: { id: string; pseudonim: string } | null | undefined, razmena: boolean) => {
    if (!korisnik) return { id: null, pseudonim: "Protokol" };
    if (!verified && !razmena) return { id: null, pseudonim: null };
    return { id: korisnik.id, pseudonim: korisnik.pseudonim };
  };

  const locale = await getLocale();
  return NextResponse.json({
    imaJos: zapisi.length > PO_UCITAVANJU,
    stavke: zapisi.slice(0, PO_UCITAVANJU).map((t) => {
      const razmena = straneVidiKandidat(t.type, !!t.fromWallet?.user, !!t.toWallet?.user);
      const salje = strana(t.fromWallet?.user, razmena);
      const prima = strana(t.toWallet?.user, razmena);
      return {
        id: t.id,
        amount: t.amount,
        type: t.type,
        // Naziv socijalnog programa se sklapa pri čitanju, za verifikovanog.
        // Opis prepisa između korisnika (napomena) ostaje među njima — isto kao `/api/javno/feed`.
        description: t.type === "TRANSFER" ? null : opisZapisaProtokola(locale, t, verified),
        createdAt: t.createdAt.toISOString(),
        fromPseudonim: salje.pseudonim,
        fromId: salje.id,
        toPseudonim: prima.pseudonim,
        toId: prima.id,
        vaucer: sekcija === "razmene" && jeRazmenaVaucerom(t.type),
      };
    }),
  });
}
