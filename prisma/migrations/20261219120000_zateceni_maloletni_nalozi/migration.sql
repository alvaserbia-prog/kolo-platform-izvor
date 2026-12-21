-- Zatečeni nalozi maloletnih korisnika postaju obični nalozi korisnika (Pravilnik
-- čl. 52 st. 4; odluka vlasnika 19.12.2026, set 5.3.6). Zapisi POEN-a i ZRNA, transakcije,
-- oglasi, poruke i potvrde ostaju kakvi jesu: ova migracija ne menja evidenciju.
-- Brišu se samo podaci koji su se obrađivali radi dečjeg prostora (Politika čl. 33
-- st. 6): veza sa roditeljem i postupci oko nje, prijateljstva, Kutija želja, prepisi
-- koji su čekali roditelja, datum rođenja, podatak o školi i saglasnost roditelja.
-- Idempotentno: kad više nema naloga sa `maloletan = true`, ništa se ne menja.

CREATE TEMP TABLE "_zateceni_maloletni" AS
  SELECT "id" FROM "User" WHERE "maloletan" = true;

DELETE FROM "PodrskaZelje" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "ZeljaDeteta" WHERE "autorId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "PrepisOdobrenje"
  WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni")
     OR "primalacId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "Prijateljstvo"
  WHERE "aId" IN (SELECT "id" FROM "_zateceni_maloletni")
     OR "bId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "PrijateljToken" WHERE "korisnikId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "PotvrdaPostojanjaDeteta" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "PrijavaRoditeljstva" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "RoditeljstvoPotvrda" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "RoditeljstvoPotvrdaFondacije" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "RoditeljPoziv" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");
DELETE FROM "Roditeljstvo" WHERE "deteId" IN (SELECT "id" FROM "_zateceni_maloletni");

UPDATE "User"
SET "maloletan" = false,
    "datumRodjenja" = NULL,
    "dozvolaOdrasli" = false,
    "skolaSifra" = NULL,
    "skolaPromenjenaAt" = NULL
WHERE "id" IN (SELECT "id" FROM "_zateceni_maloletni");

DROP TABLE "_zateceni_maloletni";
