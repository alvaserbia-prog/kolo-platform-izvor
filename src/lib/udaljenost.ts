// Udaljenost između mesta (Srbija i države kojima je sistem otvoren po čl. 53 Pravilnika).
// Lokacije oglasa/korisnika su slobodan tekst (LokacijaSearch nudi naselja iz
// naselja-srbije.ts). Naziv se razrešava u koordinate SAMOG NASELJA
// (naselja-koordinate.ts, GeoNames) kad postoje; za naselja bez sopstvenih
// koordinata pada se nazad na centar OPŠTINE kojoj naselje pripada.
// Tačnost je ~km — dovoljno za informativni prikaz na kartici oglasa.

import { NASELJE_OPSTINA, OPSTINA_KOORDINATE } from "./naselja-geo";
import { NASELJE_KOORDINATE } from "./naselja-koordinate";
import { BEOGRAD, opstinaUBeogradu } from "./beograd-pravila";
import { NASELJA_BIH_KOORDINATE } from "./naselja-bih";
import { NASELJA_KIM_KOORDINATE } from "./naselja-kim";
import { BIH_KOORDINATE, DODATA_SRBIJA_KOORDINATE, ISPRAVKE_SRBIJA_KOORDINATE } from "./naselja-dodatna";
import { CG_KOORDINATE } from "./naselja-cg";
import { MESTA_HR } from "./naselja-hr";
import { TACKE_HR } from "./naselja-hr-tacke";
import { MESTA_SI } from "./naselja-si";
import { TACKE_SI } from "./naselja-si-tacke";
import { drzavaMesta, saOznakomDrzave } from "./drzava-pravila";
import { NASELJA_CG, NASELJA_HR, NASELJA_SI, PONUDA_CG, PONUDA_HR, PONUDA_SI, goloIme, jeNejasno, normalizujNaselje as normalizuj, razredMesta, razresiNaseljeIliGrad } from "./naselje";

export type Koordinate = readonly [number, number];

// Indeks: normalizovan naziv naselja/opštine → koordinate.
// Gradi se jednom pri učitavanju modula (~1.000 unosa). Redosled prioriteta:
// 1) centri opština, 2) koordinate samih naselja (pregaze centar opštine i za
//    istoimeni grad-sedište, npr. „Sombor" dobija tačku grada; generator
//    preskače naselja čije ime sudara sa imenom DRUGE opštine),
// 3) preostala naselja bez sopstvenih koordinata → centar svoje opštine.
/** Tačke po tačnom nazivu: „Šibenik (Hrvatska)” i „Sibenik (Hrvatska)” su isti tek bez kvačica. */
const PO_NAZIVU = new Map<string, Koordinate>();
const INDEKS: Map<string, Koordinate> = (() => {
  const m = new Map<string, Koordinate>();
  for (const [opstina, koord] of Object.entries(OPSTINA_KOORDINATE)) {
    m.set(normalizuj(opstina), koord);
  }
  for (const [naselje, koord] of Object.entries(NASELJE_KOORDINATE)) {
    m.set(normalizuj(naselje), koord);
  }
  for (const [naselje, opstina] of Object.entries(NASELJE_OPSTINA)) {
    const koord = OPSTINA_KOORDINATE[opstina];
    const kljuc = normalizuj(naselje);
    // Naziv opštine/naselja sa koordinatama ima prednost nad istoimenim
    // naseljem u drugoj opštini (prvo upisano važi).
    if (koord && !m.has(kljuc)) m.set(kljuc, koord);
  }
  // Naselja Grada Beograda bez sopstvene tačke dobijaju tačku svoje opštine
  // (Batajnica → Zemun), a ne centar grada. Istoimena van Beograda se preskaču.
  for (const [opstina, naselja] of Object.entries(BEOGRAD)) {
    const koord = m.get(normalizuj(opstina));
    if (!koord) continue;
    for (const naselje of naselja) {
      const kljuc = normalizuj(naselje);
      if (opstinaUBeogradu(naselje) === opstina && !m.has(kljuc)) m.set(kljuc, koord);
    }
  }
  // Naselja Kosova i Metohije (deo šifarnika Srbije): generator im ne daje naziv koji
  // već ima tačku u užoj Srbiji, pa ne pregaze nijedno naselje odozgo.
  for (const [naselje, koord] of Object.entries(NASELJA_KIM_KOORDINATE)) {
    m.set(normalizuj(naselje), koord);
  }
  // Naselja Bosne i Hercegovine: ključ nosi entitet („pale (rs)”), pa se istoimeno
  // naselje u Srbiji ne pregazi.
  for (const [naselje, koord] of Object.entries(BIH_KOORDINATE)) {
    m.set(normalizuj(naselje), koord);
  }
  // Raniji nejasan zapis („Lukavica (BiH)”) zadržava tačku koju je imao; ostali
  // raniji zapisi se razrešavaju u nov naziv (`koordinateZaMesto`).
  for (const [naselje, koord] of Object.entries(NASELJA_BIH_KOORDINATE)) {
    const stari = saOznakomDrzave(naselje, "BA");
    if (jeNejasno(stari)) m.set(normalizuj(stari), koord);
  }
  // Naselja dodata uz opštine (`naselja-opstine.ts`): ne pregaze nijednu raniju tačku.
  for (const [naselje, koord] of Object.entries(DODATA_SRBIJA_KOORDINATE)) {
    const kljuc = normalizuj(naselje);
    if (!m.has(kljuc)) m.set(kljuc, koord);
  }
  for (const [naselje, koord] of Object.entries(ISPRAVKE_SRBIJA_KOORDINATE)) {
    m.set(normalizuj(naselje), koord);
  }
  // Naselja Crne Gore: ključ nosi državu („bar (crna gora)”).
  for (const [naselje, koord] of Object.entries(CG_KOORDINATE)) {
    m.set(normalizuj(naselje), koord);
  }
  // Naselja Hrvatske i Slovenije: tačke stoje istim redom kao naselja u svojoj opštini.
  for (const [mesta, sveTacke, drzava] of [[MESTA_HR, TACKE_HR, "Hrvatska"], [MESTA_SI, TACKE_SI, "Slovenija"]] as const) {
    for (const [opstina, spisak] of Object.entries(mesta)) {
      const tacke = sveTacke[opstina].split("|");
      spisak.split("|").forEach((z, i) => {
        const [lat, lng] = tacke[i].split(" ").map(Number);
        const naziv = z.endsWith("*") ? `${z.slice(0, -1)} (${opstina}, ${drzava})` : `${z} (${drzava})`;
        PO_NAZIVU.set(naziv, [lat, lng]);
        m.set(normalizuj(naziv), [lat, lng]);
      });
    }
  }
  // Goli zapis imena koje nose dva mesta dobija tačku prvog od njih po veličini.
  for (const [naselja, ponuda] of [[NASELJA_CG, PONUDA_CG], [NASELJA_HR, PONUDA_HR], [NASELJA_SI, PONUDA_SI]] as const) {
    const bezTacke = naselja.filter((n) => !m.has(normalizuj(n)));
    const prvo = new Map<string, string>();
    for (const v of ponuda) {
      const ime = goloIme(v);
      const dosad = prvo.get(ime);
      if (!dosad || razredMesta(v) > razredMesta(dosad)) prvo.set(ime, v);
    }
    for (const naselje of bezTacke) {
      const isto = prvo.get(goloIme(naselje));
      const tacka = isto && m.get(normalizuj(isto));
      if (tacka) m.set(normalizuj(naselje), tacka);
    }
  }
  return m;
})();

// Razreši lokaciju u koordinate. Nove lokacije se upisuju kao naselje iz
// šifarnika, ali u bazi postoje i zatečeni slobodni unosi iz vremena kad je polje
// bilo obično tekstualno („Novi Sad, Liman", „Stanišić (Sombor)") — njih razrešava
// `razresiNaseljeIliGrad`, pa i takvi oglasi i dalje prikazuju udaljenost.
export function koordinateZaMesto(naziv: string | null | undefined): Koordinate | null {
  if (!naziv) return null;
  // Mesto van šifarnika („Minhen (Nemačka)”, set 5.2.9) nema tačku. Bez ovoga bi
  // „Subotica (Nemačka)” dobila koordinate srpske Subotice preko `razresiNaselje`.
  if (drzavaMesta(naziv) === "OSTALE") return null;
  const tacna = PO_NAZIVU.get(naziv);
  if (tacna) return tacna;
  const cel = normalizuj(naziv);
  if (INDEKS.has(cel)) return INDEKS.get(cel)!;
  // Zatečeni „Beograd” i „Beograd, Banovo brdo” dobijaju tačku grada (krovno mesto).
  const naselje = razresiNaseljeIliGrad(naziv);
  return naselje ? INDEKS.get(normalizuj(naselje)) ?? null : null;
}

// Haversine — udaljenost velikog kruga u kilometrima.
export function udaljenostKm(a: Koordinate, b: Koordinate): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const la = (a[0] * Math.PI) / 180;
  const lb = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Udaljenost između dva mesta po nazivu; null kad neko od njih nije prepoznato.
export function udaljenostIzmedjuMesta(
  mestoA: string | null | undefined,
  mestoB: string | null | undefined
): number | null {
  const a = koordinateZaMesto(mestoA);
  const b = koordinateZaMesto(mestoB);
  if (!a || !b) return null;
  return udaljenostKm(a, b);
}

/** Ponuđeni poluprečnici filtera „Blizu mene" na Pijaci (oglasi i vaučeri), u kilometrima. */
export const RADIJUSI_KM = [30, 50, 100, 200] as const;

export function radijusIzTeksta(v: string | null | undefined): number | null {
  return RADIJUSI_KM.find((r) => String(r) === v) ?? null;
}

/**
 * Udaljenost (ceo broj km) od referentne tačke do NAJBLIŽEG od datih mesta; `null` kad
 * nijedno nije prepoznato. Isti broj stoji na kartici oglasa i po njemu se filtrira, na
 * ekranu i na serveru.
 */
export function najblizaUdaljenost(od: Koordinate, mesta: string[]): number | null {
  let najbliza: number | null = null;
  for (const m of mesta) {
    const koord = koordinateZaMesto(m);
    if (!koord) continue;
    const d = udaljenostKm(od, koord);
    if (najbliza === null || d < najbliza) najbliza = d;
  }
  return najbliza === null ? null : Math.round(najbliza);
}
