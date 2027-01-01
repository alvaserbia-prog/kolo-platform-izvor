import { getLocale, getTranslations } from "next-intl/server";
import { NAZIV_DRZAVE } from "@/lib/drzava-pravila";
import { oznakaBrojaFirme, type DrzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { intlTag } from "@/lib/format";
import { zbirPotvrde } from "@/lib/pokroviteljstvo-dobrima-pravila";

export type PodaciPotvrde = {
  vrstaDavaoca: "FIRMA" | "GAZDINSTVO";
  drzava: DrzavaDavaoca;
  naziv: string;
  adresaSedista?: string | null;
  maticniBroj: string | null;
  pib: string | null;
  bpg?: string | null;
  opis: string;
  cena: number;
  zakljucenoAt: Date;
  kontrolniBroj: string;
  /** `YYYY-MM` za zbirnu potvrdu, `null` za jedan vaučer. */
  mesec: string | null;
  stavke: { oznaka: string; vreme: Date; imalac: string | null; potvrdio: string | null }[];
  izdatoAt: Date;
};

/**
 * Sadržaj potvrde o predaji bez naknade — isti za pravu potvrdu (`/vauceri/davalac/potvrda/[ugovorId]`)
 * i za primer na strani „Vaučeri za firme“, da se primer ne raziđe sa dokumentom.
 * 🔴 Bez POEN-a i bez reči o kasi i plaćanju (brana `potvrda-predaje-izvor.test.ts`).
 */
export default async function PotvrdaPredaje({ p }: { p: PodaciPotvrde }) {
  const [t, locale] = await Promise.all([getTranslations("vauceri"), getLocale()]);
  const tag = intlTag(locale);
  const dinari = (x: number) => x.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const vreme = (d: Date) =>
    d.toLocaleString(tag, { timeZone: "Europe/Belgrade", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const datum = (d: Date) => d.toLocaleDateString(tag, { timeZone: "Europe/Belgrade", day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <div className="space-y-4 text-sm text-kolo-text">
      <div className="space-y-0.5">
        <p><span className="font-semibold">{t("potvrda_davalac")}:</span> {p.naziv}</p>
        {p.vrstaDavaoca === "GAZDINSTVO" ? (
          <p>{t("potvrda_bpg")}: {p.bpg ?? "—"}</p>
        ) : (
          <>
            {p.adresaSedista && <p>{t("potvrda_sediste")}: {p.adresaSedista}</p>}
            {p.drzava === "RS" ? (
              <p>{t("potvrda_mb")}: {p.maticniBroj ?? "—"} · {t("potvrda_pib")}: {p.pib ?? "—"}</p>
            ) : (
              <p>{NAZIV_DRZAVE[p.drzava]} · {oznakaBrojaFirme(p.drzava, p.maticniBroj)}: {p.maticniBroj ?? "—"}</p>
            )}
          </>
        )}
        <p className="break-words">{t("potvrda_ugovor", { datum: datum(p.zakljucenoAt), broj: p.kontrolniBroj })}</p>
        <p>{p.mesec ? t("potvrda_period", { mesec: p.mesec }) : t("potvrda_pojedinacna")}</p>
      </div>

      {p.stavke.length === 0 ? (
        <p className="text-kolo-muted">{t("potvrda_nema")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-kolo-border text-left">
                <th className="py-1.5 pr-2">{t("potvrda_kol_oznaka")}</th>
                <th className="py-1.5 pr-2">{t("potvrda_kol_opis")}</th>
                <th className="py-1.5 pr-2 text-right">{t("potvrda_kol_kolicina")}</th>
                <th className="py-1.5 pr-2">{t("potvrda_kol_vreme")}</th>
                <th className="py-1.5 pr-2">{t("potvrda_kol_imalac")}</th>
                <th className="py-1.5 pr-2">{t("potvrda_kol_potvrdio")}</th>
                <th className="py-1.5 text-right">{t("potvrda_kol_vrednost")}</th>
              </tr>
            </thead>
            <tbody>
              {p.stavke.map((v) => (
                <tr key={v.oznaka} className="border-b border-kolo-border/60 align-top">
                  <td className="py-1.5 pr-2 font-mono">{v.oznaka}</td>
                  <td className="py-1.5 pr-2">{p.opis}</td>
                  <td className="py-1.5 pr-2 text-right">1</td>
                  <td className="py-1.5 pr-2 whitespace-nowrap">{vreme(v.vreme)}</td>
                  <td className="py-1.5 pr-2">{v.imalac ?? "—"}</td>
                  <td className="py-1.5 pr-2">{v.potvrdio ?? "—"}</td>
                  <td className="py-1.5 text-right whitespace-nowrap">{dinari(p.cena)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="py-2 pr-2" colSpan={6}>{t("potvrda_zbir", { n: p.stavke.length })}</td>
                <td className="py-2 text-right whitespace-nowrap">{dinari(zbirPotvrde(p.stavke.length, p.cena))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <p>{t("potvrda_tekst")}</p>
      <p className="text-xs text-kolo-muted">{t("potvrda_izdato", { datum: datum(p.izdatoAt) })}</p>
    </div>
  );
}
