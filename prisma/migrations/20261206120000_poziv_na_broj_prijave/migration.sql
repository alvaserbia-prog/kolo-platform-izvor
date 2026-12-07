-- Kratak poseban poziv na broj prijave novčanog pokroviteljstva (donacije čl. 20 st. 2;
-- odluka vlasnika 06.12.2026): broj se upisuje pri podnošenju prijave. Zatečene prijave
-- ostaju NULL i zadržavaju stari oblik (redni broj dopunjen nulama), koji im je već prikazan.
ALTER TABLE "PokroviteljPrijava" ADD COLUMN IF NOT EXISTS "pozivNaBroj" TEXT;
