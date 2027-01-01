import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { proveriDeoSistema } from "@/lib/protokol/drzava";
import { podnesiNovcanuPrijavu, PrijavaPokroviteljstvaGreska } from "@/lib/protokol/pokrovitelj";
import { novcanePrijave } from "@/lib/protokol/ugovori-upisa";
import { proveriDaJeDeoPoceo } from "@/lib/protokol/pocetak-delova";

// GET /api/pokroviteljstvo/prijava[?upisId=] — sopstvene prijave (po upisu, ako je dat)
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const upisId = req.nextUrl.searchParams.get("upisId");

  return NextResponse.json(await novcanePrijave(session.user.id, upisId));
}

// POST /api/pokroviteljstvo/prijava — prijava novčanog pokroviteljstva (čl. 19) iz
// ODOBRENOG upisa (čl. 18 st. 3): telo nosi samo `upisId` i iznos. Podaci o pokrovitelju
// su snimak upisa; ugovor se generiše iz njih (`podnesiNovcanuPrijavu`). Podnosi je samo ko je u
// Kolu (čl. 16 st. 1, odluka vlasnika 24.12.2026); pripadnost čita servis iz baze.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  // Deo koji još nije počeo (Z1): radnju odbija server.
  const nijePoceo = await proveriDaJeDeoPoceo("DONACIJE");
  if (nijePoceo) return nijePoceo;
  // Pravilnik čl. 53 st. 4: deo sistema koji licima van Srbije nije otvoren odbija server.
  const zatvoreno = await proveriDeoSistema(session.user.id, "POKROVITELJSTVO");
  if (zatvoreno) return zatvoreno;
  const body = await req.json().catch(() => ({}));
  try {
    const prijava = await podnesiNovcanuPrijavu(
      session.user.id,
      typeof body.upisId === "string" ? body.upisId : "",
      Number(body.vrednostRsd),
    );
    return NextResponse.json({ ok: true, id: prijava.id, ugovorTekst: prijava.ugovorTekst });
  } catch (e) {
    if (e instanceof PrijavaPokroviteljstvaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
