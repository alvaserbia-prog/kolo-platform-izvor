import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { obrisiUpisNaZahtevFirme, odgovorNaGreskuUpisa } from "@/lib/protokol/upis-pokrovitelja";

// POST /api/admin/pokroviteljstvo/upisi/[id]/obrisi — brisanje upisa na zahtev firme čiji je
// upis izvršen bez njenog znanja (donacije čl. 18 st. 5): `{ razlog }`. Raskida ugovore sa
// vaučerima koji važe (čl. 35 st. 2–4, bez liste zabrane).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    await obrisiUpisNaZahtevFirme(id, session.user.id, body?.razlog);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return await odgovorNaGreskuUpisa(e);
  }
}
