"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import { profilHref } from "@/lib/profil-link";
import { normalizujLokaciju } from "@/lib/lokacija-kljuc";
import {
  REDOSLEDI,
  PODRAZUMEVAN_REDOSLED,
  filtriraj,
  mestaUSpisku,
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
  // Izbor živi u adresi, da povratak sa profila vrati isti spisak.
  const [red, setRed] = useStanjeUAdresi("red", PODRAZUMEVAN_REDOSLED);
  const [mesto, setMesto] = useStanjeUAdresi("mesto");
  const [oglas, setOglas] = useStanjeUAdresi("oglas");
  const [trazi, setTrazi] = useStanjeUAdresi("q");
  const [koliko, setKoliko] = useState(PO_STRANI);
  const redosled = redosledIz(red);

  const mesta = useMemo(() => mestaUSpisku(spisak), [spisak]);
  const prikazani = useMemo(
    () => poredjaj(filtriraj(spisak, { trazi, mesto, saOglasom: oglas === "1" }), redosled),
    [spisak, trazi, mesto, oglas, redosled],
  );
  const grupe = useMemo(
    () => new Map(redosled === "mesto" ? mestaUSpisku(prikazani).map((m) => [m.kljuc, m]) : []),
    [prikazani, redosled],
  );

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
            {prikazani.slice(0, koliko).map((k, i) => {
              const kljuc = normalizujLokaciju(k.mesto);
              const novaGrupa =
                redosled === "mesto" && (i === 0 || normalizujLokaciju(prikazani[i - 1].mesto) !== kljuc);
              const grupa = grupe.get(kljuc);
              const opis = [redosled === "mesto" ? null : k.mesto, detalj(k)].filter(Boolean).join(" · ");
              return (
                <Fragment key={k.id}>
                  {novaGrupa && (
                    <li className="border-b border-kolo-border bg-kolo-bg px-4 py-2 text-sm font-semibold text-kolo-text">
                      {grupa ? `${grupa.naziv} (${grupa.broj})` : t("bez_mesta")}
                    </li>
                  )}
                  <li className="flex items-center gap-3 border-b border-kolo-border/40 px-4 py-3 last:border-b-0">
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
                      {tc("poen_n", { n: k.poen })}
                    </span>
                  </li>
                </Fragment>
              );
            })}
          </ul>
        )}
      </div>

      {prikazani.length > koliko && (
        <div className="text-center">
          <button type="button" onClick={() => setKoliko((n) => n + PO_STRANI)} className={klaseDugmeta({ varijanta: "sekundarno" })}>
            {t("jos")}
          </button>
        </div>
      )}
    </div>
  );
}
