"use client";

import { useZapamcenoStanje } from "@/hooks/useZapamcenoStanje";
import { useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { profilHref } from "@/lib/profil-link";
import {
  REDOSLEDI,
  PODRAZUMEVAN_REDOSLED,
  filtriraj,
  mestaUSpisku,
  grupisiPoMestu,
  poredjaj,
  redosledIz,
  type KorisnikUSpisku,
} from "@/lib/korisnici-spisak-pravila";
import { useStanjeUAdresi } from "@/hooks/useStanjeUAdresi";
import KorisnikAvatar from "@/components/KorisnikAvatar";
import OznakaStatusa from "@/components/OznakaStatusa";
import Pseudonim from "@/components/Pseudonim";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { klaseKartice } from "@/components/ui/Kartica";
import Obavestenje from "@/components/ui/Obavestenje";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { SaZnakom, usePoen } from "@/components/Mera";

const PO_STRANI = 100;

export default function KorisniciKlijent({
  spisak,
  znaSeMojeMesto,
}: {
  spisak: KorisnikUSpisku[];
  znaSeMojeMesto: boolean;
}) {
  const t = useTranslations("korisnici");
  const tp = useTranslations("profil");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { poenN } = usePoen();
  // Izbor živi u adresi, da povratak sa profila vrati isti spisak.
  const [red, setRed] = useStanjeUAdresi("red", PODRAZUMEVAN_REDOSLED);
  const [mesto, setMesto] = useStanjeUAdresi("mesto");
  const [oglas, setOglas] = useStanjeUAdresi("oglas");
  const [trazi, setTrazi] = useStanjeUAdresi("q");
  const [koliko, setKoliko] = useZapamcenoStanje("korisnici", PO_STRANI);
  const redosled = redosledIz(red);

  const mesta = useMemo(() => mestaUSpisku(spisak), [spisak]);
  const prikazani = useMemo(
    () => poredjaj(filtriraj(spisak, { trazi, mesto, saOglasom: oglas === "1" }), redosled),
    [spisak, trazi, mesto, oglas, redosled],
  );
  // Prikaz „Po mestu”: sva mesta su zatvorena i otvaraju se klikom (odluka vlasnika
  // 22.12.2026). Otvorena žive u adresi, kao i ostali izbor na ovom ekranu.
  const grupe = useMemo(() => (redosled === "mesto" ? grupisiPoMestu(prikazani) : null), [prikazani, redosled]);
  const [otvorenaMesta, setOtvorenaMesta] = useStanjeUAdresi("otvorena");
  const otvorena = new Set(otvorenaMesta.split("|").filter(Boolean));
  // Ko traži nadimak ili bira jedno mesto, rezultat vidi odmah, bez klika.
  const svaOtvorena = trazi.trim() !== "" || mesto !== "";
  const otvoriZatvori = (kljuc: string) => {
    const nova = new Set(otvorena);
    if (!nova.delete(kljuc)) nova.add(kljuc);
    setOtvorenaMesta([...nova].join("|"));
  };

  const menja = (postavi: (v: string) => void) => (v: string) => {
    postavi(v);
    setKoliko(PO_STRANI);
  };

  const detalj = (k: KorisnikUSpisku): string | null => {
    if (redosled === "razmene") return t("razmena_n", { n: k.razmena });
    if (redosled === "novi") {
      return t("od_datuma", { datum: new Date(k.createdAt).toLocaleDateString(intlTag(locale), { day: "numeric", month: "numeric", year: "numeric" }) });
    }
    if (redosled === "blizu" && k.km !== null) return k.km === 0 ? t("tvoje_mesto") : `~${k.km} km`;
    if (redosled === "aktivni" && k.vidjen) {
      const { jedinica, n } = k.vidjen;
      if (jedinica === "danas" || jedinica === "juce" || jedinica === "godina") return tp(`vreme_${jedinica}`);
      return tp(`vreme_${jedinica}`, { n });
    }
    return null;
  };

  const cip = (ukljucen: boolean) =>
    `inline-flex min-h-10 items-center rounded-full border px-3.5 text-sm font-medium transition-colors ${
      ukljucen
        ? "border-kolo-green-700 bg-kolo-green-700 text-white"
        : "border-kolo-border bg-kolo-surface text-kolo-text hover:border-kolo-green-700"
    }`;

  const redKorisnika = (k: KorisnikUSpisku, rang?: number) => {
    const opis = [redosled === "mesto" ? null : k.mesto, detalj(k)].filter(Boolean).join(" · ");
    return (
      <li key={k.id} className="flex items-center gap-3 border-b border-kolo-border/40 px-4 py-3 last:border-b-0">
        {rang !== undefined && (
          <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums text-kolo-muted">{rang}.</span>
        )}
        <KorisnikAvatar avatar={k.avatar} pseudonim={k.pseudonim} userId={k.id} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={profilHref(k)} className="min-w-0 truncate font-semibold text-kolo-green-700 hover:underline">
              <Pseudonim>{k.pseudonim}</Pseudonim>
            </Link>
            <OznakaStatusa status={k.status} />
          </div>
          {opis && <p className="mt-0.5 text-sm text-kolo-muted">{opis}</p>}
        </div>
        <span className="shrink-0 text-right text-sm font-bold tabular-nums text-kolo-text">
          <SaZnakom>{tc("poen_n", poenN(k.poen))}</SaZnakom>
        </span>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="search"
          value={trazi}
          onChange={(e) => menja(setTrazi)(e.target.value)}
          placeholder={t("trazi")}
          aria-label={t("trazi")}
          className={KLASE_UNOSA}
        />
        <select
          value={mesto}
          onChange={(e) => menja(setMesto)(e.target.value)}
          aria-label={t("mesto_filter")}
          className={KLASE_UNOSA}
        >
          <option value="">{t("sva_mesta")}</option>
          {mesta.map((m) => (
            <option key={m.kljuc} value={m.kljuc}>
              {m.naziv} ({m.broj})
            </option>
          ))}
        </select>
      </div>

      <div role="group" aria-label={t("redosled")} className="flex flex-wrap gap-2">
        {REDOSLEDI.map((r) => (
          <button key={r} type="button" aria-pressed={r === redosled} onClick={() => menja(setRed)(r)} className={cip(r === redosled)}>
            {t(`red_${r}`)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-kolo-muted" aria-live="polite">{t("broj", { n: prikazani.length })}</p>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-kolo-text">
          <input
            type="checkbox"
            checked={oglas === "1"}
            onChange={(e) => menja(setOglas)(e.target.checked ? "1" : "")}
            className="h-4 w-4 accent-kolo-green-700"
          />
          {t("ima_oglas")}
        </label>
      </div>

      {redosled === "blizu" && !znaSeMojeMesto && (
        <Obavestenje vrsta="info">
          {t("upisi_mesto")}{" "}
          <Link href="/profil" className="font-semibold underline">{t("upisi_mesto_veza")}</Link>
        </Obavestenje>
      )}

      <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
        {prikazani.length === 0 ? (
          <PraznoStanje naslov={t("nema")} />
        ) : (
          <ul>
            {grupe
              ? grupe.map((g) => {
                  const otvoreno = svaOtvorena || otvorena.has(g.kljuc);
                  const naslov = `${g.naziv ?? t("bez_mesta")} (${g.korisnici.length})`;
                  return (
                    <li key={g.kljuc} className="border-b border-kolo-border last:border-b-0">
                      {svaOtvorena ? (
                        <p className="bg-kolo-bg px-4 py-2 text-sm font-semibold text-kolo-text">{naslov}</p>
                      ) : (
                        <button
                          type="button"
                          aria-expanded={otvoreno}
                          onClick={() => otvoriZatvori(g.kljuc)}
                          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-kolo-text transition-colors hover:bg-kolo-bg aria-expanded:bg-kolo-bg"
                        >
                          <span className="min-w-0 truncate">{naslov}</span>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 text-kolo-green-700 transition-transform ${otvoreno ? "rotate-180" : ""}`}>
                            <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      )}
                      {otvoreno && <ul>{g.korisnici.map((k, i) => redKorisnika(k, i + 1))}</ul>}
                    </li>
                  );
                })
              : prikazani.slice(0, koliko).map((k) => redKorisnika(k))}
          </ul>
        )}
      </div>

      {!grupe && prikazani.length > koliko && (
        <div className="text-center">
          <button type="button" onClick={() => setKoliko((n) => n + PO_STRANI)} className={klaseDugmeta({ varijanta: "sekundarno" })}>
            {t("jos")}
          </button>
        </div>
      )}
    </div>
  );
}
