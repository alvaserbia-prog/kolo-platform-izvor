-- Pravilnik o operativnom doprinosu čl. 20, set 5.2.0: dnevni limit po formuli iz
-- razmene. Protokol za svaki obračunski period beleži brojeve iz kojih je limit
-- izračunat (st. 6); N′ se čita iz reda zabeleženog pre 30 perioda.
-- Zatečeni redovi ostaju NULL (pravilo 11).
ALTER TABLE "DailyEmissionSummary" ADD COLUMN IF NOT EXISTS "cinioci" JSONB;
