import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { zabeleziStatusURegistru, odgovorNaGreskuUpisa } from "@/lib/protokol/upis-pokrovitelja";

// POST /api/admin/pokroviteljstvo/upisi/[id]/status-registra — ponovna provera statusa
// pokrovitelja u registru (donacije čl. 18 st. 1 i čl. 29 st. 6, set 5.2.6).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    await zabeleziStatusURegistru(id, session.user.id, body.statusURegistru);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return await odgovorNaGreskuUpisa(e);
  }
}
