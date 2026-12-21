import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { gdePseudonim } from "@/lib/pseudonim";
import { smeDaSalje } from "@/lib/protokol/doprinos-sadrzaju";
import { jeNadoknada, iznosNadoknade } from "@/lib/protokol/nadoknada";
import { izvrsiPrepis, PrepisGreska } from "@/lib/protokol/prepis";
import { javiRazmenuSaGostom } from "@/lib/protokol/verifikacija-service";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);

  let body: { pseudonim?: string; amount?: unknown; description?: string };
  try {
    body = await req.json();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }
  const { pseudonim, amount, description } = body;

  // Validacija ulaza
  if (!pseudonim || !amount) {
    return await greska("Primalac i iznos su obavezni.", 400);
  }
  const iznos = Math.floor(Number(amount));
  if (!Number.isInteger(iznos) || iznos <= 0) {
    return await greska("Iznos mora biti pozitivan ceo broj.", 400);
  }

  // Pronađi primaoca
  // Pseudonim se traži bez obzira na veličinu slova — ko ukuca `marko` misli na
  // `Marko`, a drugog `marko` po jedinstvenosti ne može ni biti.
  const primalac = await prisma.user.findFirst({
    where: gdePseudonim(pseudonim),
    include: { wallet: true },
  });
  if (!primalac) {
    return await greska("Korisnik sa tim nadimkom ne postoji.", 404);
  }
  if (primalac.id === session.user.id) {
    return await greska("Ne možete prepisati POEN samom sebi.", 400);
  }
  if (!primalac.wallet) {
    return await greska("Primalac nema zapis u Protokolu.", 500);
  }

  // Pronađi pošiljaoca
  const posiljac = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { wallet: true },
  });
  if (!posiljac?.wallet) {
    return await greska("Nemaš zapis u Protokolu.", 500);
  }
  // Neverifikovani korisnik u ažuriranju evidencije učestvuje ISKLJUČIVO kao
  // primalac (Pravilnik 4.1.1 čl. 28 st. 2). Uslov se vezuje za tip naloga, ne za
  // indeks stvarnosti: ko je jednom verifikovan sme da prepisuje POEN i ako mu indeks
  // kasnije padne. Čita se iz baze, ne iz sesije — token se osvežava sa zakašnjenjem,
  // pa bi tek verifikovan korisnik još neko vreme bio odbijan.
  if (!smeDaSalje(posiljac.tipKorisnika)) {
    return await greska(
      "Dok si nov član, POEN može da se prepisuje u tvoj zapis. Prepis u tuđi zapis otvara se po potvrdi.",
      403,
    );
  }
  // Nadoknada (negativan zapis po čl. 36 Pravilnika o dokazu stvarnosti) ne
  // sprečava razmenu dobara, ali POEN-i koji pristignu prvo popunjavaju
  // nadoknadu — dok zapis ne pređe nulu nema čime da se prepisuje drugome.
  if (jeNadoknada(posiljac.wallet.balance)) {
    return await greska(
      `Na tvom zapisu stoji nadoknada od ${iznosNadoknade(posiljac.wallet.balance)} POENA. ` +
        `POENI koji ti pristignu prvo je popunjavaju; prepis u tuđi zapis je moguć tek kad zapis pređe nulu. ` +
        `Razmena dobara ti nije ograničena.`,
      400
    );
  }
  if (posiljac.wallet.balance < iznos) {
    return await greska(`Nemaš dovoljno POENA. Stanje: ${posiljac.wallet.balance}.`, 400);
  }

  // Ažuriranje evidencije 1:1 — bez posrednika, bez provizije; nije prenos monetarne
  // vrednosti (Pravilnik čl. 20 st. 2). Sam posao živi u `izvrsiPrepis`.
  try {
    await izvrsiPrepis(
      { id: posiljac.id, pseudonim: posiljac.pseudonim, walletId: posiljac.wallet.id },
      { id: primalac.id, pseudonim: primalac.pseudonim, walletId: primalac.wallet!.id },
      iznos,
      description
    );
  } catch (e) {
    if (e instanceof PrepisGreska) return await greska("Nemaš dovoljno POENA.", 400);
    throw e;
  }

  // Razmena člana Kola i gosta Kola: član Kola dobija obaveštenje da gosta može da
  // potvrdi (dokaz stvarnosti čl. 5). Van transakcije prepisa i ne baca; ne potvrđuje ništa.
  await javiRazmenuSaGostom(posiljac.id, primalac.id, iznos);

  return NextResponse.json({ ok: true });
}
