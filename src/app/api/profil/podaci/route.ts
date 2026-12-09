import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { istoIme } from "@/lib/identitet-pravila";

const TOGGLE_FIELDS = [
  "prikaziLokaciju",
  "prikaziOpis",
  "prikaziPunoIme",
  "prikaziTelefon",
  "prikaziBilans",
  "prikaziZrno",
  "prikaziRangDonacija",
  "prikaziOglase",
] as const;

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nije prijavljen.", 401);

  const body = await req.json();
  const punoIme = typeof body.punoIme === "string" ? body.punoIme.trim() : null;
  const opis = typeof body.opis === "string" ? body.opis.trim() : null;

  if (punoIme !== null && punoIme.length > 100) {
    return await greska("Ime je predugačko (max 100 znakova).", 400);
  }
  if (opis !== null && opis.length > 200) {
    return await greska("Opis je predugačak (max 200 znakova).", 400);
  }

  // 🔴 Za maloletnog korisnika ime i prezime se ne vodi (Pravilnik čl. 31 st. 7,
  // Politika čl. 24 st. 10) — ni kad ga dete samo unese na profilu.
  const nalog = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { maloletan: true },
  });
  const maloletan = nalog?.maloletan === true;
  if (maloletan && punoIme) {
    return await greska("Za maloletnog korisnika ime i prezime se ne vodi.", 403);
  }

  // Potvrđeno ime menja se samo preko Fondacije, uz nov dokument (Pravilnik čl. 31
  // st. 3; set 5.3.2, O5). Nepotvrđeno korisnik menja sam.
  if (punoIme !== null && !maloletan) {
    const sada = await prisma.userPodaci.findUnique({
      where: { userId: session.user.id },
      select: { punoIme: true, imePotvrdjenoAt: true },
    });
    if (sada?.imePotvrdjenoAt && !istoIme(sada.punoIme, punoIme)) {
      return await greska("Potvrđeno ime menja se samo preko Fondacije, uz nov dokument.", 409);
    }
  }

  const toggleUpdate: Record<string, boolean> = {};
  for (const field of TOGGLE_FIELDS) {
    if (typeof body[field] === "boolean") {
      toggleUpdate[field] = body[field];
    }
  }

  // Maloletnom nalogu se ime ne upisuje; ako je ostalo od ranije, briše se.
  const ime = maloletan ? { punoIme: null } : punoIme === null ? {} : { punoIme: punoIme === "" ? null : punoIme };
  await prisma.userPodaci.upsert({
    where: { userId: session.user.id },
    update: {
      ...ime,
      opis: opis === "" ? null : opis,
      ...toggleUpdate,
    },
    create: {
      userId: session.user.id,
      ...ime,
      opis: opis === "" ? null : opis,
    },
  });

  return NextResponse.json({ ok: true });
}
