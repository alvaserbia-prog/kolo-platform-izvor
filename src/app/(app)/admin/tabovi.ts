// Zaseban modul (bez "use client") da bi server stranica mogla da uveze niz
// kao pravu vrednost — uvoz iz client fajla u produkcijskom SSR build-u daje
// client-reference proxy, pa ADMIN_TABOVI.includes puca.
// „nadzor" = automat (RizikNalaz, noćni radnik); na ekranu se tab zove „Provere"
// (set 4.8.2), a identifikator `nadzor` ostaje zbog starih linkova (pravilo 12). „odluke" = ljudska prijava —
// nadzorni predmeti koje su otvorili nadzornici (dokaz stvarnosti 4.2.0, čl. 11a).
// Dva različita posla, namerno dva taba.
// „prvi-oglasi" = odobravanje doprinosa iz Pravilnika čl. 38 za naloge bez potvrde. Nije
// moderacija (to je „pijaca"): oglas ostaje, odlučuje se samo o 1.000 POEN.
// „razmene" = prijave da razmena povodom prepisa POEN-a nije ispunjena. Ni to
// nije moderacija: odlučuje se o zapisu POEN-a, ne o sadržaju oglasa.
// „nabavke" = sprovođenje kolektivne nabavke: ponude, kalkulacija, red, plaćanje i
// potvrda preuzimanja. Nije moderacija („pijaca"), nije prigovor („prigovori") i
// nije odluka o prepisu POEN-a („razmene") — ovde se troše dinarska sredstva i gasi
// POEN po iskorišćenju (Pravilnik čl. 18 i 47).
// „politika" = kada se traži pristanak na nove akte (nova `PolitikaVerzija`) —
// odluka vlasnika, ne posledica svakog bumpa. Samo superadmin.
// „zadruge" = upis zadruga, zadrugari i zapisi zadruge sa osnovom, u ime zadruge
// po njenom nalogu (Pravilnik o zadrugama čl. 15).
// „domaca-hrana" = pregled tri oglasa proizvođača domaće hrane i doprinos od 5.000 POEN-a.
// „lanci" = program raspodele hrane i lanac proizvodnje i distribucije (nabavke Glave X i XI):
// poziv, prijave, partije, upis odluke o lancu (samo superadmin), potvrde karika, izveštaj.
// „tim-kola" = upis odluke UO o otvaranju i zatvaranju odseka Tima Kola, zaključen ugovor o
// volontiranju, prestanak i koordinator (operativni čl. 26–31). Bez POEN-a (čl. 31).
// „danas" = prvi ekran (krug 12, odluka vlasnika 20.12.2026): „Čeka te" i Aktivnost (samo
// superadmin). „dashboard" je kartica „Pregled": od 25.12.2026. nosi i merenje
// (raniji „levak"), pa `?tab=levak` vodi na nju.
export const ADMIN_TABOVI = ["danas", "dashboard", "programi", "ped", "pokrovitelji", "donacije", "prigovori", "korisnici", "pijaca", "prvi-oglasi", "domaca-hrana", "potvrde", "razmene", "nabavke", "lanci", "zadruge", "emisija", "osnivaci", "vesti", "obavestenja", "politika", "audit", "aktivnost", "levak", "nadzor", "odluke", "tim-kola"] as const;
export type Tab = (typeof ADMIN_TABOVI)[number];
