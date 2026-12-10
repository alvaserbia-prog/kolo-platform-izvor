/**
 * Aktivnost na tuđem profilu — čista pravila, bez Prisme (redizajn profila, odluke vlasnika
 * 10.12.2026; Politika čl. 9 st. 2, Registar radnja br. 7, DPIA R32 i tačka 5.26).
 *
 * „N razmena · poslednja pre …" i „viđen pre …" prikazuju se samo kao GRUBO vreme: tačan
 * trenutak ne izlazi sa servera. Stepenice: danas, juče, pre N dana (do 6), pre N nedelja
 * (1–4), pre N meseci (1–12), više od godinu dana.
 */

export type GrubaStarost =
  | { jedinica: "danas" | "juce" | "godina"; n: 0 }
  | { jedinica: "dana" | "nedelja" | "meseci"; n: number };

const DAN_MS = 24 * 60 * 60 * 1000;

/** Koliko je prošlo od `trenutak` do `sada`, u grubim stepenicama. Budućnost se čita kao „danas". */
export function grubaStarost(trenutak: Date, sada: Date = new Date()): GrubaStarost {
  const dana = Math.max(0, Math.floor((sada.getTime() - trenutak.getTime()) / DAN_MS));
  if (dana === 0) return { jedinica: "danas", n: 0 };
  if (dana === 1) return { jedinica: "juce", n: 0 };
  if (dana < 7) return { jedinica: "dana", n: dana };
  if (dana < 30) return { jedinica: "nedelja", n: Math.min(4, Math.floor(dana / 7)) };
  if (dana < 365) return { jedinica: "meseci", n: Math.min(12, Math.floor(dana / 30)) };
  return { jedinica: "godina", n: 0 };
}
