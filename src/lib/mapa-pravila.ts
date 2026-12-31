/**
 * Jedna mapa za proizvođače domaće hrane i pokrovitelje — ČISTA pravila (bez Prisme, bez Leaflet-a).
 *
 * Osnov: Pravilnik o KOLO sistemu čl. 39, Pravilnik o pokroviteljstvu i donacijama čl. 26 st. 2 (pokrovitelj
 * na mapi: naziv, logotip, mesto i adresa, uz ponudu vaučera — ništa drugo).
 *
 * 🔴 Tačka nosi samo ono što akti dozvoljavaju: naziv, mesto, adresu (proizvođač —
 * samo ako je sam upiše; pokrovitelj — uz izjavu iz upisa), logotip pokrovitelja, oznaku
 * DOMAĆE i broj slobodnih vaučera. Nikad BPG, MB, PIB, imena članova ni POEN.
 */

/** Od kog zuma se iznad tačke ispisuje naziv (bliže od ovoga — samo na dodir/klik). */
export const LABELA_OD_ZUMA = 13;

/** Poluprečnik grupisanja tačaka u pikselima ekrana. */
export const POLUPRECNIK_GRUPE_PX = 44;

export type FilterMape = "SVE" | "DOMACA_HRANA" | "FIRME";

export type TackaMape = {
  id: string;
  /** Registrovano gazdinstvo je na mapi kao pokrovitelj (odluka vlasnika 23.12.2026). */
  vrsta: "PROIZVODJAC" | "POKROVITELJ";
  naziv: string;
  mesto: string;
  /** Adresa — samo uz izjavu o prikazu adrese; inače `null`. */
  adresa: string | null;
  lat: number;
  lng: number;
  /** Logotip — samo pokrovitelj (čl. 26 st. 2). */
  logoUrl: string | null;
  /** Oznaka DOMAĆE — odobren proizvođač domaće hrane (`jeDomace`). */
  domace: boolean;
  /** Upis pokrovitelja čiji su vaučeri ponuđeni (za vezu „Vaučeri"); `null` bez upisa. */
  upisId: string | null;
  /** Broj slobodnih vaučera važećih ugovora — 🔴 nikad POEN ni dinari. */
  vauceri: number;
};

/**
 * Sastavlja tačke mape: proizvođači domaće hrane i pokrovitelji. Pokrovitelj dobrima ima i
 * tačke mesta predaje (donacije čl. 18 st. 4, set 5.1.2), sa sopstvenim id-jem i `upisId`.
 */
export function sastaviTacke(
  proizvodjaci: { id: string; naziv: string; mesto: string; adresa: string | null; lat: number; lng: number }[],
  pokrovitelji: {
    id: string;
    naziv: string;
    logoUrl: string | null;
    mesto: string;
    adresa: string | null;
    lat: number;
    lng: number;
    vauceri: number;
    /** Mesto predaje (set 5.1.2): id tačke nije id upisa. */
    upisId?: string;
  }[],
): TackaMape[] {
  return [
    ...proizvodjaci.map((p) => ({ ...p, vrsta: "PROIZVODJAC" as const, logoUrl: null, domace: true, upisId: null, vauceri: 0 })),
    ...pokrovitelji.map((p) => ({
      id: p.id,
      vrsta: "POKROVITELJ" as const,
      naziv: p.naziv,
      mesto: p.mesto,
      adresa: p.adresa,
      lat: p.lat,
      lng: p.lng,
      logoUrl: p.logoUrl,
      domace: false,
      upisId: p.upisId ?? p.id,
      vauceri: p.vauceri,
    })),
  ];
}

export function filtriraj(tacke: TackaMape[], filter: FilterMape): TackaMape[] {
  if (filter === "DOMACA_HRANA") return tacke.filter((t) => t.vrsta !== "POKROVITELJ");
  if (filter === "FIRME") return tacke.filter((t) => t.vrsta === "POKROVITELJ");
  return tacke;
}

/**
 * Grupisanje tačaka po blizini na ekranu (pohlepno, redom): tačka ulazi u prvu
 * grupu čiji je začetnik bliži od `poluprecnik` piksela, inače otvara novu.
 * Ulaz su koordinate u pikselima za trenutni zum.
 */
export function grupisi<T extends { x: number; y: number }>(tacke: T[], poluprecnik = POLUPRECNIK_GRUPE_PX): T[][] {
  const grupe: { x: number; y: number; clanovi: T[] }[] = [];
  const r2 = poluprecnik * poluprecnik;
  for (const t of tacke) {
    const g = grupe.find((x) => (x.x - t.x) ** 2 + (x.y - t.y) ** 2 <= r2);
    if (g) g.clanovi.push(t);
    else grupe.push({ x: t.x, y: t.y, clanovi: [t] });
  }
  return grupe.map((g) => g.clanovi);
}

/**
 * Može li se grupa razdvojiti daljim uvećanjem. Kad ne može (sve tačke na istom mestu, ili je
 * mapa već na najvećem zumu), dodir otvara spisak tačaka (odluka vlasnika 31.12.2026).
 */
export function mozeDaSeRazdvoji(tacke: { lat: number; lng: number }[], zum: number, najveciZum: number): boolean {
  if (zum >= najveciZum) return false;
  return tacke.some((t) => t.lat !== tacke[0].lat || t.lng !== tacke[0].lng);
}

/** Da li se naziv ispisuje iznad tačke na datom zumu. */
export function prikaziLabelu(zum: number): boolean {
  return zum >= LABELA_OD_ZUMA;
}

/** Veza ka oglasima proizvođača. */
export function pijacaHref(t: TackaMape): string | null {
  return t.vrsta === "PROIZVODJAC" ? `/pijaca?oglasivac=${encodeURIComponent(t.id)}` : null;
}

/** Veza ka ponudi vaučera pokrovitelja na tabu Vaučeri Pijace. */
export function vauceriHref(t: TackaMape): string | null {
  return t.upisId ? `/pijaca?tip=VAUCERI&upis=${encodeURIComponent(t.upisId)}` : null;
}
