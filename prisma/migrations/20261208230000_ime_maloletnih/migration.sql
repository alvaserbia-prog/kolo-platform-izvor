-- Za maloletnog korisnika ime i prezime se ne vodi (Pravilnik čl. 31 st. 7,
-- Politika privatnosti čl. 24 st. 10; odluka vlasnika 08.12.2026). Profil deteta
-- je do sada nudio polje za ime, pa se ime koje je dete samo unelo briše, zajedno
-- sa oznakom i izborom prikaza. Idempotentno: ponovljen prolaz ništa ne menja.

UPDATE "UserPodaci" p
SET "punoIme" = NULL,
    "imePotvrdjenoAt" = NULL,
    "imePotvrdjenoIzvor" = NULL,
    "prikaziPunoIme" = false
FROM "User" u
WHERE u."id" = p."userId"
  AND u."maloletan" = true
  AND (p."punoIme" IS NOT NULL OR p."imePotvrdjenoAt" IS NOT NULL OR p."prikaziPunoIme" = true);
