/**
 * Uplata sa računa i potvrda o uplati — čista pravila, bez Prisme (Pravilnik o
 * pokroviteljstvu i donacijama čl. 3, 4, 6 i 20; Pravilnik o KOLO sistemu čl. 36, 37;
 * set 5.0.9, a od seta 5.3.0 bez donacije unapred). Uvozi ih i pretraživač (dugmad za iznos).
 *
 * 🔴 Donacija unapred je ukinuta (set 5.3.0, odluka vlasnika 06.12.2026): potvrda o uplati
 * ništa ne evidentira, ona samo pomaže da se uplata pronađe. Doprinos se evidentira tek
 * kada Fondacija utvrdi prijem.
 *
 * 🔴 Tabele se ne prepisuju u ekrane (CLAUDE.md pravilo 10): iznosi, prag i rokovi se
 * čitaju odavde.
 */

/** Najmanji iznos jedne donacije (donacije čl. 3 st. 1). */
export const MIN_DONACIJA_RSD = 1_000;

/** Ponuđeni iznosi na stranici „Doniraj" (uz „Drugi iznos"). Nisu nivoi i ne nose POEN. */
export const PONUDJENI_IZNOSI_RSD = [1_000, 2_000, 5_000, 10_000, 20_000, 50_000] as const;

/**
 * Fondacija utvrđuje prijem u roku od 24 časa od kada su sredstva odobrena na njenom
 * računu (donacije čl. 6 st. 5, set 5.3.0) — svakog dana; doprinos se evidentira tek tada.
 */
export const ROK_UTVRDJENJA_SATI = 24;

/**
 * Kada ni posle ovoliko radnih dana od prihvatanja potvrde o uplati sredstva nisu odobrena,
 * Fondacija utvrđuje da donacija nije primljena (donacije čl. 6 st. 6, set 5.3.0).
 */
export const RADNIH_DANA_DO_NIJE_PRIMLJENO = 3;

/** Dan u nedelji po srpskom vremenu (0 = nedelja … 6 = subota). */
function danUNedeljiSrbija(d: Date): number {
  const ime = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Belgrade", weekday: "short" }).format(d);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(ime);
}

/**
 * Trenutak od koga Fondacija sme da utvrdi da donacija nije primljena: tri radna dana
 * (ponedeljak–petak) posle prihvatanja potvrde. Subota i nedelja se ne broje; državni
 * praznici se ne vode — odluku i tada donosi čovek, a rok je samo najraniji trenutak.
 */
export function smeNijePrimljenoOd(potvrdaAt: Date): Date {
  let d = new Date(potvrdaAt.getTime());
  let radnih = 0;
  while (radnih < RADNIH_DANA_DO_NIJE_PRIMLJENO) {
    d = new Date(d.getTime() + 24 * 3600_000);
    const dan = danUNedeljiSrbija(d);
    if (dan !== 0 && dan !== 6) radnih++;
  }
  return d;
}

/** Da li je rok iz čl. 6 st. 6 istekao. */
export function smeNijePrimljeno(potvrdaAt: Date | null, sada = new Date()): boolean {
  if (!potvrdaAt) return false;
  return smeNijePrimljenoOd(potvrdaAt).getTime() <= sada.getTime();
}

/** Najveća potvrda o uplati koja se prima (posle smanjenja slike u pretraživaču). */
export const MAX_POTVRDA_BAJTOVA = 5 * 1024 * 1024;
export const DOZVOLJENI_TIPOVI_POTVRDE = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

// ─── Čitanje potvrde o uplati (čl. 6 st. 4) ─────────────────────────────────

export type OcekivanoUplata = {
  iznosRSD: number;
  /** Račun Fondacije, 18 cifara. */
  racun: string;
  /** Poziv na broj BEZ modela (kontrola + osnova). */
  pozivNaBroj: string;
  /** Ime i prezime iz evidencije identiteta (ili sa profila), za poređenje sa platiocem. */
  imeDonatora: string | null;
  /** Najranije prihvatljiv datum uplate (pravljenje QR koda / najave). */
  najranije: Date;
};

export type ProcitanaPotvrda = {
  iznosRSD: number | null;
  datum: Date | null;
  racun: string | null;
  pozivNaBroj: string | null;
  platilac: string | null;
};

export type IshodCitanja =
  | { ok: true; procitano: ProcitanaPotvrda; platilacSePoklapa: boolean }
  | { ok: false; razlog: "NECITLJIVO" | "IZNOS" | "RACUN" | "POZIV" | "DATUM"; procitano: ProcitanaPotvrda };

function samoCifre(s: string): string {
  return s.replace(/\D/g, "");
}

/** Mala slova, bez dijakritike — da se „Petrović" i „PETROVIC" poklope. */
export function normalizujTekst(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Svi iznosi u tekstu kao brojevi (1.000,00 · 1000,00 · 1,000.00 · 1 000,00 · 1000). */
export function iznosiUTekstu(tekst: string): number[] {
  const nadjeni: number[] = [];
  const re = /\d{1,3}(?:[.\s ]\d{3})+(?:,\d{2})?|\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:[.,]\d{2})?/g;
  for (const m of tekst.match(re) ?? []) {
    let s = m.replace(/[\s ]/g, "");
    if (/,\d{2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    else if (/\.\d{2}$/.test(s) && s.includes(",")) s = s.replace(/,/g, "");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    else if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
    const n = Number(s);
    if (Number.isFinite(n)) nadjeni.push(n);
  }
  return nadjeni;
}

/** Datumi u tekstu (dd.mm.yyyy, dd/mm/yyyy, yyyy-mm-dd). */
export function datumiUTekstu(tekst: string): Date[] {
  const out: Date[] = [];
  for (const m of tekst.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g)) {
    const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
    if (!Number.isNaN(d.getTime()) && d.getUTCDate() === Number(m[1])) out.push(d);
  }
  for (const m of tekst.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (!Number.isNaN(d.getTime())) out.push(d);
  }
  return out;
}

/**
 * Da li tekst potvrde nosi baš ovaj poziv na broj kao CEO broj (sa modelom 97 ispred ili
 * bez njega). 🔴 Ne traži se u svim ciframa potvrde spojenim u jedan niz: kratak poziv na
 * broj (npr. "5315", odluka vlasnika 06.12.2026) bi se tako slučajno „našao“ u broju
 * računa, iznosu ili broju transakcije. Broj čine grupe cifara razdvojene jednim
 * razmakom ili crticom („97 53-15“, „5315“); tačka, zarez, dvotačka i novi red ga
 * prekidaju, pa se datum, vreme i iznos ne spajaju sa njim.
 */
export function pozivUTekstu(tekst: string, poziv: string): boolean {
  if (!poziv) return false;
  for (const niz of tekst.match(/\d+(?:[ \u00a0-]\d+)*/g) ?? []) {
    const grupe = niz.split(/[ \u00a0-]/);
    for (let i = 0; i < grupe.length; i++) {
      let spojeno = "";
      for (let j = i; j < grupe.length && spojeno.length < poziv.length + 2; j++) {
        spojeno += grupe[j];
        if (spojeno === poziv || spojeno === `97${poziv}`) return true;
      }
    }
  }
  return false;
}

/**
 * Upoređuje tekst pročitan sa potvrde sa onim što donacija očekuje. Ne izvlači podatke
 * „naslepo": traži tačno očekivane vrednosti (račun, poziv na broj, iznos), pa je
 * otporno na raspored koji svaka banka ima drugačiji.
 *
 * 🔴 Ovo je samo uslov da se potvrda PRIHVATI. Prijem i dalje utvrđuje Fondacija
 * iz izvoda (čl. 6 st. 3) — potvrda nije utvrđenje prijema.
 */
export function uporediPotvrdu(tekst: string, ocekivano: OcekivanoUplata, sada = new Date()): IshodCitanja {
  const procitano: ProcitanaPotvrda = { iznosRSD: null, datum: null, racun: null, pozivNaBroj: null, platilac: null };
  const t = tekst ?? "";
  if (t.replace(/\s/g, "").length < 20) return { ok: false, razlog: "NECITLJIVO", procitano };

  const cifre = samoCifre(t);
  // Račun: 18 cifara, sa crticama ili bez (325-9500700238011-82).
  if (cifre.includes(ocekivano.racun)) procitano.racun = ocekivano.racun;
  // Poziv na broj: kontrola + osnova, sa ili bez modela 97 ispred, sa razmacima ili crticama.
  const poziv = samoCifre(ocekivano.pozivNaBroj);
  if (poziv && pozivUTekstu(t, poziv)) procitano.pozivNaBroj = poziv;
  // Iznos: mora se pojaviti tačno (na pare).
  if (iznosiUTekstu(t).some((n) => Math.abs(n - ocekivano.iznosRSD) < 0.005)) procitano.iznosRSD = ocekivano.iznosRSD;
  // Datum: najbliži „sada" koji nije pre najave (dan ranije, zbog vremenskih zona) ni posle sutra.
  const od = ocekivano.najranije.getTime() - 24 * 3600_000;
  const doD = sada.getTime() + 24 * 3600_000;
  const datumi = datumiUTekstu(t).filter((d) => d.getTime() >= od && d.getTime() <= doD);
  if (datumi.length) procitano.datum = datumi.sort((a, b) => b.getTime() - a.getTime())[0];
  // Platilac: sve reči imena donatora moraju biti u tekstu potvrde.
  let platilacSePoklapa = false;
  if (ocekivano.imeDonatora) {
    const reci = normalizujTekst(ocekivano.imeDonatora).split(/\s+/).filter((r) => r.length >= 2);
    const nt = normalizujTekst(t);
    platilacSePoklapa = reci.length >= 2 && reci.every((r) => nt.includes(r));
    if (platilacSePoklapa) procitano.platilac = ocekivano.imeDonatora;
  }

  if (!procitano.racun) return { ok: false, razlog: "RACUN", procitano };
  if (!procitano.pozivNaBroj) return { ok: false, razlog: "POZIV", procitano };
  if (procitano.iznosRSD === null) return { ok: false, razlog: "IZNOS", procitano };
  if (!procitano.datum) return { ok: false, razlog: "DATUM", procitano };
  return { ok: true, procitano, platilacSePoklapa };
}
