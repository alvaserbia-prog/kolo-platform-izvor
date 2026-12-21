import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { oznaciAlkoholnoPiceOdFondacije } from "@/lib/protokol/doprinos-sadrzaju";

/**
 * POST /api/admin/pijaca/[id]/alkoholno-pice — Fondacija pri pregledu prvog oglasa ili
 * prijave gazdinstva označava da se oglasom nudi alkoholno piće (Uslovi čl. 19 st. 2,
 * čl. 22 st. 5; gazdinstva čl. 7 st. 1; set 5.3.3).
 *
 * Oglas OSTAJE na Pijaci: ne evidentira se doprinos za prvi oglas, ne računa se u tri
 * oglasa gazdinstva i ne nosi DOMAĆE. Za uklanjanje postoji `/ukloni`, i to samo po
 * osnovima iz Uslova čl. 22 st. 6 — sama činjenica da je reč o alkoholu nije osnov.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);

  const { id } = await params;
  const rez = await oznaciAlkoholnoPiceOdFondacije(id, session.user.id);
  if (!rez.ok) return await greska(rez.greska ?? "Označavanje nije uspelo.", 400);
  return NextResponse.json({ ok: true });
}
