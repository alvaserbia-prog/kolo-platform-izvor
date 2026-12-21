import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jeAdmin, smeRaditiZaZadrugu } from "@/lib/dozvole";
import { logAdminAkcija } from "@/lib/audit";
import {
  zapisIzZadruge,
  izdavanjeDrugojZadruzi,
  jeOsnovIzZapisa,
  procitajIznos,
  ZadrugaGreska,
} from "@/lib/protokol/zadruga";

/**
 * POST — zapis iz zapisa zadruge, u ime zadruge (Pravilnik o zadrugama čl. 15):
 *  - `{ osnov: PRIJEM | DOPRINOS | USLUGA_PRIMLJENA, pseudonim, iznos, opis }` — korisniku;
 *  - `{ osnov: "IZDAVANJE", primalacZadrugaId, iznos, opis }` — dobro izdato drugoj
 *    zadruzi, POEN ide iz njenog zapisa u zapis ove zadruge (čl. 12 st. 2).
 * Iznos određuje zadruga (čl. 14); ovde se samo upisuje.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return await greska("Nisi prijavljen. Prijavi se ponovo.", 401);
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { admin: true, adminZadrugaId: true } });
  const { id } = await params;
  // Admin u svakoj zadruzi, zadružni admin samo u svojoj (zadruge čl. 15; U2).
  if (!smeRaditiZaZadrugu(me, id)) return await greska("Nemaš pristup ovome.", 403);
  let body: { osnov?: unknown; pseudonim?: unknown; primalacZadrugaId?: unknown; iznos?: unknown; opis?: unknown };
  try {
    body = await req.json();
  } catch {
    return await greska("Zahtev nije ispravan. Pokušaj ponovo.", 400);
  }
  const iznos = procitajIznos(body.iznos);
  if (!iznos) return await greska("Broj POENA mora biti pozitivan ceo broj.", 400);
  try {
    if (body.osnov === "IZDAVANJE") {
      // Izdavanje tereti zapis DRUGE zadruge, pa ga zadružni admin ne pokreće (U2).
      if (!jeAdmin(me)) return await greska("Izdavanje drugoj zadruzi upisuje administratorski tim Fondacije.", 403);
      await izdavanjeDrugojZadruzi(id, { primalacZadrugaId: body.primalacZadrugaId, iznos, opis: body.opis });
    } else if (jeOsnovIzZapisa(body.osnov)) {
      await zapisIzZadruge(session.user.id, id, { osnov: body.osnov, pseudonim: body.pseudonim, iznos, opis: body.opis });
    } else {
      return await greska("Izaberi osnov zapisa.", 400);
    }
    await logAdminAkcija(session.user.id, "ZADRUGA_ZAPIS", id, `${String(body.osnov)} ${iznos}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ZadrugaGreska) return await greska(e.message, e.status);
    throw e;
  }
}
