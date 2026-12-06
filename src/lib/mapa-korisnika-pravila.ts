/**
 * Mapa korisnika na `/sistem` — ČISTA pravila (bez Prisme i bez Leaflet-a).
 *
 * Na mapi je samo ZBIR po mestu: koliko korisnika ima u kom mestu. Nema pseudonima,
 * statusa ni bilo kog podatka po licu; bliska mesta se pri manjem uvećanju sabiraju
 * u jedan krug (isti poluprečnik grupisanja kao mapa gazdinstava, `grupisi`).
 *
 * 🔴 Dete se ne broji uz punoletne (CLAUDE.md, „Deca"): u zbir ulaze samo
 * punoletni nalozi. Mesto se grupiše istim ključem kao spisak lokacija
 * (`normalizujLokaciju`), a tačka se traži kao i udaljenost na Pijaci
 * (`koordinateZaMesto`: naselje, inače centar opštine).
 */
import { koordinateZaMesto } from "./udaljenost";
import { normalizujLokaciju } from "./lokacija-kljuc";
import { drzavaMesta } from "./drzava-pravila";

export type MestoNaMapi = { kljuc: string; naziv: string; broj: number; lat: number; lng: number };

export function mestaZaMapu(ljudi: { location: string | null; maloletan?: boolean }[]): {
  mesta: MestoNaMapi[];
  /** Punoletni korisnici čije mesto nije prepoznato u šifarniku (nemaju tačku); mesto van Srbije i BiH se ne broji. */
  bezTacke: number;
} {
  const po = new Map<string, { broj: number; oblici: Map<string, number> }>();
  for (const c of ljudi) {
    if (c.maloletan) continue;
    const kljuc = normalizujLokaciju(c.location);
    if (!kljuc) continue;
    let e = po.get(kljuc);
    if (!e) po.set(kljuc, (e = { broj: 0, oblici: new Map() }));
    e.broj++;
    const oblik = (c.location ?? "").trim().replace(/\s+/g, " ");
    e.oblici.set(oblik, (e.oblici.get(oblik) ?? 0) + 1);
  }
  const mesta: MestoNaMapi[] = [];
  let bezTacke = 0;
  for (const [kljuc, e] of po) {
    // Prikazuje se najčešće napisan oblik, kao u spisku lokacija.
    const naziv = [...e.oblici.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const k = koordinateZaMesto(naziv);
    if (!k) {
      // Mesto van Srbije i BiH (set 5.2.9) namerno nema tačku: nije neprepoznato mesto.
      if (drzavaMesta(naziv) !== "OSTALE") bezTacke += e.broj;
      continue;
    }
    mesta.push({ kljuc, naziv, broj: e.broj, lat: k[0], lng: k[1] });
  }
  mesta.sort((a, b) => b.broj - a.broj || a.naziv.localeCompare(b.naziv, "sr"));
  return { mesta, bezTacke };
}

/** Zbir korisnika u grupi mesta (krug na mapi nosi zbir, ne broj mesta). */
export function zbirGrupe(grupa: { broj: number }[]): number {
  return grupa.reduce((s, m) => s + m.broj, 0);
}

/** Prečnik kruga u pikselima: raste sa brojem cifara, ne sa brojem ljudi. */
export function precnikKruga(broj: number): number {
  return 30 + 6 * Math.max(0, String(broj).length - 1);
}
