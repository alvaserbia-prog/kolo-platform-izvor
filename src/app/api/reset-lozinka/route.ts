import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { verifikujResetToken } from "@/lib/passwordReset";
import { klijentIP } from "@/lib/rate-limit";
import { rateLimitDeljen } from "@/lib/rate-limit-deljen";

export async function POST(req: NextRequest) {
  try {
    // Anti brute-force tokena: najviše 20 pokušaja po IP-u u 15 min.
    const rl = await rateLimitDeljen(`reset-primeni:${klijentIP(req)}`, 20, 15 * 60 * 1000);
    if (!rl.ok) {
      return await greska("Previše pokušaja. Pokušaj kasnije.", 429);
    }

    const { token, novaLozinka } = await req.json();

    if (!token || typeof token !== "string") {
      return await greska("Veza nije potpuna. Otvori je ponovo iz poruke.", 400);
    }
    if (!novaLozinka || typeof novaLozinka !== "string") {
      return await greska("Nova lozinka je obavezna.", 400);
    }
    if (novaLozinka.length < 8) {
      return await greska("Lozinka mora imati najmanje 8 znakova.", 400);
    }
    if (novaLozinka.length > 200) {
      return await greska("Lozinka mora imati između 8 i 200 znakova.", 400);
    }

    const verified = await verifikujResetToken(token);
    if (!verified) {
      return await greska("Link ne važi ili je istekao.", 400);
    }

    const user = await prisma.user.findUnique({ where: { id: verified.userId } });
    if (!user || user.status !== "ACTIVE") {
      return await greska("Nalog nije dostupan.", 400);
    }

    const passwordHash = await bcrypt.hash(novaLozinka, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });
      await tx.passwordResetToken.update({
        where: { id: verified.tokenId },
        data: { usedAt: new Date() },
      });
    });

    // Nadimak ide nazad samo vlasniku veze, da ga ekran odmah prijavi novom lozinkom (Z4):
    // čovek je lozinku upravo upisao, pa je ne kuca ponovo na prijavi.
    return NextResponse.json({ ok: true, prijava: user.pseudonim });
  } catch (err) {
    console.error("[reset-lozinka] greška:", err);
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}

// GET — proveri da li je token validan (za prikaz forme bez slanja lozinke)
export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token");
    if (!token) {
      return NextResponse.json({ valid: false }, { status: 400 });
    }
    const verified = await verifikujResetToken(token);
    return NextResponse.json({ valid: !!verified });
  } catch {
    return NextResponse.json({ valid: false }, { status: 500 });
  }
}
