#!/usr/bin/env node
/**
 * Provera pariteta i18n ključeva: sr.json je izvor istine; en.json, hu.json i
 * (opciono) ostali moraju imati ISTE leaf ključeve — ni manje ni više.
 * Pada (exit 1) ako neki ključ nedostaje ili je višak. Pozvati iz CI i lokalno.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MESSAGES = join(ROOT, "messages");
const IZVOR = "sr";
// sr-Cyrl nema fajl (transliteracija), ne proverava se.
// Namespace "admin" u ru.json OSTAJE srpski po odluci vlasnika; to ne remeti
// paritet jer se porede KLJUČEVI, ne vrednosti. NE dodavati izuzetke ovde —
// time bi se izgubila zaštita nad ostalim namespace-ovima.
const CILJEVI = ["en", "ru", "hr", "hu", "bs", "sk", "mk", "de", "it", "es", "fr", "el", "sl", "cs"];

function leafKeys(obj, prefix = "") {
  let keys = [];
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys = keys.concat(leafKeys(v, prefix + k + "."));
    } else {
      keys.push(prefix + k);
    }
  }
  return keys;
}

function load(locale) {
  return JSON.parse(readFileSync(join(MESSAGES, `${locale}.json`), "utf8"));
}

function flat(locale) {
  const obj = load(locale);
  const out = {};
  for (const k of leafKeys(obj)) {
    out[k] = k.split(".").reduce((o, p) => o[p], obj);
  }
  return out;
}

/**
 * Vrednosti koje SMEJU biti iste kao engleske — nisu neprevedene, nego se ne
 * prevode: lična imena, nazivi brendova, oznake i puka interpunkcija. Držati
 * spisak kratkim; sve ostalo što je identično engleskom je propušten prevod.
 */
const DOZVOLJENO_ISTO_KAO_EN = new Set([
  // „email“, „total“ i „dinars“ pišu se isto (ru/it/el, es/fr).
  "postaniPokrovitelj.fali_kontaktEmail",
  "postaniPokrovitelj.dobra_ukupno",
  "postaniPokrovitelj.dobra_sazetak",
  "postaniPokrovitelj.dobra_cena_odnos",
  // Slovački „Menu“ i godina bez tačke („2026“) pišu se isto kao engleski.
  "header.aria_meni",
  "oNama.status_datum",
  "oSistemu.topla_voda_citat_izvor",
  "oSistemu.margaret_izvor",
  // Jedinica u polju za iznos na obrascu oglasa: „POEN" je ime, mađarski je isti kao engleski.
  "pijaca.cena_jedinica",
  // Naslovi stranica čiji se naziv ne prevodi („DPIA", „Whitepaper"); razlika
  // prema srpskom je samo separator (· naspram —), pa hu slučajno ispadne
  // identičan engleskom.
  "pravne.meta_dpia_title",
  "pravne.meta_whitepaper_title",
  // „{prvi} / {ostali} POEN" — samo parametri i jedinica, pa je mađarski isti kao engleski.
  "kakoFunkcionisePage.n9_iznos",
  // Broj i jedinica POEN: mađarski posle broja zadržava jedninu („8 POEN“), pa je
  // oblik isti kao engleski, gde je „POEN“ ime i nema množine.
  "common.poen_n",
  "common.poen_jedinica",
  "common.poen_iznos",
  "vauceri.poen_po_vauceru_n",
]);

/**
 * Reči koje su na JEDNOM jeziku tačan prevod, a slučajno se pišu isto kao engleski.
 * Drže se po jeziku, da izuzetak za nemački ne pokrije propušten prevod na drugom.
 */
const ISTO_KAO_EN_PO_JEZIKU = {
  // „Details“, „Phase 1“, „Version“, „System“, „Software“, „Cookies“, „Sponsor“, „Mediation“ i „POEN“.
  de: new Set([
    "common.detalji",
    "sistem.faza_1",
    "sistem.faza_2",
    "pravne.verzija",
    "javneKomponente.footer_sistem",
    "javneKomponente.footer_softver_label",
    "javneKomponente.footer_link_kolacici",
    "landing.sta_2_istakni",
    "zajednickoDobroPage.softver_naslov",
    "doprinosOglasi.detalji",
    "politikaPrihvati.verzija_label",
    "pravilnikPrihvati.verzija_label",
    "vauceri.potvrda_davalac",
    "timKola.odsek.MEDIJACIJA.naziv",
  ]),
  // „Email“, „Cookies“ i „POEN“ (na grčkom latinicom i bez množine, odluka vlasnika 24.12.2026).
  el: new Set([
    "login.email",
    "zaboravljenaLozinka.email",
    "registracija.email",
    "javneKomponente.footer_link_kolacici",
    "landing.sta_2_istakni",
  ]),
  // „OK“, „Software“ i „Cookies“ se na češkom pišu isto.
  cs: new Set([
    "common.u_redu",
    "javneKomponente.footer_softver_label",
    "javneKomponente.footer_link_kolacici",
    "zajednickoDobroPage.softver_naslov",
  ]),
  // „Home“, „OK“, „Email“, „Password“, „Nickname“, „Zoom“, „Software“, „Partnership“, „Sponsor“, „Media“ i „POEN“.
  it: new Set([
    "nav.pocetna",
    "common.u_redu",
    "login.email",
    "login.lozinka",
    "zaboravljenaLozinka.email",
    "registracija.email",
    "registracija.pseudonim",
    "registracija.lozinka",
    "sistem.col_pseudonim",
    "profil.pseudonim_label",
    "profil.crop_zoom",
    "profil.trx_partnerstvo",
    "javneKomponente.nav_pocetna",
    "javneKomponente.footer_softver_label",
    "landing.sta_2_istakni",
    "zajednickoDobroPage.softver_naslov",
    "postaniPokrovitelj.tab_partnerstvo",
    "postaniPokrovitelj.partnerstvo_naslov",
    "vauceri.potvrda_davalac",
    "timKola.odsek.MEDIJI.naziv",
  ]),
  // „Total“, „Error“, „Zoom“, „visible“, „Software“, „Cookies“ i „POEN“.
  es: new Set([
    "sistem.ukupno",
    "verifikacija.greska_opsta",
    "profil.crop_zoom",
    "profil.vidljivo",
    "glasanje.greska_generic",
    "javneKomponente.footer_softver_label",
    "javneKomponente.footer_link_kolacici",
    "landing.sta_2_istakni",
    "zajednickoDobroPage.softver_naslov",
    "pijaca.greska",
    "pijaca.greska_generalna",
    "postaniPokrovitelj.greska",
    "doprinosOglasi.greska",
    "nadzor.greska",
    "greske.greska",
    "vauceri.potvrda_zbir",
  ]),
  // Francuski i engleski dele mnogo reči: „Messages“, „Description“, „Date“, „Version“, „Phase 1“, „Photos“, „Contact“…
  fr: new Set([
    "pijaca.kategorije_grupa_usluge",
    "nav.poruke",
    "header.obavestenja",
    "header.aria_poruke",
    "header.aria_notifikacije",
    "common.opis",
    "sistem.faza_1",
    "sistem.faza_2",
    "sistem.fondacija_col_opis",
    "sistem.programi_zbir_program",
    "sistem.col_datum",
    "sistem.racun_dinara",
    "novcanik.filter_emisije",
    "novcanik.col_datum",
    "novcanik.send_opis",
    "profil.crop_zoom",
    "profil.vidljivo",
    "profil.trx_verifikacija",
    "profil.oglas_aktivan",
    "poruke.naslov",
    "pravne.dokumentacija",
    "pravne.verzija",
    "pravne.meta_whitepaper_desc",
    "javneKomponente.nav_kontakt",
    "javneKomponente.footer_link_faq",
    "javneKomponente.footer_link_kolacici",
    "landing.kome_5_naslov",
    "landing.statistike_clan",
    "landing.sta_2_istakni",
    "oNama.kontakt_tag",
    "oSistemu.svg_udruzenja",
    "osnivackiDoprinosPage.col_datum",
    "cestoPage.meta_title",
    "cestoPage.naslov",
    "pijaca.opis_label",
    "pijaca.slike_label",
    "pijaca.opis_label_obavezno",
    "pijaca.slike_label_obavezno",
    "postaniPokrovitelj.dobra_vrsta_usluga",
    "postaniPokrovitelj.pravni_oblik_PREDUZETNIK",
    "postaniPokrovitelj.pravni_oblik_UDRUZENJE",
    "doprinosOglasi.datum",
    "doprinosOglasi.uc_primedbe",
    "nadzor.predmet_potvrda",
    "politikaPrihvati.verzija_label",
    "pravilnikPrihvati.verzija_label",
    "transakcije.program",
    "vauceri.potvrda_zbir",
    "pomoc.vodic_naslov",
    "pomoc.faq_naslov",
    "lanac.hrana_djubrenje",
    "timKola.odseka_n",
    "stranaPoen.kraj_pitanja",
    "stranaPetStvari.licence_naslov",
    "pozivnica.blok_naslov",
    "pozivnica.vodic_oznaka",
  ]),
};

/**
 * Namespace-ovi koji se NE prevode — postoje ISKLJUČIVO u `sr.json`, a
 * `src/i18n/request.ts` ih dodaje svakom drugom jeziku pri učitavanju poruka.
 *
 * `admin` = panel UO Fondacije: terminologija mu preslikava akte, a merodavan je
 * srpski original. Uz to akti namerno razdvajaju institute koje prevod lako slepi
 * u jednu reč (prigovor / prijava razmene / prijava oglasa / nadzorni predmet), pa
 * bi loš prevod vodio ka odluci po pogrešnom institutu.
 *
 * 🔴 Do 2026-09-13 je namespace stajao u sva četiri prevoda i tražio identičnu
 * srpsku vrednost. To se nije održavalo: bio je NAPOLA preveden (177 od 450
 * ključeva u en/ru/hu, 80 u hr), pa je isti red tabova glasio „Overview, Members,
 * … Razmene, Nabavke" — noviji ekrani su ulazili na srpskom jer ih niko ne
 * prevodi. Izostavljanjem iz prevoda razlika fizički ne može da nastane.
 */
const NEPREVEDENI_NS = ["admin"];
const jeNeprevedeni = (k) => NEPREVEDENI_NS.some((ns) => k === ns || k.startsWith(ns + "."));

// Ključevi koji se od ciljnih jezika OČEKUJU. Neprevedeni namespace nije među
// njima — u prevodu ne sme ni da postoji (proverava se zasebno, ispod).
const izvorKeys = new Set(leafKeys(load(IZVOR)).filter((k) => !jeNeprevedeni(k)));
const srV = flat(IZVOR);
const enV = flat("en");
let greske = 0;

for (const cilj of CILJEVI) {
  const ciljKeys = new Set(leafKeys(load(cilj)));
  const nedostaje = [...izvorKeys].filter((k) => !ciljKeys.has(k));
  const visak = [...ciljKeys].filter((k) => !izvorKeys.has(k));
  if (nedostaje.length || visak.length) {
    greske++;
    console.error(`\n✗ ${cilj}.json nije usklađen sa ${IZVOR}.json:`);
    if (nedostaje.length)
      console.error(`  Nedostaje (${nedostaje.length}): ${nedostaje.slice(0, 30).join(", ")}${nedostaje.length > 30 ? " …" : ""}`);
    if (visak.length)
      console.error(`  Višak (${visak.length}): ${visak.slice(0, 30).join(", ")}${visak.length > 30 ? " …" : ""}`);
  } else {
    console.log(`✓ ${cilj}.json — paritet OK (${ciljKeys.size} ključeva)`);
  }

  // Paritet ključeva NE hvata neprevedenu vrednost. Mađarski je tako godinu dana
  // vukao 893 engleske rečenice (34% fajla) uz „paritet OK" — ključ je postojao,
  // sadržaj je bio engleski. Vrednost identična engleskoj, a različita od srpske,
  // znači da je red prekopiran iz en.json i nikad preveden.
  if (cilj !== "en") {
    const ciljV = flat(cilj);
    const neprevedeno = [...ciljKeys].filter(
      (k) =>
        !DOZVOLJENO_ISTO_KAO_EN.has(k) &&
        !ISTO_KAO_EN_PO_JEZIKU[cilj]?.has(k) &&
        typeof enV[k] === "string" &&
        ciljV[k] === enV[k] &&
        ciljV[k] !== srV[k],
    );
    if (neprevedeno.length) {
      greske++;
      console.error(
        `\n✗ ${cilj}.json — ${neprevedeno.length} vrednost(i) je ostalo na engleskom: ${neprevedeno.slice(0, 20).join(", ")}${neprevedeno.length > 20 ? " …" : ""}`,
      );
      console.error(`  Prevedi ih, ili dodaj u DOZVOLJENO_ISTO_KAO_EN ako se namerno ne prevode (imena, brendovi).`);
    }
  }

  // Obrnut smer: namespace koji se ne prevodi ne sme ni da POSTOJI u prevodu.
  // Ranije se tražila identična srpska vrednost; time je ista rečenica živela pet
  // puta i razilazila se pri svakoj zameni. Sada je nema — `request.ts` je dodaje.
  const visakNS = [...ciljKeys].filter(jeNeprevedeni);
  if (visakNS.length) {
    greske++;
    console.error(
      `\n✗ ${cilj}.json — ${visakNS.length} ključ(eva) iz [${NEPREVEDENI_NS.join(", ")}] ne sme da postoji u prevodu: ${visakNS.slice(0, 20).join(", ")}${visakNS.length > 20 ? " …" : ""}`,
    );
    console.error(`  Obriši ih — taj namespace živi samo u ${IZVOR}.json, a dodaje ga src/i18n/request.ts.`);
  }
}

if (greske) {
  console.error(`\n${greske} jezik(a) nije usklađeno. Dopuni/ukloni ključeve.`);
  process.exit(1);
}
console.log("\nSvi jezici usklađeni sa izvorom.");
