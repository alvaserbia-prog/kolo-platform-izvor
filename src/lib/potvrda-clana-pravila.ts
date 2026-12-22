/**
 * Potvrda gosta Kola posle razgovora telefonom i spisak povezanih
 * (Pravilnik o dokazu stvarnosti čl. 8, 11, 16, 17; set 4.8.3) — ČISTA pravila, bez Prisme.
 *
 *  - Čuvar Kola sme da potvrdi gosta Kola posle razgovora telefonom samo kad
 *    je ovaj u Kolu najmanje `DANA_U_KOLU_ZA_RAZGOVOR` dana, protiv njega nije
 *    usvojena prijava razmene ni prijava oglasa, i nije završen nadzorni predmet
 *    utvrđenjem lažne verifikacije (čl. 16 st. 1). Iste uslove ispunjava i ko traži
 *    razgovor radi potvrde (čl. 16 st. 2).
 *  - Svakome na spisku Fondacija obezbeđuje poziv u roku od `ROK_POZIVA_DANA` dana;
 *    upisnik ZRNA je prvi, a njemu u roku od `ROK_POZIVA_UPISNIKA_ZRNA_DANA` dana (čl. 11).
 *  - Spisak povezanih: jedan nivo naniže (koje je uveo dok je bio bez potvrde) i
 *    jedan naviše (ko je njega uveo), samo dok su još gosti Kola (čl. 17).
 *    Potvrda uvodioca je izuzetak od čl. 28 i uvek je u nadzoru (čl. 17 st. 3).
 *
 * 🔴 Potvrda nikad ne nastupa automatski — svaka je lična odluka onoga ko potvrđuje.
 *
 * Bez Prisme: uvozi ga i pretraživač.
 */

/** Najmanje dana u Kolu pre potvrde posle razgovora telefonom (čl. 16 st. 1 t. 1). */
export const DANA_U_KOLU_ZA_RAZGOVOR = 30;

/** Rok u kome Fondacija obezbeđuje poziv svakome na spisku za poziv (čl. 11 st. 1). */
export const ROK_POZIVA_DANA = 7;

/** Rok u kome Fondacija obezbeđuje poziv upisniku ZRNA (čl. 11 st. 2). */
export const ROK_POZIVA_UPISNIKA_ZRNA_DANA = 3;

const DAN_MS = 24 * 60 * 60 * 1000;

export type UslovRazgovora = "TRIDESET_DANA" | "PRIJAVA" | "NADZOR";

export type ProveraRazgovora =
  | { ok: true }
  | { ok: false; uslov: UslovRazgovora; /** Samo kod TRIDESET_DANA: od kada je uslov ispunjen. */ odDana: Date | null };

/**
 * Uslovi iz čl. 16 st. 1. `uvedenAt` je trenutak uvođenja u Kolo (verifikaciona
 * veza); `null` znači da učesnik nije uveden.
 */
export function proveriUsloveRazgovora(u: {
  uvedenAt: Date | null;
  usvojenihPrijava: number;
  utvrdjenihLaznih: number;
  sada: Date;
}): ProveraRazgovora {
  if (u.usvojenihPrijava > 0) return { ok: false, uslov: "PRIJAVA", odDana: null };
  if (u.utvrdjenihLaznih > 0) return { ok: false, uslov: "NADZOR", odDana: null };
  if (!u.uvedenAt) return { ok: false, uslov: "TRIDESET_DANA", odDana: null };
  const od = new Date(u.uvedenAt.getTime() + DANA_U_KOLU_ZA_RAZGOVOR * DAN_MS);
  if (u.sada < od) return { ok: false, uslov: "TRIDESET_DANA", odDana: od };
  return { ok: true };
}

/** Do kada Fondacija obezbeđuje poziv upisniku ZRNA (čl. 11 st. 2). */
export function rokPozivaUpisnika(naSpiskuOd: Date): Date {
  return new Date(naSpiskuOd.getTime() + ROK_POZIVA_UPISNIKA_ZRNA_DANA * DAN_MS);
}

/** Do kada Fondacija obezbeđuje poziv onome ko je na spisku (čl. 11); upisniku ZRNA kraći rok. */
export function rokPoziva(naSpiskuOd: Date, upisnikZrna: boolean): Date {
  return upisnikZrna ? rokPozivaUpisnika(naSpiskuOd) : new Date(naSpiskuOd.getTime() + ROK_POZIVA_DANA * DAN_MS);
}

/**
 * Rok iz čl. 11 je prošao. Od tada član Kola koji je poziv otvorio može korisnika skinuti
 * sa spiska (čl. 12 st. 5; set 5.3.9) — bez obzira na to da li je ime i broj neko otvarao.
 */
export function rokPozivaProsao(naSpiskuOd: Date, upisnikZrna: boolean, sada: Date): boolean {
  return rokPoziva(naSpiskuOd, upisnikZrna).getTime() < sada.getTime();
}

/**
 * Poziv kasni (crveni krug, odluka vlasnika 24.10.2026): rok iz čl. 11 je prošao, a
 * niko od članova Kola nije otvorio ime i broj otkako je čovek na spisku. Otvaranje
 * je jedini trag poziva koji sistem ima — šta je bilo u razgovoru ne beleži.
 */
export function jePozivZakasnio(
  naSpiskuOd: Date,
  upisnikZrna: boolean,
  otvorenPosleUlaska: boolean,
  sada: Date,
): boolean {
  return !otvorenPosleUlaska && rokPozivaProsao(naSpiskuOd, upisnikZrna, sada);
}

/**
 * Redosled spiska za poziv: upisnici ZRNA koji traže potvrdu prvi (dokaz stvarnosti čl. 8
 * st. 4 — „dolazi na prvo mesto spiska"), pa oni kojima je rok prošao (`zakasnio`, odluka
 * vlasnika 29.11.2026: kome je rok prošao, njemu se javlja u najkraćem roku), pa svi ostali
 * po vremenu dospeća. Redosled ne menja ni rok ni pravo na poziv.
 */
export function redosledSpiska<T extends { prioritet: boolean; zakasnio?: boolean; createdAt: Date | string }>(
  redovi: T[],
): T[] {
  const t = (x: Date | string) => (typeof x === "string" ? Date.parse(x) : x.getTime());
  return [...redovi].sort(
    (a, b) =>
      Number(b.prioritet) - Number(a.prioritet) ||
      Number(!!b.zakasnio) - Number(!!a.zakasnio) ||
      t(a.createdAt) - t(b.createdAt),
  );
}

export type Povezan = { userId: string; smer: "NANIZE" | "NAVISE" };

/**
 * Spisak povezanih (čl. 17 st. 1) iz grafa: `uveo` su uvođenja koja je učesnik obavio
 * dok je bio gost Kola, `uvodilac` je onaj ko je njega uveo. Ostaju samo oni
 * koji su još gosti Kola (`bezPotvrde`).
 */
export function spisakPovezanih(u: {
  uveo: string[];
  uvodilac: string | null;
  bezPotvrde: (id: string) => boolean;
}): Povezan[] {
  const out: Povezan[] = [];
  const vidjeni = new Set<string>();
  for (const id of u.uveo) {
    if (vidjeni.has(id) || !u.bezPotvrde(id)) continue;
    vidjeni.add(id);
    out.push({ userId: id, smer: "NANIZE" });
  }
  if (u.uvodilac && !vidjeni.has(u.uvodilac) && u.bezPotvrde(u.uvodilac)) {
    out.push({ userId: u.uvodilac, smer: "NAVISE" });
  }
  return out;
}
