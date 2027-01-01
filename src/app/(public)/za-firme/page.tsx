import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import PotvrdaPredaje, { type PodaciPotvrde } from "@/components/pokroviteljstvo/PotvrdaPredaje";
import { generisiUgovorDobraTekst, kontrolniBrojTeksta, zaglavljePrimerka } from "@/lib/protokol/pokroviteljstvo-dobrima";
import { KARTICA, NaslovKartice, TekstKartice, ZaglavljeStrane } from "@/components/strana/Blok";

/**
 * Primeri dokumenata, sa brojkama iz dela „Primer: restoran“ i izmišljenim podacima. 🔴 Ugovor ide
 * kroz isti `generisiUgovorDobraTekst`, a potvrda kroz istu komponentu kao prava, pa se primer menja
 * zajedno sa dokumentom (zahtev vlasnika 01.01.2027).
 */
const ZAKLJUCENO = new Date("2027-01-15T11:30:00Z");
const FIRMA = { naziv: "Restoran „Kod Marka“", maticniBroj: "00000000", pib: "000000000", opis: "mešano meso, jedna porcija" };
const UGOVOR = generisiUgovorDobraTekst({
  ...FIRMA,
  zastupnikImePrezime: "Marko Marković",
  kontaktEmail: "marko@primer.rs",
  kontaktTelefon: "060 000 0000",
  brojVaucera: 10,
  cenaPoJedinici: 3_000,
  vrednostRsd: 30_000,
  mesto: "Sombor",
  adresaPredaje: "Glavna 1",
  datum: ZAKLJUCENO,
});
const KONTROLNI_BROJ = kontrolniBrojTeksta(UGOVOR);
const POTVRDA: PodaciPotvrde = {
  ...FIRMA,
  vrstaDavaoca: "FIRMA",
  drzava: "RS",
  cena: 3_000,
  zakljucenoAt: ZAKLJUCENO,
  kontrolniBroj: KONTROLNI_BROJ,
  mesec: "2027-01",
  stavke: [
    { oznaka: "PRIMER0001", vreme: new Date("2027-01-18T12:10:00Z"), imalac: "gost1", potvrdio: "marko" },
    { oznaka: "PRIMER0002", vreme: new Date("2027-01-22T18:45:00Z"), imalac: "gost2", potvrdio: "radnik" },
  ],
  izdatoAt: new Date("2027-02-01T09:00:00Z"),
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("zaFirme");
  return pageMetadata({ title: t("meta_title"), description: t("meta_desc"), path: "/za-firme" });
}

/**
 * „Vaučeri za firme“ (odluke vlasnika 31.12.2026): kako firma daje robu preko vaučera, sa
 * primerom iz videa i delom o porezu. Tekst i njegove provere: `docs/vauceri-za-firme-2026-12-31.md`,
 * odeljci A i F. 🔴 Deo o porezu važi dok ne stigne mišljenje Ministarstva finansija i ne menja
 * se bez vlasnika.
 */
export default async function ZaFirmePage() {
  const [t, locale] = await Promise.all([getTranslations("zaFirme"), getLocale()]);
  const porez = ["pausalac", "knjigas", "pdv"] as const;

  return (
    <div className="flex flex-col gap-10 pb-12 md:gap-12">
      <ZaglavljeStrane naslov={t("naslov")} />
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-10 md:gap-12">
        <Deo naslov={t("ukratko_naslov")}>
          <TekstKartice>{t("ukratko")}</TekstKartice>
        </Deo>

        <Deo naslov={t("ko_naslov")}>
          <TekstKartice>{t("ko")}</TekstKartice>
        </Deo>

        <Deo naslov={t("koraci_naslov")}>
          <ol className="flex flex-col gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <li key={n} className={`${KARTICA} flex items-start gap-4 p-5`}>
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-kolo-green-900 text-base font-bold text-white">{n}</span>
                <TekstKartice>{t(`korak_${n}`)}</TekstKartice>
              </li>
            ))}
          </ol>
        </Deo>

        <Deo naslov={t("primer_naslov")}>
          <TekstKartice>{t("primer")}</TekstKartice>
          <Tacke stavke={[1, 2, 3, 4, 5].map((n) => t(`primer_${n}`))} />
        </Deo>

        <Deo naslov={t("poeni_naslov")}>
          <TekstKartice>{t("poeni")}</TekstKartice>
        </Deo>

        <Deo naslov={t("pravila_naslov")}>
          <Tacke stavke={[1, 2, 3, 4, 5].map((n) => t(`pravilo_${n}`))} />
        </Deo>

        <Deo naslov={t("vidi_naslov")}>
          <TekstKartice>{t("vidi")}</TekstKartice>
        </Deo>

        <Deo naslov={t("porez_naslov")}>
          <TekstKartice>{t("porez_1")}</TekstKartice>
          <TekstKartice>{t("porez_2")}</TekstKartice>
          <div className="flex flex-col gap-4">
            {porez.map((k) => (
              <div key={k} className={`${KARTICA} flex flex-col gap-1.5 p-5`}>
                <NaslovKartice>{t(`${k}_naslov`)}</NaslovKartice>
                <TekstKartice>{t(k)}</TekstKartice>
              </div>
            ))}
          </div>
        </Deo>

        <Deo naslov={t("knjigovodja_naslov")}>
          <TekstKartice>{t("knjigovodja")}</TekstKartice>
          <PrimerDokumenta naslov={t("primer_ugovora")}>
            <p className="mb-4 break-words text-xs text-kolo-muted">{zaglavljePrimerka(locale, ZAKLJUCENO, KONTROLNI_BROJ)}</p>
            <div lang="sr-Latn" className="whitespace-pre-wrap text-sm leading-relaxed text-kolo-text">{UGOVOR}</div>
          </PrimerDokumenta>
          <PrimerDokumenta naslov={t("primer_potvrde")}>
            <PotvrdaPredaje p={POTVRDA} />
          </PrimerDokumenta>
          <TekstKartice>
            {t("knjigovodja_pitanja")}{" "}
            <a href="mailto:kontakt@ekolo.rs" className="font-semibold text-kolo-green-700 hover:text-kolo-green-900">kontakt@ekolo.rs</a>.
          </TekstKartice>
        </Deo>
      </div>
    </div>
  );
}

/** Deo strane: naslov levo, tekst ispod. */
function Deo({ naslov, children }: { naslov: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-[22px] font-bold leading-tight tracking-tight text-kolo-green-900 md:text-[26px]">{naslov}</h2>
      {children}
    </section>
  );
}

/** Primer dokumenta: naslov uvek stoji, a dokument se otvara na dodir. */
function PrimerDokumenta({ naslov, children }: { naslov: string; children: ReactNode }) {
  return (
    <details className={`${KARTICA} group`}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-semibold text-kolo-green-700 [&::-webkit-details-marker]:hidden">
        {naslov}
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="border-t border-kolo-border p-5">{children}</div>
    </details>
  );
}

function Tacke({ stavke }: { stavke: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-base leading-normal text-kolo-text">
      {stavke.map((s) => <li key={s}>{s}</li>)}
    </ul>
  );
}
