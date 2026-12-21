/**
 * GET ?kod= — javno: da li pozivnica važi i čija je (tekst iznad obrasca za otvaranje
 * naloga, stavka 461). Vraća samo nadimak pozivaoca, koji link ionako pokazuje.
 */
import { NextRequest, NextResponse } from "next/server";
import { pozivalacPoKodu } from "@/lib/protokol/pozivnica";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "nepoznato";
  if (!rateLimit(`pozivnica-javno:${ip}`, 30, 60_000).ok) return NextResponse.json({ vazi: false }, { status: 429 });
  const pozivalac = await pozivalacPoKodu(req.nextUrl.searchParams.get("kod"));
  return NextResponse.json(pozivalac ? { vazi: true, pseudonim: pozivalac.pseudonim } : { vazi: false });
}
