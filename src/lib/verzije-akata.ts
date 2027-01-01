/**
 * Verzije akata koje sistem trenutno servira — JEDAN izvor istine.
 *
 * ČISTA datoteka, bez ijednog `import`-a: uvozi je i server (stranice `/uslovi` i
 * `/privatnost`, zapis pristanka) i pretraživač (prikaz verzije uz kvačicu pri
 * registraciji).
 *
 * ─── Zašto postoji ──────────────────────────────────────────────────────────
 *
 * Do seta 4.6.3 verzija Uslova i Politike nije postojala nigde u kodu — ime fajla
 * je bilo otkucano u samoj stranici (`ucitajPravniDokument("politika_4_6_1.md")`),
 * a broj verzije živeo je odvojeno u `messages` labelama. Zapis pristanka mora da
 * kaže NA KOJU verziju je čovek pristao, pa bi treća prepisana kopija istog broja
 * bila treće mesto koje se razilazi — isti kvar koji je u CLAUDE.md već tri puta
 * opisan („ne prepisivati tabele u ekrane").
 *
 * 🟢 Zašto je dovoljno snimiti broj, a ne ceo tekst akta: pravilo bumpovanja
 * obezbeđuje da objavljen fajl nikad ne promeni sadržaj — šifra u imenu fajla JESTE
 * objava. `politika_4_6_7.md` zato i za deset godina govori ono što je govorio na
 * dan davanja pristanka.
 *
 * 🔴 Pri svakom bumpu Uslova ili Politike menja se i ovo. Zaključano testom
 * `pristanak-izvor.test.ts`, koji traži da fajl sa ovim imenom postoji na srpskom
 * i engleskom i da se broj verzije poklapa sa imenom fajla.
 */

export type Akt = {
  /** Broj verzije, kako se upisuje u zapis pristanka. */
  verzija: string;
  /** Ime fajla u `dokumentacija 4.1/` (i u svakom `<jezik>/` podfolderu). */
  fajl: string;
};

export const AKT_USLOVI: Akt = {
  // 4.7.2 — nov čl. 16a (gazdinstvo, mapa, oznaka DOMAĆE koju Fondacija ne
  // jemči); čl. 28: lažna izjava o gazdinstvu isključuje sve članove; čl. 37a:
  // odluke o gazdinstvu među predmetima prigovora.
  // 4.7.0 — čl. 5: Modul Zadruga je aktiviran (Pravilnik o zadrugama); verifikovani
  // korisnik može da učestvuje kao zadrugar.
  // 4.7.7 — čl. 13 i 17: „trajno pravo" i „dnevni tempo" umesto kapaciteta; čl. 31:
  // prestanak statusa je pseudonimizacija, ne anonimizacija.
  // 4.6.9 — čl. 21 st. 2: zabrana oglasa čiji je predmet POEN ili ZRNO upućuje i
  // na čl. 16 Pravilnika (Fondacija ne posreduje u zamenama POEN-a za novac).
  // 4.6.8 — čl. 16: evidentiranje POEN-a ne menja poresku kvalifikaciju posla, a
  // obaveza računa ostaje (R-05); čl. 17: ime uz javnu donaciju se povlači.
  // 4.6.6 — R-01: čl. 14 — prepis POEN-a otvoren članu sa utvrđenim identitetom
  // 4.6.4 — R-07: čl. 18 („iznos u POEN-ima" umesto „cena"), nov stav u čl. 20
  // (obaveze onoga ko nudi), dva nova stava u čl. 21 (dobra čiji je promet
  // ograničen; zabrana za maloletnog korisnika) i nov čl. 22b (odnos prema
  // propisima o zaštiti potrošača).
  // 4.7.8 — čl. 22a: vaučer iz raspodele dobara iz pokroviteljstva; čl. 37a:
  // prigovor zbog neizvršenja obaveze iz vaučera (vrsta, oznaka, rok).
  // 4.8.0 — čl. 15: verifikovani korisnik je potvrđen jednom važećom verifikacijom
  // (indeks stvarnosti ukinut); čl. 16: pravilo o jednoj potvrdi umesto
  // anti-cirkularnog pravila; nov čl. 17a (preporuka člana).
  // 4.8.1 — čl. 14, 16, 17, 17a, 18: neverifikovani korisnik postavlja i potražnju,
  // bez limita oglasa, piše u Pričaonici, pokreće do tri razgovora dnevno povodom
  // oglasa, prepisuje POEN i vidi sužen profil; nov čl. 16b (zahtev za razgovor);
  // preporuku daje samo verifikovani.
  // 4.8.3 — učesnik u Kolu; potvrda telefonom i spisak povezanih (čl. 16, 16b);
  // gazdinstvo prijavljuje svako, bez izvoda.
  // 4.8.2 — statusi (korisnik, gost Kola, član Kola, čuvar Kola), spisak za
  // poziv umesto zahteva za razgovor, uvođenje u Kolo; ceo set nosi istu šifru.
  // 4.8.4 — čl. 4 (elementi e-novca koji nedostaju), čl. 8, 16b, 28 i 37a: spisak za
  // poziv sa imenom, mestom i brojem, poređenje, utvrđenje višestrukog naloga.
  // 4.8.5 — registar 2026-10, oblasti U–S (objava posle seta 4.8.4): čl. 1 (ciljna
  // teritorija), 16b (poziv obavlja član Kola), 20 (propisi), 28 (lažna izjava o
  // gazdinstvu — samo ko je lagao ili znao).
  // 5.0.0 — ceo set prenumerisan bez podčlanova; sporovi preko zadruge, prijava smrti,
  // rokovi prigovora brojem, zaštita iz ZOO čl. 265 za svako ograničenje odgovornosti.
  // 5.0.2 — čl. 14 st. 4: kandidat Kola uzima vaučere programa raspodele hrane.
  // 5.0.9 — čl. 32 st. 1 t. 9 (lažna potvrda o uplati) i čl. 40 st. 2 t. 12 (ograničenje i otpis primljenog).
  // 5.1.0 — čl. 21 st. 3 (dinarski iznos kao jednosmerna mera obima doprinosa, bez poricanja)
  // i čl. 28 st. 4 (povreda zabrane prometa POEN-a utvrđuje se po prijavi, prepisi se ne prate).
  // 5.1.5 — čl. 28 st. 3: princip nekonvertibilnosti glasi na POEN i ZRNO, ne na „obračunsku jedinicu”.
  // 5.2.1 — čl. 14 st. 3–4 i čl. 25 st. 1: vaučer uzima i kandidat Kola.
  // 5.2.3 — statusi: kandidat Kola i gost Kola (odluka vlasnika 01.12.2026).
  // 5.2.8 — čl. 1 st. 4: Platforma je namenjena i licima koja žive u državi kojoj je sistem
  // otvoren odlukom iz čl. 53 Pravilnika, u delovima sistema koje ta odluka odredi.
  // 5.2.9 — čl. 1 st. 4: lice koje živi u državi čija naselja nisu u šifarniku bira
  // državu sa spiska i upisuje mesto (Pravilnik čl. 53 st. 7, odluka vlasnika 05.12.2026).
  // 5.3.0 — čl. 40 st. 2: brisana tačka o ograničenju i otpisu primljenog od donatora (donacija
  // unapred ukinuta, odluka vlasnika 06.12.2026).
  // 5.3.2 — dinar kao mera Fondacije u jednom smeru (O1); kandidat vidi pseudonime uz razmene
  // (O4); ime i prezime na profilu (O5); pristanak: verzija i trenutak (O6). Odluke vlasnika
  // 08.12.2026.
  // 5.3.3 — čl. 19, 20, 22 i 23: dobra posebnog režima, alkoholno piće bez doprinosa za prvi
  // oglas i bez oznake DOMAĆE, uski osnovi uklanjanja (odluka vlasnika 08.12.2026).
  // 5.3.6 — čl. 6: Uslovi i Politika prihvataju se jednim poljem, kojim lice potvrđuje i da je
  // navršilo 18 godina; čl. 7 st. 2: nalog koji je otvorilo maloletno lice se gasi; odredbe o
  // maloletnom korisniku brisane (odluka vlasnika 18.12.2026: učešće dece se ukida).
  // 5.3.8 — čl. 46 st. 1: spisak prevoda dopunjen bosanskim i slovačkim (odluka vlasnika 22.12.2026).
  // 5.4.2 — čl. 20: domaća hrana i DOMAĆE bez prijave gazdinstva; čl. 19, 22 i 32: bez posebnih
  // pravila za alkoholno piće i bez isključenja zbog lažne prijave gazdinstva (23.12.2026).
  // 5.4.4 — čl. 46: akti se prevode samo na engleski (odluka vlasnika 23.12.2026).
  // 5.4.6 — čl. 1 st. 4: nalog otvara punoletno lice iz bilo koje države; delovi se otvaraju kako se gradi
  // infrastruktura, bez odluke po državi (Pravilnik čl. 53, odluka vlasnika 24.12.2026).
  // 5.4.7 — čl. 14 st. 4 i 5: kandidat Kola ne upisuje pokrovitelja i ne podnosi prijavu pokroviteljstva (24.12.2026).
  // 5.4.8 — čl. 9 st. 1: mesto je obavezno pri registraciji; čl. 16 st. 3: mesto se ne sakriva (25.12.2026).
  // 5.5.2 — čl. 18 st. 1: oglas bez fotografije ne objavljuje se, ni učesniku (odluka vlasnika 28.12.2026).
  verzija: "5.5.2",
  fajl: "uslovi_koriscenja_5_5_2.md",
};

export const AKT_POLITIKA: Akt = {
  // 4.7.7 — 4.5 i 4.14: ime donatora u evidenciji identiteta samo kad ga potvrđuje
  // izvod; osnov zadržavanja posle prestanka učešća je legitimni interes; 4.5 bez
  // rečenice o „jedinoj tački" (od 4.7.3 postoji evidencija identiteta).
  // 4.7.5 — 4.5 i 4.14: pokroviteljstvo — sedište, MB, PIB i zastupnik; ime zastupnika
  // u evidenciji identiteta; ranglista samo nazivom.
  // 4.7.4 — 4.13: izvod iz RPG se ne traži; BPG se navodi kad je gazdinstvo upisano.
  // 4.7.3 — nov 4.14: evidencija identiteta (osnov: ugovor); čl. 3, 4.5, 4.12, 4.13,
  // 6, 10, 11 i 14 usklađeni — više ne stoji da veza pseudonima i imena ne postoji.
  // 4.7.2 — 4.13: podaci o gazdinstvu i javna mapa (osnov: ugovor); čl. 6 i 10.
  // 4.7.0 — 4.12: podaci zadrugara (ime i prezime koje dostavlja zadruga, uz
  // pristanak); čl. 6, 10 i 11 — vidljivost, rok čuvanja, brisanje.
  // 4.6.8 — 4.5, čl. 11 i 13: ime uz javnu donaciju se povlači i briše gašenjem naloga.
  // 4.7.6 — 4.13: adresa gazdinstva se čuva uz prijavu i vidi je samo
  // administratorski tim; pretraga tačke ide Nominatim-u iz pretraživača.
  // 4.7.8 — 4.5 (pokroviteljstvo dobrima), nov 4.15 (vaučeri iz
  // raspodele; davalac ne vidi imaoca), čl. 8 i 10.
  // 4.8.0 — 4.2, 4.6 i čl. 6: potvrđenost umesto indeksa stvarnosti; socijalni
  // program traži potvrdu jednog verifikatora; nov 4.16 (preporuke), čl. 6 i 10.
  // 4.8.1 — nov 4.17 (zahtev za razgovor); 4.8 i čl. 6: vidljivost za
  // neverifikovanog korisnika; 4.13 i čl. 10: telefon člana gazdinstva.
  // 4.8.3 — zahtev gosta Kola za razgovor radi potvrde (4.17); izvod iz
  // Registra se ne prikuplja (4.13); spisak povezanih umesto automatske potvrde lanca.
  // 4.8.2 — spisak za poziv (ime i telefon vidi član Kola, beleži se ko je
  // otvarao), izvod iz RPG do odluke o prijavi, potvrda uplatom ukinuta.
  // 4.8.4 — 4.5 (bez izjave o poreklu), 4.14 (peti slučaj, poređenje), 4.17 i čl. 10:
  // ime, mesto i broj ostaju uz nalog i porede se; utvrđenje višestrukog naloga.
  // 4.8.5 — registar 2026-10, oblasti U–B: čl. 2 (ciljna teritorija), čl. 8 (Google
  // prijava, push, OpenStreetMap, rezervne kopije), zadružni admin, DPIA kod direktora.
  // 5.0.0 — uređena po svrsi (jedan član po obradi, rok uz obradu); Kutija želja,
  // podrška u Gornjem Kolu, spor u zadruzi, prijava smrti, revizijski dnevnik 12 meseci.
  // 5.0.9 — čl. 20 st. 1 (poziv na broj, potvrda o uplati) i čl. 39 (kartično plaćanje uklonjeno).
  // 5.2.1 — čl. 24 st. 8: ime iz evidencije identiteta drugima samo uz izbor prikaza na profilu.
  // 5.2.2 — „na osnovu razgovora telefonom" umesto „posle razgovora telefonom".
  // 5.2.3 — statusi: kandidat Kola i gost Kola (odluka vlasnika 01.12.2026).
  // 5.2.5 — čl. 30 st. 6–9: Tim Kola i ugovor o volontiranju (radnja br. 30).
  // 5.2.8 — čl. 4 st. 3–4 i čl. 43 st. 4: lica koja žive u državi kojoj je sistem otvoren
  // (ista obrada, ista prava, obraćanje i organu te države).
  // 5.2.9 — čl. 4 st. 3, čl. 12 st. 1 i čl. 43 st. 4: država sa spiska i mesto za lice van
  // šifarnika; za lica u državi članici EU i Opšta uredba o zaštiti podataka.
  // 5.3.0 — potvrda o uplati se briše i kada Fondacija utvrdi da donacija nije primljena.
  // 5.3.1 — čl. 29 st. 1, 3 i 5: pristanak na prikaz uz vaučer ukinut; zapis o poništenju
  // prikazuje se kao svaki zapis, osnov je ugovor (odluka vlasnika 07.12.2026).
  // 5.3.2 — bez izjave pre poziva (O3); kandidat vidi pseudonime uz razmene (O4); čl. 24: ime i
  // prezime na profilu, oznaka „ime potvrđeno“ (O5); pristanak: verzija i trenutak, pun tekst
  // samo u programima podrške (O6). Odluke vlasnika 08.12.2026.
  // 5.3.4 — čl. 22 st. 4: partnerstvo je Glava V Pravilnika o pokroviteljstvu i donacijama
  // (prenumeracija posle brisanja glave o pranju novca, odluka vlasnika 09.12.2026).
  // 5.3.5 — čl. 18: preporuka sa tekstom do 200 znakova, prikazuje se sa pseudonimom autora
  // (odluka vlasnika 09.12.2026).
  // 5.3.6 — glava VIII svedena na čl. 33 (maloletna lica), raniji čl. 39–49 su čl. 34–44; čl. 8
  // st. 4: jedno polje za potvrdu, dva zapisa (odluka vlasnika 18.12.2026).
  // 5.3.9 — čl. 16 st. 8: podaci sa spiska brišu se i kad korisnika po isteku roka za poziv
  // skine član Kola koji je poziv otvorio (odluka vlasnika 22.12.2026).
  // 5.4.1 — čl. 34 st. 3 t. 5: upozorenja Fondaciji idu mejlom odmah ili u dnevnom pregledu, koji
  // se u bazi čuva 30 dana (odluka vlasnika 23.12.2026).
  // 5.4.2 — čl. 25: domaća hrana i mapa (adresa po izboru); čl. 22: broj firme iz BiH i Crne Gore.
  // 5.4.3 — čl. 25 st. 1 i 2: oznaku domaće hrane na zatečen oglas može da stavi Fondacija.
  // 5.4.6 — čl. 4 i 38: lice iz bilo koje države; čl. 22: broj firme iz druge države bez nabrajanja; čl. 38 st. 4: nadzorni organ u Hrvatskoj.
  // 5.4.7 — čl. 22, 23, 24 i 29: upis bez odnosa i sedišta, bez fotografije cenovnika; vaučer potvrđuje samo ko vodi upis; čl. 16 st. 1 (24.12.2026).
  // 5.4.8 — čl. 6 i 7: mesto je podatak naloga (osnov: ugovor), ne dobrovoljan; čl. 37: briše se prestankom statusa.
  // 5.5.1 — čl. 22 st. 3: vaučeri u ponudi prikazuju se i na profilu onoga ko vodi upis (26.12.2026).
  // 5.5.5 — čl. 15 st. 4: „Nismo se upoznali lično“ na spisku razmena beleži izbor i vreme (31.12.2026).
  // 5.5.8 — čl. 29: radnik koji očitava vaučere; izjava o povezanosti sa davaocem ukinuta (31.12.2026).
  // 5.6.2 — čl. 6 st. 1: uz nalog se vodi i izabrana jedinica prikaza POEN-a (01.01.2027).
  // 5.6.5 — čl. 6 st. 1: „izabrani oblik prikaza“ umesto „izabrana jedinica“ (01.01.2027).
  verzija: "5.6.5",
  fajl: "politika_5_6_5.md",
};

/**
 * Izjava o prihvatanju rizika (rizici čl. 2 st. 1: prihvata se registracijom,
 * zajedno sa Uslovima korišćenja).
 *
 * 🔴 Odluka vlasnika 12 (set 5.0): Izjava se prihvata ISTIM poljem kao Uslovi, bez nove
 * kvačice i bez nove vrste zapisa. Od seta 5.3.6 pri registraciji postoji jedno polje sa
 * tekstom vlasnika (godine, Uslovi, Politika); Izjava se prihvata kroz Uslove (čl. 6 st. 3). Verzija Izjave zato ulazi u snimljen
 * tekst reda `USLOVI_KORISCENJA` (`tekstPristankaNaAkt` u `pristanak.ts`), a ne u
 * zaseban red. Pri bumpu Izjave menja se i ovo (brana `pristanak-izvor.test.ts`).
 */
export const AKT_RIZICI: Akt = {
  // 5.0.0 — prvi put uz kvačicu za Uslove pri registraciji i u gejtu.
  // 5.1.1 — čl. 5 st. 3 i čl. 7 t. 4: koeficijent jednako zavisi od sopstvenog i tuđeg
  // doprinosa; otpis slobodnog ZRNA može dati i manje POEN-a nego što je utrošeno.
  // 5.1.5 — čl. 4 st. 2 i 4, čl. 5 st. 1, čl. 18 t. 2: ZRNO je zapis po definiciji iz
  // Pravilnika čl. 2 t. 7, ne „obračunska jedinica” ni „evidencija položaja”.
  // 5.2.3 — statusi: kandidat Kola i gost Kola (odluka vlasnika 01.12.2026).
  // 5.3.2 — dinar kao mera u jednom smeru (O1); osnivački udeo 24% (O7); bez rečenice o
  // dobrovoljnim merama (O10). Odluke vlasnika 08.12.2026.
  // 5.3.4 — čl. 17 st. 3 (mere o pranju novca iz Pravilnika o pokroviteljstvu) brisan sa
  // glavom koju je pominjao (odluka vlasnika 09.12.2026).
  verzija: "5.3.7",
  fajl: "rizici_5_3_7.md",
};

/**
 * Verzija teksta kojim se traži pristanak na analitičke kolačiće.
 *
 * 🔴 Nije verzija akta nego samog obaveštenja u banneru. Podiže se kad se tekst
 * promeni ili kad se promeni ono na šta se pristaje (drugi alat, druga svrha) —
 * i tada se svi koji su odlučivali po starom tekstu pitaju ponovo. Bez toga
 * „pristao je" prestaje da znači išta posle prve izmene.
 */
export const VERZIJA_PRISTANKA_KOLACICI = "1";
