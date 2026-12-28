-- Kategorije Pijace, nova lista od 16 (odluke vlasnika 27.12.2026,
-- docs/kategorije-pijace-2026-12-27.md): zatečeni oglasi se premeštaju po spisku. Samo podaci.
-- Uslov na staru kategoriju: ponovljeno pokretanje ne menja ništa, a oglas koji je u
-- međuvremenu promenjen ostaje kakav jeste. Tekst i tip oglasa se ne diraju.
-- Ko izlazi iz hrane gubi izjavu „domaća hrana", isto kao na obrascu; POEN se ne dira.

UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = 'be1bb8d6-4462-4099-a530-7fd0c30fbfee' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = 'dbfa5405-7448-44b8-b617-8ed2abfd348b' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = '86875155-7e80-4528-8d39-4304482df6e6' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = '44d755a6-fb29-47c7-a9e4-120bc7c91b8d' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = '37544648-b8dc-4ce9-8876-cc9b05be26fb' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = '1d26b1ca-8b87-4cb0-8f9e-89228fb5974f' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = '9d925ff0-3703-4945-be65-d79eb122565a' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = 'da0e14a8-875d-49ea-834e-be54ab366b80' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'casovi-i-ucenje' WHERE "id" = 'ef576836-6138-4579-a752-29de4138756f' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = '573f794e-c7c3-413c-8859-e87a381ef6b8' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = 'cc79bfe4-28c0-46b8-97ed-efe1b8c1f28a' AND "category" = 'za-decu';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = 'd83305ad-0eb8-4f45-9736-77d57aa81a35' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = '3abd1c87-f43e-4e2e-811e-5bc50aea6716' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = '81d85544-9ff8-43e1-bb95-954141686365' AND "category" = 'pokucstvo-i-tehnika';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = 'f383a98f-d9f0-4c3a-971f-fe1bbe603097' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'hobi-sport-knjige' WHERE "id" = 'd8d3430b-70d2-47e9-8805-42ea02c0bdd9' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'biljke-i-zivotinje', "domacaHranaAt" = NULL WHERE "id" = 'aba742e1-f0e4-4532-8c0f-7dd543304dd9' AND "category" = 'hrana-i-pice';
UPDATE "MarketplaceListing" SET "category" = 'biljke-i-zivotinje', "domacaHranaAt" = NULL WHERE "id" = '2fd53a4d-165c-4132-9afa-8f4f5ba235f3' AND "category" = 'hrana-i-pice';
UPDATE "MarketplaceListing" SET "category" = 'biljke-i-zivotinje', "domacaHranaAt" = NULL WHERE "id" = '8b27b2fb-cd51-4775-a706-8d2ffe72f25c' AND "category" = 'hrana-i-pice';
UPDATE "MarketplaceListing" SET "category" = 'biljke-i-zivotinje' WHERE "id" = 'e2d61ca2-6f95-4fff-9d83-3792f706f8b8' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'biljke-i-zivotinje' WHERE "id" = 'fc396a57-6d5e-4a31-b21d-54e951bd664e' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'rucni-rad-i-pokloni' WHERE "id" = 'e5af184e-3ba6-43d0-92a9-53006ef96040' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'rucni-rad-i-pokloni' WHERE "id" = 'fc5d2fce-ef60-466f-ace5-8c9d4e5e21e0' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'rucni-rad-i-pokloni' WHERE "id" = '58b3a715-6708-425c-a81f-c5f948836079' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'popravke-i-gradjevina' WHERE "id" = '2013f5ab-3ed5-4dab-ae74-7e019a860fa2' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'popravke-i-gradjevina' WHERE "id" = '843fb961-d2e3-4408-9c1f-039d2f768a34' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'popravke-i-gradjevina' WHERE "id" = '809c4e9a-a6c1-4101-9a93-55cfd6097ac0' AND "category" = 'pokucstvo-i-tehnika';
UPDATE "MarketplaceListing" SET "category" = 'znanje-i-kreativa' WHERE "id" = 'caed515b-d411-41ce-9b50-ca8e1d1fdd02' AND "category" = 'pokucstvo-i-tehnika';
UPDATE "MarketplaceListing" SET "category" = 'znanje-i-kreativa' WHERE "id" = '98b3b455-f71f-4f8f-a9da-5617ed0866dc' AND "category" = 'pokucstvo-i-tehnika';
UPDATE "MarketplaceListing" SET "category" = 'znanje-i-kreativa' WHERE "id" = 'f2d1a3d1-8cc0-490d-8f84-f8cc0540a34b' AND "category" = 'pokucstvo-i-tehnika';
UPDATE "MarketplaceListing" SET "category" = 'nega-zdravlje-lepota' WHERE "id" = 'cb1a2522-d96b-4086-b65d-b1dceb0d0635' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'nega-zdravlje-lepota' WHERE "id" = 'e347eec6-26ac-4ff8-83c6-495b29dc7536' AND "category" = 'znanje-i-kreativa';
UPDATE "MarketplaceListing" SET "category" = 'hrana-i-pice' WHERE "id" = '47175105-3b24-414d-9f1c-6308da0a1526' AND "category" = 'njiva-basta-zivotinje';
UPDATE "MarketplaceListing" SET "category" = 'smestaj-i-prostor' WHERE "id" = '38f59716-2d36-4ce6-a981-912161bedd5f' AND "category" = 'ostalo';
UPDATE "MarketplaceListing" SET "category" = 'njiva-basta-zivotinje' WHERE "id" = '4cd99fe3-030a-4c86-8c84-b23d4ddc2b37' AND "category" = 'popravke-i-gradjevina';

-- Ko prati kategoriju koja se deli prati i njen novi deo, da mu se izbor ne smanji.
INSERT INTO "FollowedCategory" ("id", "userId", "category")
SELECT gen_random_uuid()::text, "userId", 'casovi-i-ucenje' FROM "FollowedCategory" WHERE "category" = 'znanje-i-kreativa'
ON CONFLICT DO NOTHING;

INSERT INTO "FollowedCategory" ("id", "userId", "category")
SELECT gen_random_uuid()::text, "userId", 'biljke-i-zivotinje' FROM "FollowedCategory" WHERE "category" = 'hrana-i-pice'
ON CONFLICT DO NOTHING;
