import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { jeAdmin } from "@/lib/dozvole";
import { timZaAdmina } from "@/lib/protokol/tim-kola";

/**
 * GET /api/admin/tim-kola — odseci sa stanjem i volonteri (pseudonim, odsek, datumi)
 * za Admin → Tim Kola. Lični podaci iz ugovora o volontiranju nisu u bazi.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !jeAdmin(session.user)) return await greska("Nemaš pristup ovome.", 403);
  return NextResponse.json(await timZaAdmina());
}
