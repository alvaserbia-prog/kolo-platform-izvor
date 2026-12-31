import { NextRequest, NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { greska } from "@/lib/greska-api";
import { ucitajProfil } from "@/lib/protokol/profil-pregled";
import { sesija } from "@/lib/sesija";

/**
 * Osvežavanje profila i „Prikaži više" u knjizi zapisa (`?cursor=`). Šta ko sme da vidi
 * odlučuje `ucitajProfil`, isto mesto iz kog podatke dobija i sama strana.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await sesija();
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);

  const { id } = await params;
  const profil = await ucitajProfil(session.user, id, await getLocale(), req.nextUrl.searchParams.get("cursor"));
  if (!profil) return await greska("Profil nije pronađen.", 404);
  return NextResponse.json(profil);
}
