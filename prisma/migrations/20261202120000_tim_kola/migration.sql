-- Tim Kola (Pravilnik o operativnom doprinosu Glava VIII, čl. 26–31; set 5.2.4;
-- Registar radnja br. 30). Odseci, volonteri, termini i prijave na termine.
-- 🔴 Bez veze sa Wallet/Transaction: volontiranje samo po sebi ne evidentira POEN (čl. 31).
-- 🔴 Lični podaci iz ugovora o volontiranju (ime, adresa, datum rođenja) ne ulaze u bazu.
-- Enumi su novi tipovi (ne nova vrednost postojećeg enuma), pa idu u isti fajl.
-- CreateEnum
CREATE TYPE "TimVolonterStatus" AS ENUM ('PRIJAVLJEN', 'AKTIVAN', 'PRESTAO');

-- CreateEnum
CREATE TYPE "TimPrijavaStatus" AS ENUM ('PRIJAVLJEN', 'POVUCEN', 'DOSAO', 'NIJE_DOSAO');

-- CreateTable
CREATE TABLE "TimOdsek" (
    "kod" TEXT NOT NULL,
    "otvorenAt" TIMESTAMP(3),
    "zatvorenAt" TIMESTAMP(3),
    "napomena" TEXT NOT NULL,

    CONSTRAINT "TimOdsek_pkey" PRIMARY KEY ("kod")
);

-- CreateTable
CREATE TABLE "TimVolonter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "odsekKod" TEXT NOT NULL,
    "status" "TimVolonterStatus" NOT NULL DEFAULT 'PRIJAVLJEN',
    "ugovorZakljucenAt" TIMESTAMP(3),
    "poverljivostAt" TIMESTAMP(3),
    "koordinator" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prestaoAt" TIMESTAMP(3),
    "aktivanKljuc" TEXT,

    CONSTRAINT "TimVolonter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimTermin" (
    "id" TEXT NOT NULL,
    "odsekKod" TEXT NOT NULL,
    "pocetak" TIMESTAMP(3) NOT NULL,
    "kraj" TIMESTAMP(3) NOT NULL,
    "opis" TEXT NOT NULL,
    "mesta" INTEGER NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "otkazanAt" TIMESTAMP(3),

    CONSTRAINT "TimTermin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimPrijavaTermina" (
    "id" TEXT NOT NULL,
    "terminId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TimPrijavaStatus" NOT NULL DEFAULT 'PRIJAVLJEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "povucenAt" TIMESTAMP(3),
    "beleziId" TEXT,
    "belezenoAt" TIMESTAMP(3),

    CONSTRAINT "TimPrijavaTermina_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TimVolonter_aktivanKljuc_key" ON "TimVolonter"("aktivanKljuc");

-- CreateIndex
CREATE INDEX "TimVolonter_userId_idx" ON "TimVolonter"("userId");

-- CreateIndex
CREATE INDEX "TimVolonter_odsekKod_status_idx" ON "TimVolonter"("odsekKod", "status");

-- CreateIndex
CREATE INDEX "TimTermin_odsekKod_pocetak_idx" ON "TimTermin"("odsekKod", "pocetak");

-- CreateIndex
CREATE INDEX "TimPrijavaTermina_userId_status_idx" ON "TimPrijavaTermina"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "TimPrijavaTermina_terminId_userId_key" ON "TimPrijavaTermina"("terminId", "userId");

-- AddForeignKey
ALTER TABLE "TimVolonter" ADD CONSTRAINT "TimVolonter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimVolonter" ADD CONSTRAINT "TimVolonter_odsekKod_fkey" FOREIGN KEY ("odsekKod") REFERENCES "TimOdsek"("kod") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimTermin" ADD CONSTRAINT "TimTermin_odsekKod_fkey" FOREIGN KEY ("odsekKod") REFERENCES "TimOdsek"("kod") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimTermin" ADD CONSTRAINT "TimTermin_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimPrijavaTermina" ADD CONSTRAINT "TimPrijavaTermina_terminId_fkey" FOREIGN KEY ("terminId") REFERENCES "TimTermin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimPrijavaTermina" ADD CONSTRAINT "TimPrijavaTermina_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimPrijavaTermina" ADD CONSTRAINT "TimPrijavaTermina_beleziId_fkey" FOREIGN KEY ("beleziId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

