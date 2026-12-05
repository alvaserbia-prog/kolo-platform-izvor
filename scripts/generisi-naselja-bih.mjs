// Generator za src/lib/naselja-bih.ts — naselja Bosne i Hercegovine sa koordinatama.
//
// Ulazi:
//   1. GeoNames places dump za BiH (https://download.geonames.org/export/dump/BA.zip,
//      licenca CC BY 4.0) — tab-razdvojen „geonames dump” (ime u koloni 2, lat/lng u
//      kolonama 5 i 6, klasa u 7, kod u 8, stanovništvo u 15).
//   2. Wikidata (CC0) — TSV iz upita ispod: naselja u BiH sa stanovništvom i tačkom.
//
//      SELECT ?item ?pop ?coord ?l (LANG(?l) AS ?lang) WHERE {
//        ?item wdt:P17 wd:Q225; wdt:P1082 ?pop; wdt:P625 ?coord; wdt:P31 ?tip.
//        VALUES ?tip { wd:Q486972 wd:Q532 wd:Q3957 wd:Q515 wd:Q3257686 wd:Q16085106 wd:Q2706302 }
//        ?item rdfs:label ?l. FILTER(LANG(?l) IN ("bs","sh","hr","sr-el","en"))
//        FILTER(?pop >= 400) }
//
// Pokretanje:
//   node scripts/generisi-naselja-bih.mjs <BA.txt> <wikidata.tsv>
//
// Izbor: sedišta opština i gradova (GeoNames PPLC/PPLA*) uvek; ostala naselja kad
// imaju bar MIN_STANOVNIKA stanovnika u jednom od izvora. Obuhvat je namerno sličan
// spisku za Srbiju (`naselja-srbije.ts`): ko ne nađe svoje selo, bira najbliže veće
// mesto. Kod istoimenih naselja ostaje veće (sedište ima prednost).

import fs from "node:fs";

const MIN_STANOVNIKA = 400;
// Okvir BiH — zaštita od pogrešno upisane tačke u izvoru.
const U_BIH = (lat, lng) => lat >= 42.5 && lat <= 45.3 && lng >= 15.7 && lng <= 19.7;

const [placesPath, wikidataPath] = process.argv.slice(2);
if (!placesPath || !wikidataPath) {
  console.error("Upotreba: node scripts/generisi-naselja-bih.mjs <BA.txt> <wikidata.tsv>");
  process.exit(1);
}

function normalizuj(s) {
  return s
    .toLowerCase()
    .replace(/[čć]/g, "c")
    .replace(/š/g, "s")
    .replace(/ž/g, "z")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

// Samo latinica sa našim slovima, razmak, crtica i tačka („Sv. Petar”).
const ISPRAVNO_IME = /^[A-Za-zČĆŠŽĐčćšžđ][A-Za-zČĆŠŽĐčćšžđ .'-]*$/;

/** kljuc → { naziv, lat, lng, stanovnika, sediste } */
const naselja = new Map();
function dodaj(naziv, lat, lng, stanovnika, sediste) {
  naziv = naziv.replace(/\s*\([^)]*\)\s*$/, "").split(",")[0].replace(/\s+/g, " ").trim();
  if (!naziv || !ISPRAVNO_IME.test(naziv)) return;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !U_BIH(lat, lng)) return;
  const kljuc = normalizuj(naziv);
  const staro = naselja.get(kljuc);
  const novo = { naziv, lat, lng, stanovnika, sediste };
  if (!staro) return void naselja.set(kljuc, novo);
  // Isto ime: sedište ima prednost, pa veće naselje. Isto naselje iz dva izvora
  // (tačke na par kilometara) spaja se — ostaje veći broj stanovnika.
  const blizu = Math.abs(staro.lat - lat) < 0.05 && Math.abs(staro.lng - lng) < 0.05;
  if (blizu) {
    staro.stanovnika = Math.max(staro.stanovnika, stanovnika);
    staro.sediste = staro.sediste || sediste;
    // Ime sa dijakriticima ima prednost nad „ošišanim” („Brcko” → „Brčko”).
    if (/[ČĆŠŽĐčćšžđ]/.test(naziv) && !/[ČĆŠŽĐčćšžđ]/.test(staro.naziv)) staro.naziv = naziv;
    return;
  }
  if ((sediste && !staro.sediste) || (sediste === staro.sediste && stanovnika > staro.stanovnika)) {
    naselja.set(kljuc, novo);
  }
}

// 1) GeoNames
for (const red of fs.readFileSync(placesPath, "utf8").split("\n")) {
  const k = red.split("\t");
  if (k.length < 15 || k[6] !== "P") continue;
  const kod = k[7];
  if (["PPLQ", "PPLH", "PPLW", "PPLX", "PPLL", "PPLF", "PPLS"].includes(kod)) continue;
  const sediste = ["PPLC", "PPLA", "PPLA2", "PPLA3", "PPLA4"].includes(kod);
  const stanovnika = Number(k[14]) || 0;
  if (!sediste && stanovnika < MIN_STANOVNIKA) continue;
  dodaj(k[1], Number(k[4]), Number(k[5]), stanovnika, sediste);
}

// 2) Wikidata — jedna stavka ima više oznaka; bira se bs, pa sh, hr, sr-el, en.
const REDOSLED = ["bs", "sh", "hr", "sr-el", "en"];
const stavke = new Map();
for (const red of fs.readFileSync(wikidataPath, "utf8").split("\n").slice(1)) {
  const k = red.split("\t");
  if (k.length < 5) continue;
  const tacka = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(k[2]);
  const oznaka = /^"(.*)"@/.exec(k[3]);
  if (!tacka || !oznaka) continue;
  const jezik = k[4].replace(/"/g, "");
  const s = stavke.get(k[0]) ?? { pop: 0, lat: Number(tacka[2]), lng: Number(tacka[1]), oznake: {} };
  s.pop = Math.max(s.pop, Number(k[1]) || 0);
  s.oznake[jezik] = oznaka[1];
  stavke.set(k[0], s);
}
for (const s of stavke.values()) {
  const jezik = REDOSLED.find((j) => s.oznake[j]);
  if (!jezik || s.pop < MIN_STANOVNIKA) continue;
  dodaj(s.oznake[jezik], s.lat, s.lng, s.pop, false);
}

const lista = [...naselja.values()].sort((a, b) => a.naziv.localeCompare(b.naziv, "sr-Latn"));
const redovi = lista.map((n) => `  ${JSON.stringify(n.naziv)}: [${n.lat.toFixed(4)}, ${n.lng.toFixed(4)}],`);
const izlaz = `// GENERISANO skriptom scripts/generisi-naselja-bih.mjs — ne uređivati ručno.
// Naselja Bosne i Hercegovine sa koordinatama (izvori: GeoNames, CC BY 4.0; Wikidata, CC0).
// Sedišta opština i gradova i naselja sa bar ${MIN_STANOVNIKA} stanovnika: ${lista.length} naselja.
// Naziv je ovde BEZ oznake države; oznaku „ (BiH)” dodaje \`drzava-pravila.ts\`.

export const NASELJA_BIH_KOORDINATE: Record<string, readonly [number, number]> = {
${redovi.join("\n")}
};

export const NASELJA_BIH: string[] = Object.keys(NASELJA_BIH_KOORDINATE);
`;
fs.writeFileSync(new URL("../src/lib/naselja-bih.ts", import.meta.url), izlaz);
console.log(`Upisano ${lista.length} naselja (sedišta: ${lista.filter((n) => n.sediste).length}).`);
