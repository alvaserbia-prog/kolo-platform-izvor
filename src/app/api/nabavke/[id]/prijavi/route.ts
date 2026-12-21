import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { prijaviSe, NabavkaGreska } from "@/lib/protokol/nabavka";
import { proveriDaJeDeoPoceo } from "@/lib/protokol/pocetak-delova";

/**
 * POST /api/nabavke/[id]/prijavi
 *
 * Prijava na objavljenu nabavku (čl. 19). Otvorena SVAKOM učesniku iz čl. 4
 * (`smeUcestvovati`) — bez obzira koji je naziv predložio i da li je uopšte podneo
 * predlog. Prijava ne dira POEN; obaveza nastaje tek potvrdom (čl. 21).
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Deo koji još nije počeo (Z1): radnju odbija server.
  const nijePoceo = await proveriDaJeDeoPoceo("NABAVKE");
  if (nijePoceo) return nijePoceo;
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "NABAVKE");
  if (zatvoreno) return zatvoreno;
  const { id } = await params;
  try {
    await prijaviSe(session.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof NabavkaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
