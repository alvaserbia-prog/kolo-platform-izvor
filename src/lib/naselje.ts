// Razrešavanje unetog mesta u naziv iz šifarnika naselja (`naselja-srbije.ts` i,
// za državu kojoj je sistem otvoren po čl. 53 Pravilnika, `naselja-bih.ts`).
//
// ZAŠTO POSTOJI: polje „mesto/lokacija" je do sada bilo SLOBODAN TEKST — padajuća
// lista je samo predlagala naselja, a `onChange` je upisivao svaki otkucani znak.
// Tako je nastalo „Stanišić (Sombor)": čovek je hteo da bude jasan i upisao je i
// selo i opštinu. Formalno bezazleno, praktično nije: takav zapis ne pogađa nijedno
// naselje iz šifarnika, pa mu se ne mogu izračunati koordinate (udaljenost na
// Pijaci), niti se poklapa sa filterom po mestu.
//
// Zato je izbor mesta sada JEDNA stavka iz šifarnika, svuda isto (kartica jemstva
// je to već tražila). Ovaj modul je jedino mesto gde se ta provera radi — dele ga
// klijentska pretraga (`LokacijaSearch`), API rute i obračun udaljenosti.

import { NASELJA_SRBIJE } from "./naselja-srbije";
import { NASELJA_BIH } from "./naselja-bih";
import {
  DODATA_BIH, DRUGI_ZAPISI_BIH, DRUGI_ZAPISI_SRBIJA, NEJASNA_BIH, NEJASNA_SRBIJA, OPSTINE_BIH, OPSTINE_SRBIJE,
} from "./naselja-opstine";
import { bezOznakeDrzave, drzavaMesta, drzavaSaSpiska, mestoVanSrbije, saOznakomDrzave } from "./drzava-pravila";
import { GRAD_BEOGRAD, opstinaUBeogradu } from "./beograd-pravila";

/**
 * Naselja Bosne i Hercegovine u obliku u kome se čuvaju: sa oznakom države u nazivu
 * („Sarajevo (BiH)”). Po oznaci se zna država mesta (`drzavaMesta`), a istoimena
 * naselja dve države ostaju dve različite stavke („Bistrica” i „Bistrica (BiH)”).
 */
const SVA_BIH: string[] = [...NASELJA_BIH, ...DODATA_BIH.split("|").filter(Boolean)]
  .sort((a, b) => a.localeCompare(b, "sr-Latn"));

export const NASELJA_BIH_SA_OZNAKOM: string[] = SVA_BIH.map((n) => saOznakomDrzave(n, "BA"));

/** Ceo šifarnik za izbor mesta: Srbija, pa države kojima je sistem otvoren. */
export const SVA_NASELJA: string[] = [...NASELJA_SRBIJE, ...NASELJA_BIH_SA_OZNAKOM];

const izSpiska = (s: string) => s.split("|").filter(Boolean);
const uBiH = (s: string) => izSpiska(s).map((n) => saOznakomDrzave(n, "BA"));

/**
 * Goli nazivi koje nose dva mesta („Lukavica”). Ostaju u bazi uz zatečene naloge i oglase,
 * ali se ne nude: kod njih se traži izbor mesta sa opštinom (odluka vlasnika 22.12.2026).
 */
export const NEJASNA_MESTA: ReadonlySet<string> = new Set([...izSpiska(NEJASNA_SRBIJA), ...uBiH(NEJASNA_BIH)]);

export function jeNejasno(mesto: string | null | undefined): boolean {
  return !!mesto && NEJASNA_MESTA.has(mesto);
}

const NE_NUDI_SE = new Set([...NEJASNA_MESTA, ...izSpiska(DRUGI_ZAPISI_SRBIJA), ...uBiH(DRUGI_ZAPISI_BIH)]);

/** Ono što se nudi u izboru mesta. */
export const PONUDA_SRBIJE: string[] = NASELJA_SRBIJE.filter((n) => !NE_NUDI_SE.has(n));
export const PONUDA_BIH: string[] = NASELJA_BIH_SA_OZNAKOM.filter((n) => !NE_NUDI_SE.has(n));

/**
 * Srpska ćirilica → latinica (mala slova). Šifarnik je na latinici, a tastatura
 * na telefonu je često ćirilična: „Апатин" do sada nije pogađao nijedno naselje.
 */
const CIRILICA: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i",
  ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r",
  с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š",
};

/** Ćirilični unos prevodi u latinicu; latinica ostaje kakva jeste. */
export function presloviCirilicu(s: string): string {
  return s.toLowerCase().replace(/[\u0400-\u04ff]/g, (z) => CIRILICA[z] ?? z);
}

/**
 * Mala slova, ćirilica preslovljena u latinicu, bez srpskih dijakritika, sažeti
 * razmaci — za poređenje unosa.
 */
export function normalizujNaselje(s: string): string {
  return presloviCirilicu(s)
    .replace(/[čć]/g, "c")
    .replace(/š/g, "s")
    .replace(/ž/g, "z")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

// Pune se pri prvoj upotrebi (`opstinaMesta`), pa i pre gradnje indeksa ispod.
var opstineSrbije: Map<string, string> | undefined;
var opstineBih: Map<string, string> | undefined;

// normalizovan naziv → kanonski zapis iz šifarnika („stanisic" → „Stanišić")
const INDEKS: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const naselje of NASELJA_SRBIJE) {
    const kljuc = normalizujNaselje(naselje);
    if (!m.has(kljuc)) m.set(kljuc, naselje);
  }
  // Naselje van Srbije pogađa se punim nazivom sa oznakom („sarajevo (bih)”), a golim
  // imenom samo kad u Srbiji nema istoimenog naselja: „Sarajevo” → „Sarajevo (BiH)”,
  // ali „Bistrica” ostaje Bistrica u Srbiji.
  SVA_BIH.forEach((golo, i) => {
    const saOznakom = NASELJA_BIH_SA_OZNAKOM[i];
    m.set(normalizujNaselje(saOznakom), saOznakom);
    const kljuc = normalizujNaselje(golo);
    if (!m.has(kljuc)) m.set(kljuc, saOznakom);
  });
  // Ono što piše u izboru („Lukavica (Tutin, Srbija)”) takođe se razrešava.
  for (const naselje of [...PONUDA_SRBIJE, ...PONUDA_BIH]) {
    const kljuc = normalizujNaselje(oznakaMesta(naselje));
    if (!m.has(kljuc)) m.set(kljuc, naselje);
  }
  return m;
})();

/** Mesto → opština, iz spiska grupisanog po opštinama (`naselja-opstine.ts`). */
function opstineMesta(po: Record<string, string>): Map<string, string> {
  const m = new Map<string, string>();
  for (const [opstina, spisak] of Object.entries(po)) {
    for (const z of spisak.split("|")) m.set(z.endsWith("*") ? `${z.slice(0, -1)} (${opstina})` : z, opstina);
  }
  return m;
}

/** Opština mesta iz šifarnika; `undefined` kad je ne znamo. */
export function opstinaMesta(mesto: string): string | undefined {
  opstineSrbije ??= opstineMesta(OPSTINE_SRBIJE);
  opstineBih ??= opstineMesta(OPSTINE_BIH);
  return drzavaMesta(mesto) === "BA" ? opstineBih.get(bezOznakeDrzave(mesto)) : opstineSrbije.get(mesto);
}

/** Naziv bez opštine i države: „Lukavica (Gračanica) (BiH)” → „Lukavica”. */
export function goloIme(mesto: string): string {
  return bezOznakeDrzave(mesto).replace(/\s*\([^)]*\)$/, "");
}

/**
 * Kako mesto piše u izboru (odluka vlasnika 22.12.2026): uvek sa državom, a uz nju
 * i opština kad se zove drugačije — „Lukavica (Tutin, Srbija)”, „Sombor (Srbija)”,
 * „Lukavica (Gračanica, BiH)”. Mesto van šifarnika već nosi državu u nazivu.
 */
export function oznakaMesta(mesto: string): string {
  const drzava = drzavaMesta(mesto);
  if (drzava === "OSTALE") return mesto;
  const uBeogradu = drzava === "RS" ? opstinaUBeogradu(mesto) : undefined;
  if (uBeogradu) {
    const selo = mesto.replace(` (${uBeogradu})`, "");
    return selo === uBeogradu ? `${selo} (Beograd, Srbija)` : `${selo} (${uBeogradu}, Beograd, Srbija)`;
  }
  const zemlja = drzava === "BA" ? "BiH" : "Srbija";
  const opstina = opstinaMesta(mesto);
  let ime = bezOznakeDrzave(mesto).replace(/ \(varošica\)$/, "");
  if (opstina && ime.endsWith(` (${opstina})`)) ime = ime.slice(0, -(opstina.length + 3));
  const zagrada = /^(.*) \(([^)]*)\)$/.exec(ime); // „Glogovac (KiM)”
  if (zagrada) return `${zagrada[1]} (${zagrada[2]}, ${zemlja})`;
  return opstina && normalizujNaselje(opstina) !== normalizujNaselje(ime)
    ? `${ime} (${opstina}, ${zemlja})`
    : `${ime} (${zemlja})`;
}

/** Kao `razresiNaselje`, ali samo u Bosni i Hercegovini — za izbor sa državom BiH. */
export function razresiNaseljeUBiH(unos: string): string | null {
  for (const kandidat of [unos, `${unos}, BiH`]) {
    const naselje = razresiNaselje(kandidat);
    if (naselje && drzavaMesta(naselje) === "BA") return naselje;
  }
  return null;
}

/**
 * Vraća kanonski naziv naselja za uneti tekst, ili `null` ako nije prepoznat.
 *
 * Toleriše se ono što je očigledno jedno mesto zapisano opširnije:
 *   „stanisic"            → „Stanišić"   (bez dijakritika / mala slova)
 *   „Stanišić (Sombor)"   → „Stanišić"   (selo + opština u zagradi)
 *   „Novi Sad, Liman"     → „Novi Sad"   (deo naselja iza zareza)
 *   „Stanišić - Sombor"   → „Stanišić"
 * Uvek se zadržava PRVI, uži pojam — ako je čovek naveo i selo i opštinu, selo je
 * precizniji podatak. Ono što se ne razreši ni tako NIJE naselje iz šifarnika.
 *
 * Mesto van Srbije vraća se sa oznakom države: „Sarajevo” i „Sarajevo, BiH” →
 * „Sarajevo (BiH)”. Kad unos pominje Bosnu, istoimeno naselje se traži prvo tamo
 * („Bistrica, BiH” → „Bistrica (BiH)”).
 *
 * „Beograd” sam po sebi nije mesto koje se bira (krovno mesto, `beograd-pravila.ts`):
 * bira se opština ili prigradsko naselje, pa ovde vraća `null`.
 */
export function razresiNaselje(unos: unknown): string | null {
  const naselje = razresiNaseljeIliGrad(unos);
  if (naselje !== GRAD_BEOGRAD) return naselje;
  // Beograd je krovno mesto: bira se opština ili prigradsko naselje. Zatečeni
  // „Beograd, Zemun” ume da nosi opštinu iza zareza, pa se ona traži pre odbijanja.
  for (const deo of String(unos).split(/[,/;]|\s[-–—]\s/).slice(1)) {
    const uze = razresiNaseljeIliGrad(deo);
    if (uze && uze !== GRAD_BEOGRAD) return uze;
  }
  return null;
}

/**
 * Isto kao `razresiNaselje`, ali prihvata i krovni „Beograd”. Samo za čitanje
 * zatečenih zapisa (udaljenost, tačka na mapi) — nikad za upis novog mesta.
 */
export function razresiNaseljeIliGrad(unos: unknown): string | null {
  if (typeof unos !== "string") return null;
  const s = unos.trim().replace(/\s+/g, " ");
  if (!s) return null;

  const prviPojam = s.split(/[,/;]|\s[-–—]\s/)[0].replace(/\s*\([^)]*\)\s*$/, "");
  const pominjeBiH = /(^|[^a-z])(bih|bosn[a-z]*|hercegovin[a-z]*)([^a-z]|$)/.test(normalizujNaselje(s));
  const kandidati = [
    s,
    // unos koji pominje Bosnu i Hercegovinu: prvo istoimeno naselje tamo
    ...(pominjeBiH ? [saOznakomDrzave(prviPojam, "BA")] : []),
    // dodatak u zagradi na kraju: „Stanišić (Sombor)"
    s.replace(/\s*\([^)]*\)\s*$/, ""),
    // sve iza zareza / kose crte / crtice okružene razmacima
    s.split(/[,/;]|\s[-–—]\s/)[0],
  ];

  for (const kandidat of kandidati) {
    const kljuc = normalizujNaselje(kandidat);
    if (!kljuc) continue;
    const naselje = INDEKS.get(kljuc);
    if (naselje) return naselje;
  }
  return null;
}

/** Da li uneti tekst pogađa naselje iz šifarnika (prazno se ne računa). */
/**
 * Isto, ali samo naselje u Srbiji — za mesta koja pripadaju delovima sistema koji
 * van Srbije još nisu otvoreni (sedište pokrovitelja, mesto predaje vaučera,
 * lokalitet zadruge, prijava u lancu proizvodnje i distribucije). Naselje u drugoj
 * državi se ne razrešava, pa ga server odbija kao i svaki unos van spiska.
 */
export function razresiNaseljeUSrbiji(unos: unknown): string | null {
  const naselje = razresiNaselje(unos);
  return naselje && drzavaMesta(naselje) === "RS" ? naselje : null;
}

/** Najviše znakova u nazivu mesta van Srbije i BiH (bez države). */
export const MAX_MESTO_VAN_SRBIJE = 60;

/**
 * Mesto u državi bez šifarnika naselja (Pravilnik čl. 53, set 5.2.9): „Minhen (Nemačka)”.
 * Država mora biti sa spiska `DRZAVE_SVETA`; naziv mesta upisuje lice i proverava se
 * samo oblik — slova, razmak, crtica, tačka i apostrof, od 2 do 60 znakova, bez
 * zagrada (zagrada nosi državu). Vraća zapis u obliku u kome se čuva, ili `null`.
 */
export function razresiMestoVanSrbije(unos: unknown): string | null {
  if (typeof unos !== "string") return null;
  const s = unos.trim().replace(/\s+/g, " ");
  const drzava = drzavaSaSpiska(s);
  if (!drzava) return null;
  const mesto = s.slice(0, -` (${drzava})`.length).trim();
  if (mesto.length < 2 || mesto.length > MAX_MESTO_VAN_SRBIJE) return null;
  if (!/^[\p{L}][\p{L}\p{M} .'’-]*$/u.test(mesto)) return null;
  return mestoVanSrbije(mesto, drzava);
}

/**
 * Mesto u kome lice živi: naselje iz šifarnika (Srbija, BiH) ili mesto u drugoj državi
 * („Minhen (Nemačka)”). Samo za polja koja kažu gde lice živi ili gde je oglas —
 * registracija, profil, spisak za poziv, oglas. Delovi sistema koji van Srbije i BiH
 * nisu otvoreni (gazdinstvo, pokrovitelj, zadruga) i dalje traže naselje iz šifarnika.
 * Mesto van Srbije se proverava PRVO: „Subotica (Nemačka)” nije Subotica.
 */
export function razresiMesto(unos: unknown): string | null {
  return razresiMestoVanSrbije(unos) ?? razresiNaselje(unos);
}

export function jeNaseljeIzSifarnika(unos: unknown): boolean {
  return razresiNaselje(unos) !== null;
}

/** Da li je unos krovni „Beograd” bez opštine — tada se ispisuje `common.beograd_opstina`. */
export function jeBeogradBezOpstine(unos: unknown): boolean {
  return razresiNaseljeIliGrad(unos) === GRAD_BEOGRAD && razresiNaselje(unos) === null;
}

/**
 * Jedinstvena poruka greške — ista na klijentu i u API rutama.
 * 🔴 Tekst je doslovno isti kao `common.mesto_iz_spiska`, koji ispisuju
 * `LokacijaSearch` i obrazac oglasa: čovek je ranije uz isto polje dobijao dve
 * različite rečenice, jednu od polja i drugu od servera.
 */
export const PORUKA_MESTO_IZ_SPISKA = "Izaberi mesto sa spiska."; // 182, odluka vlasnika 20.12.2026
