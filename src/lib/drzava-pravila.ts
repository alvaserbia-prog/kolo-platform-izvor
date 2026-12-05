/**
 * Država mesta i delovi sistema otvoreni licima koja žive van Srbije — čista pravila
 * (Pravilnik o KOLO sistemu čl. 53, set 5.2.8). Bez Prisme: uvozi ih i pretraživač.
 *
 * ─── Kako se zna u kojoj državi lice živi ───────────────────────────────────
 *
 * Po mestu koje navodi u svom nalogu (čl. 53 st. 5). Mesto van Srbije nosi oznaku
 * države u samom nazivu: „Sarajevo (BiH)”. Zato država ne traži novu kolonu ni
 * migraciju i putuje sa nazivom svuda gde se mesto čuva (nalog, oglas, gazdinstvo,
 * spisak za poziv), a čovek na Pijaci vidi da je oglas iz druge države.
 *
 * 🔴 Mesto bez oznake je mesto u Srbiji. Zatečeni slobodni unosi („Stanišić
 * (Sombor)”) nisu oznaka države — oznaka je samo tačan završetak iz `OZNAKE`.
 *
 * ─── Šta je otvoreno ────────────────────────────────────────────────────────
 *
 * Odluka iz čl. 53 st. 4 određuje koji se delovi sistema otvaraju licima koja žive
 * u državi. Ovde je zapisano obrnuto — šta im NIJE otvoreno — jer je sve ostalo
 * (nalog, oglasi, razmena, Pričaonica i poruke, lanac poznanstava, gazdinstva,
 * prigovor, izvoz i brisanje podataka) isto kao za lice koje živi u Srbiji.
 *
 * Bosna i Hercegovina (odluke vlasnika 03. i 05.12.2026): otvara se odmah, a sve
 * što ide preko ugovora sa Fondacijom ili traži poseban tok čeka kasniju odluku —
 * donacije, vaučeri, pokroviteljstvo i partnerstvo, nabavke, operativni doprinos,
 * Tim Kola, zadruge, programi podrške i nalozi dece.
 *
 * 🔴 Deo se otvara NOVOM ODLUKOM (čl. 53 st. 4), ne izmenom ovog spiska: prvo
 * odluka i ažurirana procena uticaja, pa tek onda red ispod. Brana
 * `drzava-izvor.test.ts`.
 *
 * 🔴 Ekran nije poslednja reč (CLAUDE.md pravilo 14): radnju odbija server, kroz
 * `proveriDeoSistema` (`protokol/drzava.ts`). Napomena na ekranu je samo objašnjenje.
 */

export type Drzava = "RS" | "BA";

/** Oznaka države u nazivu mesta: „Sarajevo (BiH)”. Srbija nema oznaku. */
export const OZNAKE: Record<Exclude<Drzava, "RS">, string> = { BA: "BiH" };

/** Pun naziv države, za tekst na ekranu i u poruci servera. */
export const NAZIV_DRZAVE: Record<Drzava, string> = {
  RS: "Srbija",
  BA: "Bosna i Hercegovina",
};

/** Međunarodni pozivni broj — za čitanje broja telefona upisanog u domaćem obliku. */
export const POZIVNI_BROJ: Record<Drzava, string> = { RS: "381", BA: "387" };

/** Oznaka države za pretragu adrese (ISO 3166-1, mala slova). */
export const KOD_DRZAVE: Record<Drzava, string> = { RS: "rs", BA: "ba" };

/**
 * Granice države sa malim pojasom — tačka van njih je greška unosa, ne provera
 * prebivališta. Pravougaonici se preklapaju uz Drinu, pa tačka sama ne određuje
 * državu: država se uvek čita iz mesta, a tačka se samo proverava prema njoj.
 */
const GRANICE: Record<Drzava, { latOd: number; latDo: number; lngOd: number; lngDo: number }> = {
  RS: { latOd: 41.8, latDo: 46.3, lngOd: 18.7, lngDo: 23.1 },
  BA: { latOd: 42.5, latDo: 45.3, lngOd: 15.7, lngDo: 19.7 },
};

/** Da li je tačka unutar granica države. */
export function tackaUDrzavi(lat: number, lng: number, drzava: Drzava): boolean {
  const g = GRANICE[drzava];
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= g.latOd && lat <= g.latDo && lng >= g.lngOd && lng <= g.lngDo
  );
}

/** „Sarajevo” + BA → „Sarajevo (BiH)”; za Srbiju naziv ostaje kakav jeste. */
export function saOznakomDrzave(naziv: string, drzava: Drzava): string {
  return drzava === "RS" ? naziv : `${naziv} (${OZNAKE[drzava]})`;
}

/** Država mesta po oznaci u nazivu. Prazno, nepoznato i mesto bez oznake → Srbija. */
export function drzavaMesta(mesto: string | null | undefined): Drzava {
  const s = (mesto ?? "").trim();
  for (const [drzava, oznaka] of Object.entries(OZNAKE) as [Exclude<Drzava, "RS">, string][]) {
    if (s.endsWith(` (${oznaka})`)) return drzava;
  }
  return "RS";
}

/** Naziv mesta bez oznake države („Sarajevo (BiH)” → „Sarajevo”). */
export function bezOznakeDrzave(mesto: string): string {
  const drzava = drzavaMesta(mesto);
  return drzava === "RS" ? mesto : mesto.trim().slice(0, -` (${OZNAKE[drzava]})`.length);
}

/** Delovi sistema koji se licima van Srbije otvaraju posebnom odlukom. */
export const DELOVI_SISTEMA = [
  "DONACIJE",
  "VAUCERI",
  "POKROVITELJSTVO",
  "NABAVKE",
  "OPERATIVNI",
  "TIM_KOLA",
  "ZADRUGE",
  "PROGRAMI",
  "DECA",
] as const;

export type DeoSistema = (typeof DELOVI_SISTEMA)[number];

/**
 * Šta licima koja žive u državi NIJE otvoreno. Srbija: ništa. Bosna i Hercegovina:
 * svi delovi sa spiska, dok ih ne otvori nova odluka.
 */
export const ZATVORENO_ZA_DRZAVU: Record<Drzava, readonly DeoSistema[]> = {
  RS: [],
  BA: DELOVI_SISTEMA,
};

/** Delovi koji licima iz te države nisu otvoreni — za `/api/me`, meni i napomenu na ekranu. */
export function zatvoreniDelovi(drzava: Drzava): DeoSistema[] {
  return [...ZATVORENO_ZA_DRZAVU[drzava]];
}

/**
 * Stranice svakog dela. Po njima meni izostavlja stavku, a okvir aplikacije ispisuje
 * napomenu kad lice otvori stranicu dela koji mu nije otvoren (stari link, obaveštenje).
 * 🔴 Ovo je samo prikaz: radnju odbija server (`proveriDeoSistema`).
 */
export const STRANICE_DELA: Record<DeoSistema, readonly string[]> = {
  DONACIJE: ["/doniraj", "/donacije", "/podrzi-kolo"],
  VAUCERI: ["/vauceri"],
  POKROVITELJSTVO: ["/postani-pokrovitelj"],
  NABAVKE: ["/nabavke"],
  OPERATIVNI: ["/doprinos-oglasi"],
  TIM_KOLA: ["/tim-kola"],
  ZADRUGE: ["/zadruge"],
  PROGRAMI: ["/programi"],
  DECA: ["/deca"],
};

/** Kom delu sistema pripada stranica; `null` za sve ostale. */
export function deoStranice(putanja: string): DeoSistema | null {
  for (const deo of DELOVI_SISTEMA) {
    if (STRANICE_DELA[deo].some((s) => putanja === s || putanja.startsWith(`${s}/`))) return deo;
  }
  return null;
}

/** Da li je deo sistema otvoren licima koja žive u toj državi. */
export function deoOtvoren(deo: DeoSistema, drzava: Drzava): boolean {
  return !ZATVORENO_ZA_DRZAVU[drzava].includes(deo);
}

/** Isto, po mestu sa naloga. */
export function deoOtvorenZaMesto(deo: DeoSistema, mesto: string | null | undefined): boolean {
  return deoOtvoren(deo, drzavaMesta(mesto));
}

/**
 * Poruka servera kad lice pokuša radnju u delu koji mu nije otvoren. Jedna rečenica
 * za sve delove: razlog je isti, a spisak onoga što jeste otvoreno stoji na ekranu.
 * 🔴 Tekst je doslovno isti kao `drzava.nije_otvoreno_bih` u `messages/sr.json`.
 */
export const PORUKA_DEO_NIJE_OTVOREN: Record<Exclude<Drzava, "RS">, string> = {
  BA: "Ovaj deo sistema još nije otvoren za ljude koji žive u Bosni i Hercegovini.",
};

/**
 * Poruka pri upisu mesta van Srbije uz nalog deteta ili nalog roditelja sa povezanim
 * detetom: nalozi dece toj državi nisu otvoreni, pa se takvo mesto ne upisuje.
 */
export const PORUKA_MESTO_UZ_DETE =
  "Nalozi dece još nisu otvoreni za ljude koji žive u Bosni i Hercegovini, pa se uz ovaj nalog ne može upisati mesto u toj državi.";
