-- Set 5.3.0 (odluka vlasnika 06.12.2026): donacija unapred je ukinuta. Najava koju donator
-- otkaže pre potvrde o uplati i najava za koju Fondacija utvrdi da nije primljena dobijaju
-- sopstveno stanje. Nove vrednosti enum-a idu u zaseban fajl (CLAUDE.md, migracije).
ALTER TYPE "DonationStatus" ADD VALUE IF NOT EXISTS 'OTKAZANA';
ALTER TYPE "DonationStatus" ADD VALUE IF NOT EXISTS 'NIJE_PRIMLJENA';
