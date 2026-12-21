-- Pozivnica (dokaz stvarnosti čl. 15 st. 4; stavke 444–468).
ALTER TABLE "User" ADD COLUMN "pozivnicaKod" TEXT;
ALTER TABLE "User" ADD COLUMN "pozivnicaNevaziAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "User_pozivnicaKod_key" ON "User"("pozivnicaKod");

CREATE TABLE "Pozivnica" (
    "id" TEXT NOT NULL,
    "pozvaniId" TEXT NOT NULL,
    "pozivalacId" TEXT NOT NULL,
    "otvorenaAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "poznajemoSeAt" TIMESTAMP(3),
    "podsetnikAt" TIMESTAMP(3),

    CONSTRAINT "Pozivnica_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Pozivnica_pozvaniId_key" ON "Pozivnica"("pozvaniId");
CREATE INDEX "Pozivnica_pozivalacId_idx" ON "Pozivnica"("pozivalacId");

ALTER TABLE "Pozivnica" ADD CONSTRAINT "Pozivnica_pozvaniId_fkey" FOREIGN KEY ("pozvaniId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Pozivnica" ADD CONSTRAINT "Pozivnica_pozivalacId_fkey" FOREIGN KEY ("pozivalacId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
