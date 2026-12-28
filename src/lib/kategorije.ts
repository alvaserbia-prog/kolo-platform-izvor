// Kategorije Pijace — lista od 16 kategorija u dve grupe (slug vrednosti u bazi; odluke
// vlasnika 27.12.2026, docs/kategorije-pijace-2026-12-27.md). Redosled je redosled prikaza.
// Nazivi se prevode kroz i18n (messages/*, namespace "pijaca", ključ
// `kategorija_<slug sa _>`); u bazu ide isključivo slug.

export const KATEGORIJE = [
  "hrana-i-pice",
  "biljke-i-zivotinje",
  "odeca-i-obuca",
  "za-decu",
  "pokucstvo-i-tehnika",
  "rucni-rad-i-pokloni",
  "hobi-sport-knjige",
  "njiva-basta-zivotinje",
  "popravke-i-gradjevina",
  "prevoz-i-dostava",
  "pomoc-u-kuci",
  "nega-zdravlje-lepota",
  "casovi-i-ucenje",
  "znanje-i-kreativa",
  "smestaj-i-prostor",
  "ostalo",
] as const;

export type Kategorija = (typeof KATEGORIJE)[number];

export function jeKategorija(v: string): v is Kategorija {
  return (KATEGORIJE as readonly string[]).includes(v);
}

// Slug → sufiks i18n ključa ("hrana-i-pice" → "hrana_i_pice").
// Nepoznata (legacy) vrednost pada na "ostalo" da prikaz nikad ne pukne.
export function kategorijaKljuc(slug: string): string {
  return (jeKategorija(slug) ? slug : "ostalo").replace(/-/g, "_");
}

const EMOJI: Record<Kategorija, string> = {
  "hrana-i-pice": "🥗",
  "biljke-i-zivotinje": "🌱",
  "odeca-i-obuca": "👕",
  "za-decu": "🧸",
  "pokucstvo-i-tehnika": "🛋️",
  "rucni-rad-i-pokloni": "🎁",
  "hobi-sport-knjige": "📚",
  "njiva-basta-zivotinje": "🚜",
  "popravke-i-gradjevina": "🔨",
  "prevoz-i-dostava": "🚚",
  "pomoc-u-kuci": "🧹",
  "nega-zdravlje-lepota": "🌿",
  "casovi-i-ucenje": "🎓",
  "znanje-i-kreativa": "💻",
  "smestaj-i-prostor": "🏠",
  "ostalo": "📦",
};

export function kategorijaEmoji(slug: string): string {
  return jeKategorija(slug) ? EMOJI[slug] : "📦";
}

// Srpski naziv kategorije za tekstove koji se generišu na serveru i NISU
// prevedeni — obaveštenja (zvonce, push, mejl). Isti tekst kao i18n ključ
// `pijaca.kategorija_<slug>` u messages/sr.json; UI i dalje čita iz i18n.
const NAZIV: Record<Kategorija, string> = {
  "hrana-i-pice": "Hrana i piće",
  "biljke-i-zivotinje": "Biljke i životinje",
  "odeca-i-obuca": "Odeća i obuća",
  "za-decu": "Igračke i oprema za decu",
  "pokucstvo-i-tehnika": "Nameštaj i kućni uređaji",
  "rucni-rad-i-pokloni": "Ručni rad i pokloni",
  "hobi-sport-knjige": "Hobi, sport i knjige",
  "njiva-basta-zivotinje": "Radovi na njivi i u bašti",
  "popravke-i-gradjevina": "Majstori, popravke i servis",
  "prevoz-i-dostava": "Prevoz i dostava",
  "pomoc-u-kuci": "Pomoć u kući i čuvanje dece",
  "nega-zdravlje-lepota": "Nega, zdravlje i lepota",
  "casovi-i-ucenje": "Časovi i učenje",
  "znanje-i-kreativa": "Računari, poslovne i kreativne usluge",
  "smestaj-i-prostor": "Smeštaj, prostor i izleti",
  "ostalo": "Ostalo",
};

export function kategorijaNaziv(slug: string): string {
  return jeKategorija(slug) ? NAZIV[slug] : NAZIV["ostalo"];
}

export const GRUPE_KATEGORIJA = ["stvari", "usluge"] as const;
export type GrupaKategorije = (typeof GRUPE_KATEGORIJA)[number];

const GRUPA: Record<Kategorija, GrupaKategorije | null> = {
  "hrana-i-pice": "stvari",
  "biljke-i-zivotinje": "stvari",
  "odeca-i-obuca": "stvari",
  "za-decu": "stvari",
  "pokucstvo-i-tehnika": "stvari",
  "rucni-rad-i-pokloni": "stvari",
  "hobi-sport-knjige": "stvari",
  "njiva-basta-zivotinje": "usluge",
  "popravke-i-gradjevina": "usluge",
  "prevoz-i-dostava": "usluge",
  "pomoc-u-kuci": "usluge",
  "nega-zdravlje-lepota": "usluge",
  "casovi-i-ucenje": "usluge",
  "znanje-i-kreativa": "usluge",
  "smestaj-i-prostor": "usluge",
  "ostalo": null,
};

/** Grupa u kojoj se kategorija prikazuje; „Ostalo" (i nepoznata vrednost) nema grupu. */
export function grupaKategorije(slug: string): GrupaKategorije | null {
  return jeKategorija(slug) ? GRUPA[slug] : null;
}

/** Redosled prikaza: Stvari, Usluge, pa kategorije bez grupe (`grupa: null`). */
export const KATEGORIJE_PO_GRUPAMA: { grupa: GrupaKategorije | null; kategorije: Kategorija[] }[] = [
  ...GRUPE_KATEGORIJA,
  null,
].map((grupa) => ({ grupa, kategorije: KATEGORIJE.filter((k) => GRUPA[k] === grupa) }));

/** i18n ključ primera uz kategoriju; „Ostalo" (i nepoznata vrednost) nema primere. */
export function kljucPrimera(slug: string): string | null {
  return grupaKategorije(slug) ? `kategorija_${kategorijaKljuc(slug)}_primeri` : null;
}

// Parsira `?kat=slug1,slug2` u validiran spisak (bez duplikata, redosled taksonomije).
export function parsirajKatParam(param: string | null | undefined): Kategorija[] {
  if (!param) return [];
  const trazene = new Set(param.split(",").map((s) => s.trim()));
  return KATEGORIJE.filter((k) => trazene.has(k));
}
