import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dnevniPregledPrograma } from "@/lib/protokol/programi";
import { uslovZapisaProtokola, opisZapisaProtokola, VEZA_PROGRAMA } from "@/lib/protokol/program-prikaz";
import { BEZ_DECE } from "@/lib/protokol/deca";
import { straneVidiKandidat } from "@/lib/razmena-brojac-pravila";

/**
 * GET /api/javno/feed — gradirana vidljivost (Politika privatnosti čl. 11 st. 4):
 *  - gost (neprijavljen): samo agregat (ukupan broj), BEZ pojedinačnih transakcija
 *  - prijavljen neverifikovan (kandidat Kola): iznosi/vreme/tip; pseudonimi strana
 *    samo uz zapise razmena (Pravilnik čl. 56 st. 2; set 5.3.2, O4), ostalo MASKIRANO
 *  - verifikovan (indeks ≥ 10%): pun feed sa pseudonimima strana
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const prijavljen = !!session;
  const verifikovan = !!session?.user?.verified;

  const ukupno = await prisma.transaction.count();

  // Gost vidi samo agregat — pojedinačne transakcije se ne izlažu neprijavljenima.
  //
  // 🔴 Dnevni zbir po programu ide i njemu: čl. 20 st. 2 Pravilnika o programima
  // podrške kaže da se „neprijavljenim licima i kandidatima Kola
  // prikazuje isključivo dnevni zbir po programu". Do seta 4.6.7 je
  // gostu izostajao i on, pa je proverljivost evidencije za njega bila prazna.
  if (!prijavljen) {
    return NextResponse.json({
      ukupno,
      nivo: "gost",
      programi: await dnevniPregledPrograma(),
      transakcije: [],
    });
  }

  const sirovOffset = Number(req.nextUrl.searchParams.get("offset") ?? "0");
  const offset = Number.isInteger(sirovOffset) && sirovOffset > 0 ? Math.min(sirovOffset, 100_000) : 0;
  const take = 50;

  // Transakcije u kojima je bilo koja strana maloletna se NE prikazuju — ni
  // verifikovanom posmatraču, kome bi feed inače otkrio pseudonim deteta
  // (Politika privatnosti čl. 11 st. 5 t. 1; dečji prostor nije javan).
  // Zapis Protokola i zapis Kruga nemaju korisnika — njih uslov mora da propusti,
  // inače bi svaka emisija ispala iz feeda.
  const transakcije = await prisma.transaction.findMany({
    where: {
      AND: [
        { OR: [{ fromWalletId: null }, { fromWallet: { is: BEZ_DECE } }] },
        { toWallet: { is: BEZ_DECE } },
        // 🔴 Zapis socijalnog programa izlazi pojedinačno SAMO verifikovanom
        // posmatraču (programi čl. 20 st. 1–2, set 4.6.7), i uslov za to stoji na jednom
        // mestu — `uslovZapisaProtokola`. Isti koriste `/sistem` i
        // `/api/pocetna/liste`; prepisan, razišao bi se pri prvoj izmeni.
        //
        // 🔴 Iznos je kod dva programa invertibilan: `izracunajStariji` daje
        // 1000 + 100 × (godine − 50), pa 2.500 POEN znači tačno 65 godina, a
        // `izracunajMajke` iz jednog broja odaje koliko dece korisnica ima i
        // koliko je svako staro. To se ovim setom PRIHVATA za verifikovanog
        // posmatraču: pristanak iz čl. 6 st. 2 t. 4 izričito navodi šta se iz iznosa
        // može izvesti. Nepotvrđenom članu i gostu ostaje dnevni zbir.
        //
        // 🔴 Osnov po kome je pravo ostvareno se ne prikazuje NIKOME (čl. 20 st. 3) —
        // `VEZA_PROGRAMA` zato dovlači samo tip programa.
        uslovZapisaProtokola(verifikovan),
      ],
    },
    orderBy: { createdAt: "desc" },
    skip: offset,
    take,
    include: {
      ...VEZA_PROGRAMA,
      fromWallet: { include: { user: { select: { pseudonim: true } }, krug: { select: { name: true } } } },
      toWallet: { include: { user: { select: { pseudonim: true } }, krug: { select: { name: true } } } },
    },
  });

  // Pseudonim korisnika vidi verifikovan posmatrač, a kandidat Kola samo uz zapis
  // razmene; inače se strana koja je korisnik prikazuje kao neutralno „Korisnik"
  // (Krug/Protokol nisu pseudonimi).
  function walletLabel(w: { user?: { pseudonim: string } | null; krug?: { name: string } | null } | null, razmena: boolean) {
    if (!w) return "Protokol";
    if (w.user) return verifikovan || razmena ? w.user.pseudonim : "Korisnik";
    if (w.krug) return `[${w.krug.name}]`;
    return "Protokol";
  }

  return NextResponse.json({
    ukupno,
    nivo: verifikovan ? "verifikovan" : "neverifikovan",
    // Socijalni programi: dnevni zbir po programu umesto pojedinačnih redova.
    programi: await dnevniPregledPrograma(),
    transakcije: transakcije.map((t) => {
      const razmena = straneVidiKandidat(t.type, !!t.fromWallet?.user, !!t.toWallet?.user);
      return {
      id: t.id,
      from: walletLabel(t.fromWallet, razmena),
      to: walletLabel(t.toWallet, razmena),
      amount: t.amount,
      type: t.type,
      // Opis ide uz zapise Protokola, ne uz ažuriranja evidencije između korisnika.
      //
      // 🔴 Uslov je bio `t.fromWallet === null`, a `emitujPoen` UVEK upisuje
      // `fromWalletId = "banka-singleton"` — pa je za svaku emisiju ispadalo
      // `null` i opis nije izlazio nijedan. Zapis Protokola se prepoznaje po tome
      // što na izlaznoj strani NEMA korisnika, ne po tome što strane nema.
      //
      // Naziv socijalnog programa se sklapa pri čitanju, iz prijave, i samo za
      // verifikovanog — u samom zapisu stoji opšta oznaka „Socijalni program".
      description: t.fromWallet?.user ? null : opisZapisaProtokola(null, t, verifikovan),
      createdAt: t.createdAt.toISOString(),
      };
    }),
  });
}
