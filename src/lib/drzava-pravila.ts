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
 * (Sombor)”) nisu oznaka države — oznaka je samo tačan završetak iz `OZNAKE`
 * ili naziv države sa spiska `DRZAVE_SVETA`.
 *
 * Lice koje živi u državi koja nema sopstveni šifarnik naselja (set 5.2.9, odluka
 * vlasnika 05.12.2026: „dijaspora”) bira državu sa spiska i sam upisuje mesto:
 * „Minhen (Nemačka)”. Za sistem je to jedna grupa, `OSTALE`: mesto nema tačku na
 * mapi, a otvoreno joj je isto što i licima iz BiH, osim gazdinstava.
 *
 * Za Crnu Goru važe ista pravila kao za BiH (odluka vlasnika 22.12.2026): ima šifarnik
 * (`naselja-cg.ts`), pa se mesto bira sa spiska i ima tačku — „Bar (Crna Gora)”, „Grab
 * (Bijelo Polje, Crna Gora)” — a otvoreno joj je isto što i BiH.
 *
 * ─── Šta je otvoreno ────────────────────────────────────────────────────────
 *
 * Odluka iz čl. 53 st. 4 određuje koji se delovi sistema otvaraju licima koja žive
 * u državi. Ovde je zapisano obrnuto — šta im NIJE otvoreno — jer je sve ostalo
 * (nalog, oglasi, razmena, Pričaonica i poruke, lanac poznanstava, gazdinstva,
 * prigovor, izvoz i brisanje podataka) isto kao za lice koje živi u Srbiji.
 *
 * Bosna i Hercegovina (odluke vlasnika 03. i 05.12.2026), a od 22.12.2026. i Crna Gora: otvara se, a sve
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

import { DRZAVE_SVETA } from "./drzave-sveta";

/** Srbija, BiH i Crna Gora (sopstveni šifarnik naselja) i sve ostale države (mesto upisuje lice). */
export type Drzava = "RS" | "BA" | "ME" | "OSTALE";

/** Država sa sopstvenim šifarnikom naselja: mesto se bira sa spiska i ima tačku. */
export type DrzavaSaSifarnikom = Exclude<Drzava, "OSTALE">;

/** Delovi BiH koji stoje uz mesto umesto naziva države (odluka vlasnika 22.12.2026). */
export type Entitet = "FBiH" | "RS" | "BD";

// „Pale (RS)”, „Lukavica (Gračanica, FBiH)” i raniji zapis „Pale (BiH)”.
const OZNAKA_BIH = /( \((?:FBiH|RS|BD|BiH)\)|, (?:FBiH|RS|BD|BiH)\))$/;
// „Bar (Crna Gora)” i „Grab (Bijelo Polje, Crna Gora)”.
const OZNAKA_CG = /( \(Crna Gora\)|, Crna Gora\))$/;

/** Entitet iz naziva mesta u BiH; `null` za Srbiju, druge države i raniji zapis „(BiH)”. */
export function entitetMesta(mesto: string | null | undefined): Entitet | null {
  const m = /(?: \(|, )(FBiH|RS|BD)\)$/.exec((mesto ?? "").trim());
  return (m?.[1] as Entitet) ?? null;
}

/** Raniji oblik oznake BiH u nazivu mesta. Srbija nema oznaku. */
export const OZNAKE: Record<Exclude<DrzavaSaSifarnikom, "RS">, string> = { BA: "BiH", ME: "Crna Gora" };

/** Pun naziv države, za tekst na ekranu i u poruci servera. */
export const NAZIV_DRZAVE: Record<Drzava, string> = {
  RS: "Srbija",
  BA: "Bosna i Hercegovina",
  ME: "Crna Gora",
  OSTALE: "druga država",
};

/** Države koje Pijaca nudi u filteru države (odluka vlasnika 22.12.2026). */
export const DRZAVE_U_FILTERU = ["RS", "BA"] as const;

/** Međunarodni pozivni broj — za čitanje broja telefona upisanog u domaćem obliku. */
export const POZIVNI_BROJ: Partial<Record<Drzava, string>> = { RS: "381", BA: "387", ME: "382" };

/**
 * Oznake za pretragu adrese (`countrycodes` Nominatim-a, mala slova). Nominatim
 * (OpenStreetMap) vodi Kosovo i Metohiju pod zasebnom oznakom, a naselja KiM su u
 * šifarniku Srbije (`naselja-kim.ts`), pa se za Srbiju traži pod obe.
 */
export const KOD_DRZAVE: Record<DrzavaSaSifarnikom, string> = { RS: "rs,xk", BA: "ba", ME: "me" };

/**
 * Granice države sa malim pojasom — tačka van njih je greška unosa, ne provera
 * prebivališta. Pravougaonici se preklapaju uz Drinu, pa tačka sama ne određuje
 * državu: država se uvek čita iz mesta, a tačka se samo proverava prema njoj.
 */
const GRANICE: Record<DrzavaSaSifarnikom, { latOd: number; latDo: number; lngOd: number; lngDo: number }> = {
  RS: { latOd: 41.8, latDo: 46.3, lngOd: 18.7, lngDo: 23.1 },
  BA: { latOd: 42.5, latDo: 45.3, lngOd: 15.7, lngDo: 19.7 },
  ME: { latOd: 41.8, latDo: 43.6, lngOd: 18.4, lngDo: 20.4 },
};

/** Da li je tačka unutar granica države. */
export function tackaUDrzavi(lat: number, lng: number, drzava: Drzava): boolean {
  if (drzava === "OSTALE") return false;
  const g = GRANICE[drzava];
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= g.latOd && lat <= g.latDo && lng >= g.lngOd && lng <= g.lngDo
  );
}

/** „Sarajevo” + BA → „Sarajevo (BiH)”; za Srbiju naziv ostaje kakav jeste. */
export function saOznakomDrzave(naziv: string, drzava: DrzavaSaSifarnikom): string {
  return drzava === "RS" ? naziv : `${naziv} (${OZNAKE[drzava]})`;
}

/** Država mesta po oznaci u nazivu. Prazno, nepoznato i mesto bez oznake → Srbija. */
export function drzavaMesta(mesto: string | null | undefined): Drzava {
  const s = (mesto ?? "").trim();
  if (OZNAKA_BIH.test(s)) return "BA";
  if (OZNAKA_CG.test(s)) return "ME"; // pre spiska država: „Crna Gora” je i na njemu
  if (drzavaSaSpiska(s)) return "OSTALE";
  return "RS";
}

const NAZIVI_DRZAVA = new Set(DRZAVE_SVETA);

/** Naziv države sa spiska iz naziva mesta („Minhen (Nemačka)” → „Nemačka”), inače `null`. */
export function drzavaSaSpiska(mesto: string | null | undefined): string | null {
  const m = /\s\(([^()]+)\)$/.exec((mesto ?? "").trim());
  return m && NAZIVI_DRZAVA.has(m[1]) ? m[1] : null;
}

/** Mesto u državi bez šifarnika, u obliku u kome se čuva: „Minhen” + „Nemačka” → „Minhen (Nemačka)”. */
export function mestoVanSrbije(mesto: string, drzava: string): string {
  return `${mesto.trim().replace(/\s+/g, " ")} (${drzava})`;
}

/** Naziv mesta bez oznake države („Pale (RS)” → „Pale”, „Minhen (Nemačka)” → „Minhen”). */
export function bezOznakeDrzave(mesto: string): string {
  const drzava = drzavaMesta(mesto);
  if (drzava === "RS") return mesto;
  // „Lukavica (Gračanica, FBiH)” → „Lukavica (Gračanica)”
  if (drzava === "BA") return mesto.trim().replace(OZNAKA_BIH, (o) => (o.startsWith(",") ? ")" : ""));
  // „Grab (Bijelo Polje, Crna Gora)” → „Grab (Bijelo Polje)”
  if (drzava === "ME") return mesto.trim().replace(OZNAKA_CG, (o) => (o.startsWith(",") ? ")" : ""));
  return mesto.trim().slice(0, -` (${drzavaSaSpiska(mesto)!})`.length);
}

/** Delovi sistema koji se licima van Srbije otvaraju posebnom odlukom. */
export const DELOVI_SISTEMA = [
  "DONACIJE",
  "VAUCERI",
  /** Pokroviteljstvo u novcu i partnerstvo. */
  "POKROVITELJSTVO",
  /** Upis pokrovitelja i pokroviteljstvo u robi i uslugama (vaučeri). */
  "POKROVITELJSTVO_DOBRA",
  "NABAVKE",
  "OPERATIVNI",
  "TIM_KOLA",
  "ZADRUGE",
  "PROGRAMI",
  "GAZDINSTVA",
] as const;

export type DeoSistema = (typeof DELOVI_SISTEMA)[number];

/** BiH i Crna Gora: gazdinstva (05.12.2026), vaučeri i pokroviteljstvo u robi (23.12.2026). */
const OTVORENO_BIH_CG: readonly DeoSistema[] = ["GAZDINSTVA", "VAUCERI", "POKROVITELJSTVO_DOBRA"];

/**
 * Šta licima koja žive u državi NIJE otvoreno. Srbija: ništa. Bosna i Hercegovina:
 * svi delovi sa spiska osim gazdinstava, dok ih ne otvori nova odluka. Ostale države
 * (set 5.2.9, odluka vlasnika 05.12.2026): isto što i BiH, a ni gazdinstva — mesto
 * nema šifarnik ni tačku, pa gazdinstvo ne bi imalo gde da stoji na mapi.
 */
export const ZATVORENO_ZA_DRZAVU: Record<Drzava, readonly DeoSistema[]> = {
  RS: [],
  BA: DELOVI_SISTEMA.filter((d) => !OTVORENO_BIH_CG.includes(d)),
  ME: DELOVI_SISTEMA.filter((d) => !OTVORENO_BIH_CG.includes(d)),
  OSTALE: DELOVI_SISTEMA,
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
  // Novac i partnerstvo nemaju svoju stranicu: dugmad su na strani pokrovitelja.
  POKROVITELJSTVO: [],
  POKROVITELJSTVO_DOBRA: ["/postani-pokrovitelj"],
  NABAVKE: ["/nabavke"],
  OPERATIVNI: ["/doprinos-oglasi"],
  TIM_KOLA: ["/tim-kola"],
  ZADRUGE: ["/zadruge"],
  PROGRAMI: ["/programi"],
  // Domaća hrana nema svoju stranu (23.12.2026): kućica je na oglasu, stanje u „Mojim oglasima".
  GAZDINSTVA: [],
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
  // Crna Gora nema sopstvenu rečenicu: tačna je i ova, a šta je otvoreno kaže tekst za BiH.
  ME: "Ovaj deo sistema još nije otvoren za ljude koji žive van Srbije.",
  OSTALE: "Ovaj deo sistema još nije otvoren za ljude koji žive van Srbije.",
};
