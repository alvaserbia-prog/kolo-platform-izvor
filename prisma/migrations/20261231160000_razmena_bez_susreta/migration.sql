-- „Nismo se upoznali lično" na spisku „Razmenili ste" (odluka vlasnika 31.12.2026).
CREATE TABLE "RazmenaBezSusreta" (
    "clanId" TEXT NOT NULL,
    "gostId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RazmenaBezSusreta_pkey" PRIMARY KEY ("clanId","gostId")
);

CREATE INDEX "RazmenaBezSusreta_gostId_idx" ON "RazmenaBezSusreta"("gostId");

ALTER TABLE "RazmenaBezSusreta" ADD CONSTRAINT "RazmenaBezSusreta_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RazmenaBezSusreta" ADD CONSTRAINT "RazmenaBezSusreta_gostId_fkey" FOREIGN KEY ("gostId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
