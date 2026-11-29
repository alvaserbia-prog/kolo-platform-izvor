import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { zakaziPush } from "@/lib/push";
import { posaljiEmailKorisniku } from "@/lib/email";
import { obavesti } from "@/lib/notifikacije";

/**
 * Šta ide posle svake nove poruke u razgovoru između dva korisnika: push, mejl
 * primaocu i, kad punoletno lice prvi put piše detetu, zvonce roditeljima.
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

type UcesnikRazgovora = { id: string; maloletan: boolean; roditeljIds: string[] };

export function posleNovePoruke(o: {
  konvId: string;
  poruka: { id: string; tekst: string };
  posiljac: { id: string; pseudonim: string };
  primalacId: string;
  ja: UcesnikRazgovora;
  drugi: UcesnikRazgovora;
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

  // Modul Deca, deca čl. 19 st. 3: roditelj se obaveštava SAMO pri prvom javljanju u
  // novom razgovoru sa punoletnim licem. Svaka poruka bi značila da roditelj prati
  // ritam prepiske, a on je ni ne čita — ono što mu treba je da zna da je razgovor
  // uopšte počeo. Ne baca i ne blokira odgovor.
  zakaziPosle(() => obavestiRoditeljeONovomRazgovoru(konvId, posiljac.id, o.ja, o.drugi));
}

/** Prvo javljanje punoletnog lica u razgovoru sa detetom — roditeljima ide zvonce. */
async function obavestiRoditeljeONovomRazgovoru(
  konvId: string,
  posiljacId: string,
  ja: { maloletan: boolean; roditeljIds: string[] },
  drugi: { id: string; maloletan: boolean; roditeljIds: string[] },
) {
  try {
    if (ja.maloletan === drugi.maloletan) return;
    const dete = ja.maloletan ? { id: posiljacId, roditeljIds: ja.roditeljIds } : drugi;
    const brojPoruka = await prisma.poruka.count({ where: { konverzacijaId: konvId } });
    if (brojPoruka !== 1) return;

    const [deteUser, drugiUser] = await Promise.all([
      prisma.user.findUnique({ where: { id: dete.id }, select: { pseudonim: true } }),
      prisma.user.findUnique({
        where: { id: dete.id === posiljacId ? drugi.id : posiljacId },
        select: { pseudonim: true },
      }),
    ]);
    for (const roditeljId of dete.roditeljIds) {
      await obavesti(roditeljId, {
        tip: "dete_razgovor_odrasli",
        kljuc: "notifikacije.dete_razgovor_odrasli",
        parametri: { dete: deteUser?.pseudonim ?? "", pseudonim: drugiUser?.pseudonim ?? "" },
        naslov: "Nov razgovor tvog deteta sa punoletnim korisnikom",
        tekst: `${deteUser?.pseudonim ?? "Tvoje dete"} vodi razgovor sa korisnikom ${drugiUser?.pseudonim ?? "?"}. Razgovor možeš da pročitaš na profilu deteta.`,
        link: `/deca/${dete.id}`,
      }).catch(() => {});
    }
  } catch (e) {
    console.error("[poruke] Obaveštenje roditelju nije poslato:", e);
  }
}
