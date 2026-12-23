import { NextRequest, NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { prisma } from "@/lib/prisma";
import { kreirajResetToken, posaljiResetEmail } from "@/lib/passwordReset";
import { posaljiAdminAlert, skratiEmail } from "@/lib/adminAlert";
import { normalizujEmail, validanEmail } from "@/lib/validacija";
import { klijentIP } from "@/lib/rate-limit";
import { rateLimitDeljen } from "@/lib/rate-limit-deljen";

export async function POST(req: NextRequest) {
  try {
    // Anti-flood: najviše 5 zahteva za reset po IP-u u 15 min (sprečava spam mejlova).
    const rl = await rateLimitDeljen(`reset-zahtev:${klijentIP(req)}`, 5, 15 * 60 * 1000);
    if (!rl.ok) {
      return NextResponse.json({ ok: true }); // tih odgovor (ne otkrivamo throttling)
    }

    const { email } = await req.json().catch(() => ({}));

    if (!validanEmail(email)) {
      return await greska("Upiši ispravan imejl.", 400);
    }

    const trazeniEmail = normalizujEmail(email);
    const user = await prisma.user.findUnique({ where: { email: trazeniEmail } });

    // Iz bezbednosnih razloga uvek vraćamo isti odgovor — ne otkrivamo da li email postoji.
    // Email se šalje za svaki aktivan nalog, bez obzira da li ima lozinku.
    // OAuth-only nalozi dobijaju email sa drugačijim tekstom — "Postavi lozinku" umesto "Resetovanje lozinke".
    if (user && user.status === "ACTIVE") {
      try {
        const token = await kreirajResetToken(user.id);
        const imaLozinku = !!user.passwordHash;
        const origin = new URL(req.url).origin;
        await posaljiResetEmail(user.email!, token, user.pseudonim, imaLozinku, origin, user.jezik);
      } catch (err) {
        console.error("[zaboravljena-lozinka] greška pri slanju:", err);
      }
    } else {
      // Debug alert — javlja zašto email NIJE poslat (nalog ne postoji ili nije aktivan)
      void posaljiAdminAlert(
        "Reset lozinke — nalog NIJE pronađen",
        `Trazeni email: ${skratiEmail(trazeniEmail)}\nNalog postoji: ${!!user}\nStatus: ${user?.status ?? "n/a"}`,
        { mejl: "sazetak" }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return await greska("Nešto nije uspelo kod nas. Pokušaj ponovo za koji minut.", 500);
  }
}
