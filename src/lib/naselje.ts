// Razrešavanje unetog mesta u naziv iz šifarnika naselja (`naselja-srbije.ts` i, za
// države kojima je sistem otvoren po čl. 53 Pravilnika, `naselja-bih.ts` i `naselja-cg.ts`).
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
import { DRUGI_ZAPISI_BIH, DRUGI_ZAPISI_SRBIJA, MESTA_BIH, NEJASNA_SRBIJA, OPSTINE_SRBIJE } from "./naselja-opstine";
import { MESTA_PO_VELICINI } from "./naselja-velicina";
import { CG_PO_VELICINI, MESTA_CG } from "./naselja-cg";
import { bezOznakeDrzave, drzavaMesta, drzavaSaSpiska, mestoVanSrbije, saOznakomDrzave } from "./drzava-pravila";
import { GRAD_BEOGRAD, opstinaUBeogradu } from "./beograd-pravila";

type MestoBiH = { vrednost: string; ime: string; opstina: string; entitet: string; saOpstinom: boolean };

/**
 * Mesta u BiH u obliku u kome se čuvaju: uz naziv stoji entitet („Pale (RS)”), a kad ime
 * nose dva mesta i opština („Lukavica (Gračanica, FBiH)”). Po tome se zna država mesta
 * (`drzavaMesta`), a istoimena naselja dve države ostaju dve različite stavke.
 */
const BIH: MestoBiH[] = Object.entries(MESTA_BIH).flatMap(([kljuc, spisak]) => {
  const [opstina, entitet] = kljuc.split("|");
  return spisak.split("|").map((z) => {
    const saOpstinom = z.endsWith("*");
    const ime = saOpstinom ? z.slice(0, -1) : z;
    return { vrednost: saOpstinom ? `${ime} (${opstina}, ${entitet})` : `${ime} (${entitet})`, ime, opstina, entitet, saOpstinom };
  });
}).sort((a, b) => a.vrednost.localeCompare(b.vrednost, "sr-Latn"));
const BIH_PO_VREDNOSTI = new Map(BIH.map((m) => [m.vrednost, m]));

// Raniji zapis „Ime (BiH)”: vodi na jedinu stavku tog imena bez opštine, inače je nejasan.
const STARI_BIH = new Map<string, string>();
const NEJASNI_BIH: string[] = [];
(() => {
  const bezOpstine = new Map<string, string[]>();
  for (const m of BIH) if (!m.saOpstinom) bezOpstine.set(m.ime, [...(bezOpstine.get(m.ime) ?? []), m.vrednost]);
  for (const ime of new Set([...NASELJA_BIH, ...Object.keys(DRUGI_ZAPISI_BIH), ...BIH.map((m) => m.ime)])) {
    const lista = bezOpstine.get(ime);
    const vrednost = DRUGI_ZAPISI_BIH[ime] ?? (lista?.length === 1 ? lista[0] : null);
    if (vrednost) STARI_BIH.set(saOznakomDrzave(ime, "BA"), vrednost);
    else NEJASNI_BIH.push(saOznakomDrzave(ime, "BA"));
  }
})();

/** Sve vrednosti BiH koje se prihvataju: ponuđene i raniji nejasni zapisi. */
export const NASELJA_BIH_SA_OZNAKOM: string[] = [...BIH.map((m) => m.vrednost), ...NEJASNI_BIH];

type MestoCG = { vrednost: string; ime: string; opstina: string; saOpstinom: boolean };

/**
 * Mesta u Crnoj Gori u obliku u kome se čuvaju (odluka vlasnika 22.12.2026): „Bar (Crna
 * Gora)”, a kad ime nose dva mesta i opština, „Grab (Bijelo Polje, Crna Gora)”.
 */
const CG: MestoCG[] = Object.entries(MESTA_CG).flatMap(([opstina, spisak]) =>
  spisak.split("|").map((z) => {
    const saOpstinom = z.endsWith("*");
    const ime = saOpstinom ? z.slice(0, -1) : z;
    return { vrednost: saOpstinom ? `${ime} (${opstina}, Crna Gora)` : mestoVanSrbije(ime, "Crna Gora"), ime, opstina, saOpstinom };
  }),
).sort((a, b) => a.vrednost.localeCompare(b.vrednost, "sr-Latn"));
const CG_PO_VREDNOSTI = new Map(CG.map((m) => [m.vrednost, m]));

// Goli „X (Crna Gora)” imena koje nose dva mesta, a nijedno nije sedište opštine: tako je
// mesto moglo da se upiše i ranije (slobodnim unosom), pa i dalje važi, ali se ne nudi.
const NEJASNI_CG: string[] = (() => {
  const goli = new Set(CG.filter((m) => !m.saOpstinom).map((m) => m.ime));
  return [...new Set(CG.map((m) => m.ime))].filter((ime) => !goli.has(ime)).map((ime) => mestoVanSrbije(ime, "Crna Gora"));
})();

/** Sve vrednosti Crne Gore iz šifarnika: ponuđene i goli nejasni zapisi. */
export const NASELJA_CG: string[] = [...CG.map((m) => m.vrednost), ...NEJASNI_CG];

/** Ceo šifarnik za izbor mesta: Srbija, pa države kojima je sistem otvoren. */
export const SVA_NASELJA: string[] = [...NASELJA_SRBIJE, ...NASELJA_BIH_SA_OZNAKOM, ...NASELJA_CG];

const izSpiska = (s: string) => s.split("|").filter(Boolean);

/**
 * Goli nazivi koje nose dva mesta („Lukavica”). Ostaju u bazi uz zatečene naloge i oglase,
 * ali se ne nude: kod njih se traži izbor mesta sa opštinom (odluka vlasnika 22.12.2026).
 */
export const NEJASNA_MESTA: ReadonlySet<string> = new Set([...izSpiska(NEJASNA_SRBIJA), ...NEJASNI_BIH, ...NEJASNI_CG]);

export function jeNejasno(mesto: string | null | undefined): boolean {
  return !!mesto && NEJASNA_MESTA.has(mesto);
}

const NE_NUDI_SE = new Set([...NEJASNA_MESTA, ...izSpiska(DRUGI_ZAPISI_SRBIJA)]);

/** Ono što se nudi u izboru mesta. */
export const PONUDA_SRBIJE: string[] = NASELJA_SRBIJE.filter((n) => !NE_NUDI_SE.has(n));
export const PONUDA_BIH: string[] = BIH.map((m) => m.vrednost);
export const PONUDA_CG: string[] = CG.map((m) => m.vrednost);

/**
 * Srpska ćirilica → latinica (mala slova). Šifarnik je na latinici, a tastatura
 * na telefonu je često ćirilična: „Апатин" do sada nije pogađao nijedno naselje.
 */
const CIRILICA: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i",
  ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r",
  с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š",
  // Makedonska tastatura.
  ѓ: "đ", ќ: "ć", ѕ: "dz",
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

// normalizovan naziv → kanonski zapis iz šifarnika („stanisic" → „Stanišić")
const INDEKS: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const naselje of NASELJA_SRBIJE) {
    const kljuc = normalizujNaselje(naselje);
    if (!m.has(kljuc)) m.set(kljuc, naselje);
  }
  // Naselje van Srbije pogađa se punim nazivom („pale (rs)”, raniji „pale (bih)”), a
  // golim imenom samo kad u Srbiji nema istoimenog naselja: „Sarajevo” → „Sarajevo (FBiH)”,
  // ali „Bistrica” ostaje Bistrica u Srbiji.
  const poImenu = (ime: string, vrednost: string) => {
    const kljuc = normalizujNaselje(ime);
    if (!m.has(kljuc)) m.set(kljuc, vrednost);
  };
  for (const { vrednost } of BIH) m.set(normalizujNaselje(vrednost), vrednost);
  for (const [stari, vrednost] of [...STARI_BIH, ...NEJASNI_BIH.map((n) => [n, n] as const)]) {
    m.set(normalizujNaselje(stari), vrednost);
    poImenu(bezOznakeDrzave(stari), vrednost);
  }
  // Crna Gora: ključ uvek nosi državu („bar (crna gora)”).
  for (const vrednost of NASELJA_CG) m.set(normalizujNaselje(vrednost), vrednost);
  // Ono što piše u izboru („Lukavica (Tutin, Srbija)”) takođe se razrešava.
  for (const naselje of [...PONUDA_SRBIJE, ...PONUDA_BIH, ...PONUDA_CG]) {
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
  if (drzavaMesta(mesto) === "BA") return BIH_PO_VREDNOSTI.get(mesto)?.opstina;
  const cg = CG_PO_VREDNOSTI.get(mesto);
  if (cg) return cg.opstina;
  opstineSrbije ??= opstineMesta(OPSTINE_SRBIJE);
  return opstineSrbije.get(mesto);
}

/** Naziv bez opštine i države: „Lukavica (Gračanica) (BiH)” → „Lukavica”. */
export function goloIme(mesto: string): string {
  return bezOznakeDrzave(mesto).replace(/\s*\([^)]*\)$/, "");
}

/**
 * Kako mesto piše u izboru (odluka vlasnika 22.12.2026): uvek sa državom, odnosno
 * entitetom, a uz njih i opština kad se zove drugačije — „Lukavica (Tutin, Srbija)”,
 * „Sombor (Srbija)”, „Lukavica (Gračanica, FBiH)”, „Pale (RS)”, „Sutomore (Bar, Crna
 * Gora)”. Mesto van šifarnika već nosi državu u nazivu.
 */
export function oznakaMesta(mesto: string): string {
  const cg = CG_PO_VREDNOSTI.get(mesto);
  if (cg) {
    if (cg.saOpstinom || normalizujNaselje(cg.opstina) === normalizujNaselje(cg.ime)) return mesto;
    return `${cg.ime} (${cg.opstina}, Crna Gora)`;
  }
  const drzava = drzavaMesta(mesto);
  if (drzava === "OSTALE") return mesto;
  if (drzava === "BA") {
    const m = BIH_PO_VREDNOSTI.get(mesto);
    if (!m || m.saOpstinom || normalizujNaselje(m.opstina) === normalizujNaselje(m.ime)) return mesto;
    return `${m.ime} (${m.opstina}, ${m.entitet})`;
  }
  const uBeogradu = opstinaUBeogradu(mesto);
  if (uBeogradu) {
    const selo = mesto.replace(` (${uBeogradu})`, "");
    return selo === uBeogradu ? `${selo} (Beograd, Srbija)` : `${selo} (${uBeogradu}, Beograd, Srbija)`;
  }
  const opstina = opstinaMesta(mesto);
  let ime = mesto.replace(/ \(varošica\)$/, "");
  if (opstina && ime.endsWith(` (${opstina})`)) ime = ime.slice(0, -(opstina.length + 3));
  const zagrada = /^(.*) \(([^)]*)\)$/.exec(ime); // „Glogovac (KiM)”
  if (zagrada) return `${zagrada[1]} (${zagrada[2]}, Srbija)`;
  return opstina && normalizujNaselje(opstina) !== normalizujNaselje(ime)
    ? `${ime} (${opstina}, Srbija)`
    : `${ime} (Srbija)`;
}

let razredi: Map<string, number> | undefined;

/** Razred po broju stanovnika: veći broj je veće mesto, 0 je ispod 1.000 ili nepoznato. */
export function razredMesta(mesto: string): number {
  razredi ??= new Map(
    [...Object.entries(MESTA_PO_VELICINI), ...Object.entries(CG_PO_VELICINI)].flatMap(([r, spisak]) =>
      spisak.split("|").map((m) => [m, Number(r)] as const),
    ),
  );
  return razredi.get(mesto) ?? 0;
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
  // Mesto u Crnoj Gori pogađa se samo celim nazivom: skraćivanjem bi „Nikšić (Crna Gora)”
  // ili neprepoznat zapis postao istoimeno selo u Srbiji.
  if (drzavaMesta(s) === "ME") return INDEKS.get(normalizujNaselje(s)) ?? null;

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
 * Mesto u kome lice živi: naselje iz šifarnika (Srbija, BiH, Crna Gora) ili mesto u drugoj
 * državi („Minhen (Nemačka)”). Samo za polja koja kažu gde lice živi ili gde je oglas —
 * registracija, profil, spisak za poziv, oglas. Delovi sistema koji van Srbije nisu
 * otvoreni (pokrovitelj, zadruga) i dalje traže naselje u Srbiji.
 * Mesto van Srbije se proverava PRE naselja: „Subotica (Nemačka)” nije Subotica. Crna
 * Gora je i na spisku država i u šifarniku, pa se za nju prvo gleda šifarnik; zatečen
 * slobodan unos („Neko Selo (Crna Gora)”) i dalje važi.
 */
export function razresiMesto(unos: unknown): string | null {
  if (typeof unos === "string" && drzavaMesta(unos) === "ME") return razresiNaselje(unos) ?? razresiMestoVanSrbije(unos);
  return razresiMestoVanSrbije(unos) ?? razresiNaselje(unos);
}

export function jeNaseljeIzSifarnika(unos: unknown): boolean {
  return razresiNaselje(unos) !== null;
}

/** Da li je unos krovni „Beograd” bez opštine — tada se ispisuje `common.beograd_opstina`. */
export function jeBeogradBezOpstine(unos: unknown): boolean {
  const s = typeof unos === "string" && unos.startsWith(NEIZABRANO) ? unos.slice(NEIZABRANO.length) : unos;
  return razresiNaseljeIliGrad(s) === GRAD_BEOGRAD && razresiNaselje(s) === null;
}

/**
 * Jedinstvena poruka greške — ista na klijentu i u API rutama.
 * 🔴 Tekst je doslovno isti kao `common.mesto_iz_spiska`, koji ispisuju
 * `LokacijaSearch` i obrazac oglasa: čovek je ranije uz isto polje dobijao dve
 * različite rečenice, jednu od polja i drugu od servera.
 */
export const PORUKA_MESTO_IZ_SPISKA = "Izaberi mesto sa spiska."; // 182, odluka vlasnika 20.12.2026

/**
 * Mesto se bira klikom na spisak (odluka vlasnika 22.12.2026). Tekst koji je samo
 * otkucan polje šalje obrascu sa ovim znakom ispred, pa ga ni pretraživač ni server ne
 * razrešavaju u mesto i obrazac se ne može sačuvati dok se mesto ne izabere.
 */
export const NEIZABRANO = "? ";
