import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { zakaziPush } from "@/lib/push";
import { posaljiEmailKorisniku } from "@/lib/email";

/**
 * Šta ide posle svake nove poruke u razgovoru između dva korisnika: push i mejl
 * primaocu.
 *
 * Jedno mesto za oba ulaza: poruku u otvorenom razgovoru (`POST /api/poruke/[konvId]`)
 * i prvu poruku sa stranice oglasa (`POST /api/poruke` sa `tekst`, 29.11.2026), koja
 * razgovor otvara tek kad je poruka napisana. Da su obaveštenja prepisana u dve
 * rute, prva bi se razišla pri prvoj izmeni, a oglašivač ne bi saznao da mu je
 * neko pisao.
 */

/** Posao posle odgovora: `after()` drži funkciju živom dok se ne završi; van zahteva (test) odmah. */
export function zakaziPosle(posao: () => Promise<unknown>): void {
  try {
    after(posao);
  } catch {
    void posao();
  }
}

export function posleNovePoruke(o: {
  konvId: string;
  poruka: { id: string; tekst: string };
  posiljac: { id: string; pseudonim: string };
  primalacId: string;
}): void {
  const { konvId, poruka, posiljac, primalacId } = o;
  const isecak = poruka.tekst.length > 120 ? `${poruka.tekst.slice(0, 120)}…` : poruka.tekst;
  zakaziPush(primalacId, {
    naslov: `Nova poruka — ${posiljac.pseudonim}`,
    tekst: isecak,
    link: `/poruke?k=${konvId}`,
    tip: "poruka",
  });

  // Email primaocu — samo za PRVU nepročitanu poruku u nizu. Dok primalac ne
  // otvori konverzaciju, dalje poruke ne šalju mejl (inače bi razgovor od deset
  // poruka poslao deset mejlova). Kad pročita, sledeća poruka opet šalje.
  // Ide kroz `after()`, kao push: goli `void (async …)` serverless funkcija zamrzne
  // čim se vrati odgovor, pa mejl tiho ne ode (poruke od 02.11.2026 bez odgovora).
  zakaziPosle(async () => {
    try {
      const neprocitane = await prisma.poruka.count({
        where: {
          konverzacijaId: konvId,
          posiljacId: posiljac.id,
          procitana: false,
          id: { not: poruka.id },
        },
      });
      if (neprocitane > 0) return;
      await posaljiEmailKorisniku(primalacId, {
        naslov: `Nova poruka — ${posiljac.pseudonim}`,
        tekst: isecak,
        link: `/poruke?k=${konvId}`,
        linkTekst: "Otvori poruku",
      });
    } catch (err) {
      console.error("[poruke] Email obaveštenje nije poslato:", err);
    }
  });
}
