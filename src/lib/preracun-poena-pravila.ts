/**
 * Jednokratan preračun starih zapisa na iznose koji važe od 1.1.2027 — čista pravila, bez baze
 * (odluka vlasnika 31.12.2026; Pravilnik čl. 55 st. 4; `docs/mere-poena-2026-12-31.md`).
 *
 * Zapisi po potvrdi i uvođenju u Kolo, prvom oglasu i domaćoj hrani dobijaju novi iznos bez novih
 * zapisa. Uz zapis koji je kasnije poništen za istu razliku raste i njegovo poništenje, pa par i
 * dalje daje nulu, a ugašen nalog ostaje na nuli.
 *
 * Sprovedeno na produkciji 01.01.2027 (208 zapisa, +42.800), a istog dana i pet početnih zapisa osnivača
 * („Osnivanje“, 1.000 → 1.200). Servis i ekran su uklonjeni; ovo pravilo ostaje kao zapis kako je računato.
 *
 * 🔴 Izuzetak od pravila „istorija se ne prepravlja“ je jednokratan i ne širi se na druge zapise.
 */
import { IZNOS } from "@/lib/doprinos-pravila";
import { IZNOS_DOMACA_HRANA } from "@/lib/domaca-hrana-pravila";
import { POEN_VERIFIKOVANI } from "@/lib/protokol/dokaz-stvarnosti";

/** Emisije koje se preračunavaju: iznos koji se traži i iznos koji se upisuje. */
export const PRERACUN = {
  EMISIJA_VERIFIKACIJA: { stari: 1000, novi: POEN_VERIFIKOVANI },
  EMISIJA_SADRZAJ: { stari: 1000, novi: IZNOS },
  EMISIJA_GAZDINSTVO: { stari: 5000, novi: IZNOS_DOMACA_HRANA },
} as const;
type Kanal = keyof typeof PRERACUN;

/** Vrste zapisa ka Protokolu kojima se doprinos po ovim kanalima poništava. */
export const TIPOVI_PONISTENJA = [
  "PONISTENJE_ZAPISA",
  "OTPIS_PREVOD_U_MALOLETNI",
  "OTPIS_GAZDINSTVO",
  "USKLADJIVANJE_POTVRDE",
  "TRANSFER",
] as const;

export type ZapisZaPreracun = { id: string; tip: string; iznos: number; opis: string | null; ulaz: boolean };
export type Promena = { id: string; razlika: number };

/** Šta poništenje poništava: sve po ovim kanalima, jednu potvrdu, domaću hranu ili ništa od toga. */
export type VrstaPonistenja = "SVE" | "POTVRDA" | "HRANA" | "NIJE" | "NEPOZNATO";

export function vrstaPonistenja(z: Pick<ZapisZaPreracun, "tip" | "iznos" | "opis">): VrstaPonistenja {
  const opis = z.opis ?? "";
  if (z.tip === "OTPIS_GAZDINSTVO") return z.iznos >= PRERACUN.EMISIJA_GAZDINSTVO.stari ? "HRANA" : "NIJE";
  // Iznos od 500 u ovoj vrsti je nadzornikov, a on se ne menja.
  if (z.tip === "USKLADJIVANJE_POTVRDE") return z.iznos >= PRERACUN.EMISIJA_VERIFIKACIJA.stari ? "POTVRDA" : "NIJE";
  if (/pri prestanku statusa|upisanih kroz kanale/i.test(opis)) return "SVE";
  // Nadoknada pokriva deo koji je drugi potrošio: poništenje te potvrde raste kod onoga ko ju je imao.
  if (/^Nadoknada|nadzor/i.test(opis)) return "NIJE";
  if (/verifikacije|pale potvrde/i.test(opis)) return "POTVRDA";
  return "NEPOZNATO";
}

export type IshodNovcanika = {
  promene: Promena[];
  /** Za koliko raste stanje novčanika; za isto toliko pada Protokol. */
  razlika: number;
  /** Prepreka zbog koje se ceo preračun ne sprovodi. */
  prepreka?: "NEPOZNATO_PONISTENJE" | "PONISTENJE_BEZ_ZAPISA";
};

/**
 * Preračun jednog novčanika. `zapisi` su poređani po vremenu; prosleđuju se emisije tri kanala i
 * poništenja ka Protokolu. Drugo pokretanje ne menja ništa: poništenje raste samo uz emisiju koja
 * još nosi stari iznos.
 *
 * Ugašen nalog čije poništenje ne pokriva razliku (POEN je potrošen pre gašenja) ostaje kakav jeste:
 * inače bi na ugašenom nalogu ostao POEN koji niko ne može da koristi.
 */
export function preracunajNovcanik(zapisi: ZapisZaPreracun[], ugasen: boolean): IshodNovcanika {
  const promene: Promena[] = [];
  const otvoreno: Record<Kanal, number> = { EMISIJA_VERIFIKACIJA: 0, EMISIJA_SADRZAJ: 0, EMISIJA_GAZDINSTVO: 0 };
  let potvrdaSaNovimIznosom = 0;
  let razlika = 0;

  const povecaj = (id: string, za: number, znak: 1 | -1) => {
    if (za === 0) return;
    promene.push({ id, razlika: za });
    razlika += znak * za;
  };
  const korak = (k: Kanal) => PRERACUN[k].novi - PRERACUN[k].stari;

  for (const z of zapisi) {
    if (z.ulaz) {
      const kanal = z.tip as Kanal;
      const p = PRERACUN[kanal];
      if (!p) continue;
      if (z.iznos === p.stari) {
        otvoreno[kanal] += 1;
        povecaj(z.id, korak(kanal), 1);
      } else if (kanal === "EMISIJA_VERIFIKACIJA") {
        potvrdaSaNovimIznosom += 1;
      }
      continue;
    }

    switch (vrstaPonistenja(z)) {
      case "SVE": {
        const za = (Object.keys(otvoreno) as Kanal[]).reduce((s, k) => s + otvoreno[k] * korak(k), 0);
        povecaj(z.id, za, -1);
        for (const k of Object.keys(otvoreno) as Kanal[]) otvoreno[k] = 0;
        break;
      }
      case "HRANA":
        if (otvoreno.EMISIJA_GAZDINSTVO > 0) {
          otvoreno.EMISIJA_GAZDINSTVO -= 1;
          povecaj(z.id, korak("EMISIJA_GAZDINSTVO"), -1);
        }
        break;
      case "POTVRDA":
        if (otvoreno.EMISIJA_VERIFIKACIJA > 0) {
          otvoreno.EMISIJA_VERIFIKACIJA -= 1;
          // Poništenje između objave i preračuna već je skinulo novi iznos sa starog zapisa.
          const vecNovi = z.iznos > PRERACUN.EMISIJA_VERIFIKACIJA.stari;
          povecaj(z.id, vecNovi ? 0 : korak("EMISIJA_VERIFIKACIJA"), -1);
        } else if (potvrdaSaNovimIznosom > 0) {
          potvrdaSaNovimIznosom -= 1;
        } else {
          return { promene: [], razlika: 0, prepreka: "PONISTENJE_BEZ_ZAPISA" };
        }
        break;
      case "NEPOZNATO":
        return { promene: [], razlika: 0, prepreka: "NEPOZNATO_PONISTENJE" };
      case "NIJE":
        break;
    }
  }

  if (ugasen && razlika !== 0) return { promene: [], razlika: 0 };
  return { promene, razlika };
}
