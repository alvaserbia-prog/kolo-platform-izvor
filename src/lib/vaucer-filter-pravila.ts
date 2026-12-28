/**
 * Pretraga, kategorije i filteri Pijace nad vaučerima (odluka vlasnika 22.12.2026: na trećem
 * tabu Pijaca zadržava celu svoju formu, a kontrole rade nad vaučerima). Bez Prisme: uvozi
 * ih i pretraživač.
 *
 * Vaučer nema upisanu kategoriju: izvodi se iz opisa, istim rečnikom kao ikona
 * (`ikonaVaucera`), pa je ista za svakog pokrovitelja. Bez poklapanja ide u „Ostalo".
 */
import type { Kategorija } from "./kategorije";
import { ikonaVaucera, type IkonaVaucera } from "./vaucer-ikona-pravila";
import { mestoUIzboru } from "./beograd-pravila";
import { drzavaMesta, type Drzava } from "./drzava-pravila";

const KATEGORIJA_IKONE: Record<IkonaVaucera, Kategorija> = {
  case: "hrana-i-pice", flasa: "hrana-i-pice", grozd: "hrana-i-pice", hleb: "hrana-i-pice",
  jabuka: "hrana-i-pice", jagoda: "hrana-i-pice", jaje: "hrana-i-pice", klas: "hrana-i-pice",
  krigla: "hrana-i-pice", meso: "hrana-i-pice", mleko: "hrana-i-pice", pribor: "hrana-i-pice",
  riba: "hrana-i-pice", sargarepa: "hrana-i-pice", seme: "hrana-i-pice", sir: "hrana-i-pice",
  solja: "hrana-i-pice", tegla: "hrana-i-pice", tegla_meda: "hrana-i-pice", torta: "hrana-i-pice",
  zivina: "hrana-i-pice",
  klica: "biljke-i-zivotinje", sapa: "biljke-i-zivotinje", stala: "biljke-i-zivotinje",
  traktor: "njiva-basta-zivotinje",
  cipela: "odeca-i-obuca", igla: "odeca-i-obuca", majica: "odeca-i-obuca",
  telefon: "pokucstvo-i-tehnika",
  cvet: "rucni-rad-i-pokloni",
  meda: "za-decu",
  auto: "popravke-i-gradjevina", cekic: "popravke-i-gradjevina", guma: "popravke-i-gradjevina",
  kap: "popravke-i-gradjevina", kljuc: "popravke-i-gradjevina", munja: "popravke-i-gradjevina",
  valjak: "popravke-i-gradjevina",
  bicikl: "hobi-sport-knjige",
  kombi: "prevoz-i-dostava",
  metla: "pomoc-u-kuci",
  bocica: "nega-zdravlje-lepota", lotos: "nega-zdravlje-lepota", makaze: "nega-zdravlje-lepota",
  naocare: "nega-zdravlje-lepota", pilula: "nega-zdravlje-lepota", sapun: "nega-zdravlje-lepota",
  stetoskop: "nega-zdravlje-lepota", teg: "nega-zdravlje-lepota", zub: "nega-zdravlje-lepota",
  foto: "znanje-i-kreativa", laptop: "znanje-i-kreativa", nota: "znanje-i-kreativa",
  stampac: "znanje-i-kreativa", vaga: "znanje-i-kreativa",
  knjiga: "casovi-i-ucenje", oblacic: "casovi-i-ucenje",
  krevet: "smestaj-i-prostor", kuca: "smestaj-i-prostor", ulaznica: "smestaj-i-prostor",
  cepanica: "ostalo", poklon: "ostalo", usluga: "ostalo",
};

export type VaucerZaFilter = {
  opis: string;
  davalac: string;
  /** `null` kod vaučera od 25.12.2026: roba ili usluga se ne bira, kategorija ide po opisu. */
  vrsta: "DOBRO" | "USLUGA" | null;
  /** Pokrovitelj je u prijavi naveo da je predmet hrana. */
  hrana?: boolean;
  /** Mesta predaje kao „Mesto, adresa". */
  mestaPrikaz: string[];
  poen: number;
  km: number | null;
  /** Slobodni vaučeri iste ponude; broj na tabu Pijace je njihov zbir. */
  preostalo?: number;
};

export function kategorijaVaucera(v: Pick<VaucerZaFilter, "opis" | "vrsta" | "hrana">): Kategorija {
  return v.hrana ? "hrana-i-pice" : KATEGORIJA_IKONE[ikonaVaucera(v.opis, v.vrsta)];
}

/** Koliko je to vaučera (zbir „preostalo"), isto brojanje kao na tabu Pijace. */
export function zbirVaucera(vauceri: Pick<VaucerZaFilter, "preostalo">[]): number {
  return vauceri.reduce((n, v) => n + (v.preostalo ?? 1), 0);
}

/** Naselja iz mesta predaje, bez adrese i bez ponavljanja; zarez u zagradi („Grab (Bijelo Polje, Crna Gora)”) je deo naziva. */
export function mestaVaucera(v: Pick<VaucerZaFilter, "mestaPrikaz">): string[] {
  return [...new Set(v.mestaPrikaz.map((m) => m.split(/,(?![^(]*\))/)[0].trim()).filter(Boolean))];
}

export type FilterVaucera = {
  pretraga: string;
  kategorije: string[];
  mesta: string[];
  /** Bar jedno mesto predaje u toj državi; `null` = sve. */
  drzava: Drzava | null;
  od: string;
  do: string;
  sort: string;
  /** „Blizu mene": bar jedno mesto predaje do toliko km (`RADIJUSI_KM`); `null` = svi. */
  radijus: number | null;
};

export function imaFiltera(f: FilterVaucera): boolean {
  return !!(f.pretraga.trim() || f.kategorije.length || f.mesta.length || f.drzava || f.od || f.do || f.radijus);
}

/** Ulaz je poređan od najnovijeg (server); „Najnovije" ga ne dira, osim uz „Blizu mene". */
export function filtrirajVaucere<T extends VaucerZaFilter>(vauceri: T[], f: FilterVaucera): T[] {
  const q = f.pretraga.trim().toLocaleLowerCase("sr-Latn-RS");
  const nadjeni = vauceri.filter((v) => {
    if (q && ![v.opis, v.davalac, ...v.mestaPrikaz].some((s) => s.toLocaleLowerCase("sr-Latn-RS").includes(q))) return false;
    if (f.kategorije.length > 0 && !f.kategorije.includes(kategorijaVaucera(v))) return false;
    if (f.mesta.length > 0 && !mestaVaucera(v).some((m) => mestoUIzboru(m, f.mesta))) return false;
    if (f.drzava && !mestaVaucera(v).some((m) => drzavaMesta(m) === f.drzava)) return false;
    if (f.od && v.poen < Number(f.od)) return false;
    if (f.do && v.poen > Number(f.do)) return false;
    return !f.radijus || (v.km !== null && v.km <= f.radijus);
  });
  if (f.sort === "jeftino") return nadjeni.sort((a, b) => a.poen - b.poen);
  if (f.sort === "skupo") return nadjeni.sort((a, b) => b.poen - a.poen);
  return f.radijus ? nadjeni.sort((a, b) => (a.km ?? 0) - (b.km ?? 0)) : nadjeni;
}
