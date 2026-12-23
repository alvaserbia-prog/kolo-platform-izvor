-- Zbirni dnevni brojači pozivnice (odluka vlasnika 23.12.2026): bez ijednog podatka o licu.
CREATE TABLE "PozivnicaBrojDan" (
    "dan" DATE NOT NULL,
    "pritisnuto" INTEGER NOT NULL DEFAULT 0,
    "otvoreno" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PozivnicaBrojDan_pkey" PRIMARY KEY ("dan")
);
