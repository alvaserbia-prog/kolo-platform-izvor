import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { klaseKartice } from "@/components/ui/Kartica";
import { izracunaj, type Boja, type SirovoStanje } from "@/lib/pokazatelji-pravila";

/**
 * Pokazatelji sistema — jedna široka kartica sa četiri bara (odluka vlasnika
 * 15.11.2026); od 28.11.2026 na kartici su samo barovi sa padajućim objašnjenjem,
 * bez trake sa brojevima i bez napomene (napomena stoji na „Kretanje po danima”). Krupan broj i bar su OSTVARENOST CILJA (odluka vlasnika 16.11.2026):
 * pun bar = ispunjen cilj; boja po ostvarenosti (`boja()` u pravilima). Sirova vrednost
 * i cilj stoje u rečenici ispod, uz brojeve iz kojih su izračunati.
 * Stoji na vrhu `/sistem` i na `/sistem/zdravlje` (Kretanje pokazatelja).
 *
 * 🔴 Samo zbirni brojevi (`SirovoStanje`); pokazatelji se ne sabiraju u jedan broj;
 * boja nema dejstvo. Bez dinarskog iznosa (R-01).
 */
const BOJA_BARA: Record<Boja, string> = {
  ZELENO: "bg-kolo-green-500",
  ZUTO: "bg-kolo-gold-400",
  CRVENO: "bg-kolo-danger",
  SIVO: "bg-kolo-border-polje",
};

export default function PokazateljiSistemaKartica({
  dan,
  sirovo,
  vezaKretanje = false,
}: {
  /** Dan na koji se stanje odnosi, `GGGG-MM-DD`. */
  dan: string;
  sirovo: SirovoStanje;
  /** Veza ka stranici sa kretanjem po danima (na samoj toj stranici se ne crta). */
  vezaKretanje?: boolean;
}) {
  const t = useTranslations("pokazatelji_sistema");
  const tag = intlTag(useLocale());
  const broj = (n: number) => n.toLocaleString(tag);
  const procenat = (n: number | null) => (n === null ? "—" : `${Math.round(n).toLocaleString(tag)}%`);
  const [g, m, d] = dan.split("-");
  const stanje = izracunaj(sirovo);

  // Sirova vrednost i cilj stoje u rečenici, uz brojeve iz kojih su izračunati;
  // krupno je samo ostvarenost cilja (odluka vlasnika 16.11.2026), da se dva procenta ne pomešaju.
  const v = Object.fromEntries(stanje.map((p) => [p.sifra, { vrednost: procenat(p.vrednost), cilj: `${p.cilj}%` }]));
  const detalj: Record<string, string> = {
    PONUDA: t("detalj_PONUDA", { deo: broj(sirovo.korisniciSaPonudom), ukupno: broj(sirovo.korisnici), ...v.PONUDA }),
    RAZMENE: t("detalj_RAZMENE", { razmene: broj(sirovo.razmene), korisnici: broj(sirovo.korisnici), ...v.RAZMENE }),
    KRUZENJE: t("detalj_KRUZENJE", { razmenjeno: broj(sirovo.razmenjeniPoen), ukupno: broj(sirovo.opticaj), ...v.KRUZENJE }),
    GLASOVI: !sirovo.faza2
      ? t("detalj_GLASOVI_faza1", { cilj: v.GLASOVI.cilj })
      : sirovo.glasoviOstalih === null || sirovo.glasoviOsnivaca === null
        ? t("detalj_GLASOVI_nepoznato")
        : t("detalj_GLASOVI", { ostali: broj(sirovo.glasoviOstalih), osnivaci: broj(sirovo.glasoviOsnivaca), ...v.GLASOVI }),
  };

  return (
    <section className={`${klaseKartice({ padding: "nema" })} p-4 md:p-6`} aria-labelledby="pokazatelji-sistema-naslov">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="pokazatelji-sistema-naslov" className="text-lg font-semibold text-kolo-text">{t("naslov")}</h2>
        <p className="text-xs text-kolo-muted">{t("stanje_na_dan", { datum: `${d}.${m}.${g}.` })}</p>
      </div>

      {/* Ime bara i stanje su uvek vidljivi; objašnjenje sa brojevima otvara se klikom
          na red (odluka vlasnika 28.11.2026). `<details>` radi i bez JavaScript-a. */}
      <ul className="mt-4 space-y-4">
        {stanje.map((p) => (
          <li key={p.sifra}>
            <details className="group">
              <summary className="cursor-pointer list-none rounded-kontrola [&::-webkit-details-marker]:hidden">
                {/* Naziv levo, procenat uvek desno u istom redu — bez prelamanja koje je
                    na telefonu spuštalo broj ispod naziva samo kod nekih redova. */}
                <div className="flex items-baseline justify-between gap-x-4">
                  <h3 className="min-w-0 text-sm font-semibold text-kolo-text">
                    {t(`naziv_${p.sifra}`)}
                    <span aria-hidden className="ml-1.5 inline-block text-kolo-muted transition-transform group-open:rotate-180">▾</span>
                  </h3>
                  <p className="shrink-0 text-right text-sm text-kolo-text">
                    <span className="text-lg font-bold">{t("procenat_cilja", { procenat: procenat(p.ostvarenost) })}</span>
                    {p.ostvarenost !== null && p.ostvarenost >= 100 && (
                      <span className="text-kolo-green-700"> · {t("cilj_ispunjen")}</span>
                    )}
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(p.ostvarenost ?? 0))}
                  aria-label={t("procenat_cilja", { procenat: procenat(p.ostvarenost) })}
                  className="mt-1.5 h-3 overflow-hidden rounded-full bg-kolo-bg"
                >
                  <div
                    className={`h-full rounded-full ${BOJA_BARA[p.boja]}`}
                    style={{ width: `${Math.min(100, Math.max(0, p.ostvarenost ?? 0))}%` }}
                  />
                </div>
              </summary>
              <p className="mt-1.5 text-xs text-kolo-muted">{detalj[p.sifra]}</p>
            </details>
          </li>
        ))}
      </ul>

      {vezaKretanje && (
        <div className="mt-3 flex justify-end">
          <Link href="/sistem/zdravlje" className="inline-flex min-h-10 items-center text-sm font-medium text-kolo-green-700 hover:underline">
            {t("kretanje_link")} →
          </Link>
        </div>
      )}
    </section>
  );
}
