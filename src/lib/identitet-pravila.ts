/**
 * Čista pravila za ime i prezime — Pravilnik o KOLO sistemu čl. 31, Politika
 * privatnosti čl. 24 (set 5.3.2, odluka vlasnika O5). Bez Prisme: uvozi ih i
 * pretraživač.
 *
 * Ime i prezime je JEDNO polje profila (`UserPodaci.punoIme`) koje upisuje sam
 * korisnik; obavezno je samo za gazdinstvo, javnu donaciju, zadrugu,
 * pokroviteljstvo i spisak za poziv. Oznaku „ime potvrđeno“ daje samo dokument:
 * izvod računa Fondacije (uplatilac po javnoj donaciji) ili registar u kome je
 * pokrovitelj upisan. Oznaka je samo informacija i u Kolo ne vodi. Nepotvrđeno ime
 * korisnik menja sam; potvrđeno samo Fondacija, uz nov dokument.
 *
 * 🔴 Ime se nikad ne upisuje u zapis POEN-a (opis transakcije); kandidatima Kola se
 * ne prikazuje. Brana: `__tests__/identitet-izvor.test.ts`.
 */

/** Učešće uz koje se ime traži; donacija i pokroviteljstvo uz to i potvrđuju ime. */
export type IzvorIdentiteta = "GAZDINSTVO" | "DONACIJA" | "ZADRUGA" | "POKROVITELJSTVO" | "SPISAK_ZA_POZIV";

export const MAX_IME_PREZIME = 100;

export type ProveraImena = { ok: true; imePrezime: string } | { ok: false; razlog: string };

/** Sređuje unos (razmaci) i proverava da ima bar dve reči — ime i prezime. */
export function procitajImePrezime(unos: unknown): ProveraImena {
  const s = typeof unos === "string" ? unos.trim().replace(/\s+/g, " ") : "";
  if (s.length > MAX_IME_PREZIME) return { ok: false, razlog: "Ime i prezime je predugačko." };
  const reci = s.split(" ").filter((r) => /\p{L}/u.test(r));
  if (reci.length < 2 || s.length < 4) return { ok: false, razlog: "Upiši ime i prezime." };
  if (/\d/.test(s)) return { ok: false, razlog: "Ime i prezime ne sadrži cifre." };
  return { ok: true, imePrezime: s };
}

/**
 * Ključ poređenja: bez dijakritika, malim slovima, reči poređane — „Šarić Nikola"
 * i „nikola saric" su isto ime. Isti postupak kao `normalizujUplatioca`, da
 * uplatilac i upisano ime daju isti ključ.
 */
export function kljucImena(ime: string | null | undefined): string | null {
  if (!ime) return null;
  const reci = ime
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  const k = reci.join(" ");
  return k.length >= 3 ? k : null;
}

export function istoIme(a: string | null | undefined, b: string | null | undefined): boolean {
  const ka = kljucImena(a);
  return ka !== null && ka === kljucImena(b);
}

/**
 * Jedan nalog, jedno ime (čl. 31 st. 1 i 3): novo ime iz učešća menja nepotvrđeno
 * ime na profilu, a potvrđeno ne menja — ako se razlikuje, učešće se odbija, a
 * ispravka ide preko Fondacije uz nov dokument.
 *
 * `MALOLETAN` — za maloletni nalog se ime ne vodi (čl. 31 st. 7). Pozivaoci
 * proveravaju samo `RAZLIKUJE_SE`, pa za njih ovaj ishod znači „ništa nije upisano".
 */
export type IshodUpisa = "UPISANO" | "ISTO" | "RAZLIKUJE_SE" | "MALOLETAN";

/**
 * `potvrdjeno` je ime samo ako ima oznaku „ime potvrđeno“; nepotvrđeno ime ne
 * sprečava upis drugog imena, jer ga korisnik ionako menja sam.
 */
export function ishodUpisa(potvrdjeno: string | null | undefined, novo: string): IshodUpisa {
  if (!potvrdjeno) return "UPISANO";
  return istoIme(potvrdjeno, novo) ? "ISTO" : "RAZLIKUJE_SE";
}

/** Dokument kojim se ime potvrđuje, po učešću. Ostala učešća ime ne potvrđuju. */
export function potvrdaPoUcescu(izvor: IzvorIdentiteta): "IZVOD" | "REGISTAR" | null {
  if (izvor === "DONACIJA") return "IZVOD";
  if (izvor === "POKROVITELJSTVO") return "REGISTAR";
  return null;
}

export const PORUKA_DRUGO_IME =
  "Uz ovaj nalog je potvrđeno drugo ime i prezime. Potvrđeno ime menja se samo preko Fondacije, uz nov dokument.";
