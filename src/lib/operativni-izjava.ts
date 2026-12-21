/**
 * Izjava izvršioca uz prijavu na zadatak operativnog doprinosa (Pravilnik o
 * operativnom doprinosu, čl. 10 st. 1 t. 3). ČISTA funkcija — bez Prisme, jer tekst
 * prikazuje i obrazac u pretraživaču.
 *
 * Akt traži izjavu da je izvršilac upoznat sa težinskom prirodom predloženog POEN-a
 * (čl. 19) i sa pravom da odustane (čl. 24). Pasus o pravnoj prirodi doprinosa („a ne
 * posao naručen od Fondacije") izašao je posle kruga 4 doktrine u aktima (odluke
 * vlasnika 19.12.2026); pasus o odustajanju ostaje (odluka vlasnika za obrasce).
 *
 * 🔴 Tekst se SNIMA na prijavu (`OglasPrijava.izjavaTekst`) i posle toga se ne
 * menja — dokument mora da govori ono što je govorio u trenutku prijave, bez
 * obzira na kasnije izmene pravilnika. Ne generisati ga ponovo pri čitanju.
 *
 * 🔴 Tekst je na SRPSKOM na svim jezicima, kao ugovor o donaciji i ugovor o
 * pokroviteljstvu: to je pravni dokument po srpskom pravu, a merodavan je
 * srpski original.
 */

export type UlazIzjaveIzvrsioca = {
  /** Naziv zadatka na koji se prijava podnosi. */
  nazivZadatka: string;
  /** Predloženi POEN zadatka; 0 znači da zadatak nije naveo iznos. */
  predlozeniPoen: number;
};

function broj(n: number): string {
  return n.toLocaleString("sr-RS");
}

export function generisiIzjavuIzvrsioca(p: UlazIzjaveIzvrsioca): string {
  const iznos =
    p.predlozeniPoen > 0
      ? `Predloženi POEN ovog zadatka iznosi ${broj(p.predlozeniPoen)}.`
      : "Ovaj zadatak ne navodi predloženi POEN.";

  return [
    `Prijavljujem se dobrovoljno za izvršenje zadatka „${p.nazivZadatka}".`,
    "",
    `Znam da predloženi POEN nije iznos koji ću dobiti. ${iznos} To je težinski ` +
      "koeficijent u raspodeli zajedničkog dnevnog limita, a stvarno evidentiran " +
      "broj zavisi od ukupne potražnje u obračunskom periodu i može biti manji.",
    "",
    "Znam da način izvršenja određujem sam i da mogu odustati u svakom trenutku, " +
      "bez obrazloženja i bez posledica osim izostanka evidencije za neizvršeni deo.",
    "",
    "Izjavu dajem u skladu sa članom 10 Pravilnika o operativnom doprinosu: upoznat " +
      "sam sa težinskom prirodom predloženog POEN-a (član 19) i sa pravom da odustanem " +
      "(član 24).",
  ].join("\n");
}
