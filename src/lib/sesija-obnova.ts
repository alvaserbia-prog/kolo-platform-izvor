import type { NextRequest, NextResponse } from "next/server";
import { getToken, encode } from "next-auth/jwt";

const TRAJANJE_SESIJE_S = 30 * 24 * 60 * 60; // NextAuth v4 podrazumevano
const IMENA = ["__Secure-next-auth.session-token", "next-auth.session-token"] as const;

/**
 * Posle promene lozinke na profilu: tekuća sesija dobija nov otisak lozinke,
 * pa je `jwt` callback ne gasi — gase se samo SVE OSTALE sesije tog naloga
 * (drugi uređaji, ukraden kolačić). Vidi `otisak-lozinke.ts`.
 *
 * Kolačić se prepisuje pod istim imenom pod kojim je stigao. Ako ga nema ili ne
 * može da se pročita, ništa se ne radi: sesija se tada gasi pri narednom
 * osvežavanju kao i ostale, a korisnik se prijavljuje novom lozinkom.
 */
export async function obnoviSesijuSaOtiskom(
  req: NextRequest,
  res: NextResponse,
  otisak: string,
): Promise<void> {
  const secret = process.env.NEXTAUTH_SECRET;
  const ime = IMENA.find((n) => req.cookies.has(n));
  if (!secret || !ime) return;
  const secureCookie = ime.startsWith("__Secure-");
  const token = await getToken({ req, secret, secureCookie, cookieName: ime });
  if (!token) return;
  const nov = await encode({
    token: { ...token, lozinkaOtisak: otisak },
    secret,
    maxAge: TRAJANJE_SESIJE_S,
  });
  res.cookies.set(ime, nov, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: secureCookie,
    maxAge: TRAJANJE_SESIJE_S,
  });
}
