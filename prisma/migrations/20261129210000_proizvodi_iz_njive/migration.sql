-- Kategorije Pijace (odluka vlasnika 29.11.2026): „Hrana i piće" postaje „Hrana i
-- poljoprivredni proizvodi", a „Njiva, bašta i životinje" postaje „Radovi na njivi, u
-- bašti i oko životinja" (samo usluge). Slugovi se ne menjaju. Zatečeni oglasi kojima se
-- nudi ili traži PROIZVOD (rasad, seme, žito, krompir, seno, živina i prasad, voće,
-- povrće…) prelaze u hranu i poljoprivredne proizvode, a kućni ljubimci u „Ostalo".
-- Usluge (košenje, oranje, berba, pomoć u bašti…) ostaju gde jesu. Menja se samo
-- kategorija, tekst oglasa se ne dira. Idempotentno: ponovljeno pokretanje ne menja ništa.

UPDATE "MarketplaceListing"
SET "category" = 'hrana-i-pice'
WHERE "category" = 'njiva-basta-zivotinje'
  AND "title" ~* '(rasad|sadnic|seme|semen|ječam|jecam|kukuruz|pšenic|psenic|ovas|žito|zito|krompir|seno|slama|prase|prasić|prasic|pilić|pilic|jaja|jaje|med\M|povrć|povrc|voć|voc|jabuk|šljiv|sljiv|krušk|krusk|orah|oras|lešnik|lesnik|luk\M|paprik|paradajz)'
  AND "title" !~* '(košenj|kosenj|oranj|frezov|berb|pomoć|pomoc|šetanj|setanj|čuvanj|cuvanj|sečenj|secenj|prskanj|rezidb|kopanj|sadnja)';

UPDATE "MarketplaceListing"
SET "category" = 'ostalo'
WHERE "category" = 'njiva-basta-zivotinje'
  AND "title" ~* '(štenc|stenc|štene|stene|mače|mace|mačić|macic|kuče|kuce)';
