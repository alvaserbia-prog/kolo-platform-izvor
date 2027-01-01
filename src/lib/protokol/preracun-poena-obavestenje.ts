/**
 * Obaveštenje o preračunu starih zapisa: jedno po čoveku kome se stanje menja, tekst vlasnika
 * (31.12.2026). Zvonce se upisuje u istoj transakciji sa preračunom, pa ne može da izostane; push ide
 * posle. Mejl se ne šalje.
 */
import { zakaziPush } from "@/lib/push";
import { prevedi } from "@/lib/prevod-servera";
import { PRERACUN } from "@/lib/preracun-poena-pravila";
import { meraPrimaoca } from "@/lib/mera";

const TIP = "preracun_poena";
const KLJUC = "notifikacije.preracun_poena";
const LINK = "/novcanik";

type Primalac = { userId: string; razlika: number; jezik: string | null; mera: string | null; location: string | null };

const parametri = (razlika: number) => ({
  iznos: razlika,
  novi: PRERACUN.EMISIJA_VERIFIKACIJA.novi,
  stari: PRERACUN.EMISIJA_VERIFIKACIJA.stari,
  hranaNovi: PRERACUN.EMISIJA_GAZDINSTVO.novi,
  hranaStari: PRERACUN.EMISIJA_GAZDINSTVO.stari,
});

export function obavestenjePreracun(p: Primalac) {
  return {
    userId: p.userId,
    tip: TIP,
    kljuc: KLJUC,
    parametri: parametri(p.razlika),
    naslov: prevedi("sr", `${KLJUC}_naslov`, parametri(p.razlika)),
    tekst: prevedi("sr", `${KLJUC}_tekst`, parametri(p.razlika)),
    link: LINK,
  };
}

export function pushPreracun(p: Primalac) {
  const mera = meraPrimaoca(p);
  zakaziPush(p.userId, {
    naslov: prevedi(p.jezik, `${KLJUC}_naslov`, parametri(p.razlika), undefined, mera),
    tekst: prevedi(p.jezik, `${KLJUC}_tekst`, parametri(p.razlika), undefined, mera),
    link: LINK,
    tip: TIP,
  });
}
