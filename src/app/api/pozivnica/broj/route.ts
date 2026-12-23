/**
 * POST { sta: "pritisnuto" } — prijavljen je pritisnuo „Pozovi u Kolo".
 * POST { sta: "otvoreno", kod } — neko ko nije u Kolu otvorio je link koji važi.
 *
 * Uvećava samo dnevni zbir (`pozivnica-brojac.ts`). Kod služi samo da se nevažeći link ne
 * broji i nigde se ne upisuje. Zove je pretraživač, a ne server pri crtanju strane, da se
 * pregled linka u Viberu i sličnim aplikacijama ne bi brojao kao otvaranje. Uvek `ok`:
 * brojanje ne sme da smeta pozivanju.
 */
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { pozivalacPoKodu } from "@/lib/protokol/pozivnica";
import { uvecajBrojacPozivnice } from "@/lib/protokol/pozivnica-brojac";

export async function POST(req: NextRequest) {
  const ok = NextResponse.json({ ok: true });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "nepoznato";
  if (!rateLimit(`pozivnica-broj:${ip}`, 20, 60_000).ok) return ok;
  const body = (await req.json().catch(() => null)) as { sta?: unknown; kod?: unknown } | null;
  try {
    if (body?.sta === "pritisnuto") {
      const session = await getServerSession(authOptions);
      if (session?.user?.id) await uvecajBrojacPozivnice("pritisnuto");
    } else if (body?.sta === "otvoreno") {
      if (await pozivalacPoKodu(body.kod)) await uvecajBrojacPozivnice("otvoreno");
    }
  } catch (e) {
    console.error("[POST /api/pozivnica/broj]", e);
  }
  return ok;
}
