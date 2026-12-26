import { oznakaSlike } from "@/lib/slika-oglasa-pravila";
import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeAdmin } from "@/lib/dozvole";
import { DomacaHranaGreska, naPutuDoTriOglasa, obeleziDomacuHranu, oglasiDomaceHrane, oglasiHraneBezOznake, skloniSaSpiskaHrane } from "@/lib/protokol/domaca-hrana";

const ODOBRENIH = 100;

/** GET — proizvođači domaće hrane na pregledu, sa oglasima, ljudi na putu do tri oglasa i poslednji odobreni. */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const izbor = {
    id: true, userId: true, podnetoAt: true, odlucenoAt: true, mesto: true,
    user: { select: { id: true, pseudonim: true } },
  } as const;
  const [naPregledu, odobreni, oglasivaci, naPutu] = await Promise.all([
    prisma.proizvodjacHrane.findMany({ where: { status: "NA_PREGLEDU" }, orderBy: { podnetoAt: "asc" }, select: izbor }),
    prisma.proizvodjacHrane.findMany({ where: { status: "ODOBREN" }, orderBy: { odlucenoAt: "desc" }, take: ODOBRENIH, select: izbor }),
    oglasiHraneBezOznake(),
    naPutuDoTriOglasa(),
  ]);
  return NextResponse.json({
    oglasivaci,
    naPutu,
    naPregledu: await Promise.all(
      naPregledu.map(async (p) => ({
        id: p.id, korisnik: p.user, podnetoAt: p.podnetoAt.toISOString(),
        oglasi: (await oglasiDomaceHrane(p.userId)).map((o) => ({ id: o.id, title: o.title, opis: o.description, location: o.location, oznakaSlike: oznakaSlike(o.images[0]) })),
      })),
    ),
    odobreni: odobreni.map((p) => ({ id: p.id, korisnik: p.user, mesto: p.mesto, odlucenoAt: p.odlucenoAt?.toISOString() ?? null })),
  });
}

/**
 * POST { oglasi: string[], nije?: true } — Fondacija označava oglase hrane kao domaću hranu i javlja
 * oglašivaču, a uz `nije` ih samo sklanja sa spiska.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { admin: true } });
  if (!jeAdmin(me)) return await greska("Nemaš pristup ovome.", 403);
  const b = await req.json().catch(() => ({}));
  try {
    if (b?.nije === true) return NextResponse.json({ sklonjeno: await skloniSaSpiskaHrane(session.user.id, b?.oglasi) });
    return NextResponse.json({ obelezeno: await obeleziDomacuHranu(session.user.id, b?.oglasi) });
  } catch (e) {
    if (e instanceof DomacaHranaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
