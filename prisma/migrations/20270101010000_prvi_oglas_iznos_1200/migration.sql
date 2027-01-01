-- Doprinos prvim oglasom je 1.200 POEN-a od 1.1.2027 (odluka vlasnika 31.12.2026).
-- Menja se samo podrazumevana vrednost; zatečene redove menja preračun (Admin → Dashboard).
ALTER TABLE "DoprinosSadrzaju" ALTER COLUMN "iznos" SET DEFAULT 1200;
