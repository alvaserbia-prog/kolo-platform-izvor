-- Stepen upisa ZRNA po obračunskom periodu, u promilima; samo raste (Pravilnik čl. 22 st. 4, odluke vlasnika 01.01.2027).
ALTER TABLE "ZrnoKanal" ADD COLUMN "promilUpisa" INTEGER NOT NULL DEFAULT 1;
