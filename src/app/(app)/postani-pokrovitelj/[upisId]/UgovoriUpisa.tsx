"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { intlTag } from "@/lib/format";
import { VALUTA_DAVAOCA } from "@/lib/drzava-davaoca-pravila";
import { kljucMeseca } from "@/lib/pokroviteljstvo-dobrima-pravila";
import Pseudonim from "@/components/Pseudonim";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme, { klaseDugmeta } from "@/components/ui/Dugme";
import ProveraVaucera from "@/components/pokroviteljstvo/ProveraVaucera";
import PotpisUgovora from "../PotpisUgovora";
import PosaljiPotvrdu from "@/app/(app)/donacije/PosaljiPotvrdu";

/**
 * Spisak vaučera firme ili gazdinstva, sa potpisom nacrta, proverom vaučera i potvrdama o predaji
 * (donacije čl. 31–32). Novčane prijave se prikazuju samo kad postoje.
 *
 * Potpis je jedno dugme (`PotpisUgovora`); zatečen nacrt se potpisuje isto. Primerak za štampu je
 * na `/vauceri/davalac/ugovor/[id]`.
 * 🔴 Uz vrednost ugovora (dinari) se ne prikazuje broj POEN-a.
 */
type NovcanaPrijava = {
  id: string;
  vrednostRsd: number;
  ugovorTekst: string;
  status: "CEKA_POTPIS" | "POTPISANA" | "POTVRDJENA" | "ODBIJENA";
  odbijenoRazlog: string | null;
  createdAt: string;
  /** Set 5.0.9 (donacije čl. 20 st. 2): poseban poziv na broj prijave i da li je potvrda poslata. */
  pozivNaBroj: string | null;
  potvrdaPoslata: boolean;
};

type UgovorDobra = {
  id: string;
  opis: string;
  brojVaucera: number;
  /** Cena onako kako je upisana, u valuti davaoca. */
  cena: number;
  valuta: string | null;
  vrednostRsd: number;
  mesto: string;
  adresaPredaje: string | null;
  mestaPrikaz: string[];
  status: "NA_PREGLEDU" | "CEKA_POTPIS" | "POTPISAN" | "ODBIJEN" | "RASKINUT";
  odbijenoRazlog: string | null;
  ugovorTekst: string | null;
  vaziDo: string | null;
  kontrolniBroj: string | null;
  mojPotpis: boolean;
  vauceri: { slobodno: number; dodeljeno: number; iskorisceno: number; isteklo: number };
  /** Set 5.1.3 — cena iz STIPS biltena (donacije čl. 29 st. 1): bilten i cene pijaca za proveru. */
  stipsCena: number | null;
  stipsKategorija: string | null;
  stipsJedinica: string | null;
  stipsBiltenBroj: string | null;
  stipsBiltenUrl: string | null;
  stipsDatumObjave: string | null;
  stipsPijace: { pijaca: string; cena: number }[] | null;
};

/** Oznaka valute iz snimka ugovora (`UgovorDobra.valuta`). */
const VALUTE: Record<string, string> = Object.fromEntries(Object.values(VALUTA_DAVAOCA).map((v) => [v.kod, v.oznaka]));

type Iskoriscen = { id: string; ugovorId: string; opis: string; iskoriscenAt: string | null; pseudonim: string | null; potvrdio: string | null };

/** Ugovori pročitani uz stranu, u obliku ruta `prijava` i `dobra`. */
export type PocetniUgovori = {
  novac: { prijave: NovcanaPrijava[]; racun: string } | null;
  dobra: { ugovori: UgovorDobra[]; iskorisceni: Iskoriscen[] } | null;
};

export default function UgovoriUpisa({ upisId, naziv, onPotpisano, pocetni }: {
  /** `null` posle svake izmene na strani: tada važi samo ono što vrati ruta. */
  pocetni: PocetniUgovori | null;
  upisId: string;
  naziv: string;
  /** Poruka posle potpisa; strana se posle toga osvežava. */
  onPotpisano: (poruka: string) => void;
}) {
  const t = useTranslations("vauceri");
  const tp = useTranslations("postaniPokrovitelj");
  const locale = useLocale();
  const [novcane, setNovcane] = useState<NovcanaPrijava[]>(pocetni?.novac?.prijave ?? []);
  const [racun, setRacun] = useState<string>(pocetni?.novac?.racun ?? "");
  const [dobra, setDobra] = useState<UgovorDobra[]>(pocetni?.dobra?.ugovori ?? []);
  const [ucitava, setUcitava] = useState(!pocetni?.novac || !pocetni.dobra);
  const [otvoren, setOtvoren] = useState<string | null>(null);
  const [potvrdjeno, setPotvrdjeno] = useState(0);
  const [potpisOtvoren, setPotpisOtvoren] = useState<string | null>(null);

  const ucitaj = useCallback(async () => {
    try {
      const [rn, rd] = await Promise.all([
        fetch(`/api/pokroviteljstvo/prijava?upisId=${encodeURIComponent(upisId)}`, { cache: "no-store" }),
        fetch(`/api/pokroviteljstvo/dobra?upisId=${encodeURIComponent(upisId)}`, { cache: "no-store" }),
      ]);
      if (rn.ok) {
        const j = await rn.json();
        setNovcane(j.prijave ?? []);
        setRacun(j.racun ?? "");
      }
      if (rd.ok) setDobra((await rd.json()).ugovori ?? []);
    } finally {
      setUcitava(false);
    }
  }, [upisId]);
  useEffect(() => { void ucitaj(); }, [ucitaj]);

  const rsd = (n: number) => n.toLocaleString(intlTag(locale));
  const datum = (d: string | null) =>
    d ? new Date(d).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Belgrade" }) : "";
  const STATUS_NOVAC: Record<NovcanaPrijava["status"], string> = {
    CEKA_POTPIS: tp("status_ceka_potpis"),
    POTPISANA: tp("status_potpisana"),
    POTVRDJENA: tp("status_potvrdjena"),
    ODBIJENA: tp("status_odbijena"),
  };
  const STATUS_DOBRA: Record<UgovorDobra["status"], string> = {
    NA_PREGLEDU: t("ugovor_na_pregledu"),
    CEKA_POTPIS: t("ugovor_ceka_potpis"),
    POTPISAN: t("ugovor_potpisan"),
    ODBIJEN: t("ugovor_odbijen"),
    RASKINUT: t("ugovor_raskinut"),
  };

  if (ucitava) return <p className="text-sm text-kolo-muted">{t("ucitavanje")}</p>;

  return (
    <div className="space-y-5">
      {novcane.length > 0 && <section className="space-y-3">
        <NaslovSekcije>{tp("ugovori_novac_naslov")}</NaslovSekcije>
        {
          novcane.map((n) => (
            <Kartica key={n.id} padding="sm" className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-kolo-text">{rsd(n.vrednostRsd)} RSD</p>
                  <p className="text-xs text-kolo-muted">{datum(n.createdAt)}</p>
                  <p className="text-xs font-semibold text-kolo-gold-700 mt-1">{STATUS_NOVAC[n.status]}</p>
                  {n.status === "ODBIJENA" && n.odbijenoRazlog && (
                    <p className="text-xs text-kolo-danger">{tp("odbijena_razlog")} {n.odbijenoRazlog}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <Dugme varijanta="sekundarno" velicina="sm" onClick={() => setOtvoren(otvoren === n.id ? null : n.id)}>
                    {otvoren === n.id ? tp("sakrij_ugovor") : tp("prikazi_ugovor")}
                  </Dugme>
                  {n.status === "CEKA_POTPIS" && (
                    <Dugme velicina="sm" onClick={() => setPotpisOtvoren(potpisOtvoren === n.id ? null : n.id)}>
                      {tp("potpisi")}
                    </Dugme>
                  )}
                </div>
              </div>
              {otvoren === n.id && potpisOtvoren !== n.id && (
                <pre className="text-xs text-kolo-text whitespace-pre-wrap font-sans bg-kolo-bg rounded-kontrola p-4">{n.ugovorTekst}</pre>
              )}
              {n.status === "CEKA_POTPIS" && potpisOtvoren === n.id && (
                <PotpisUgovora vrsta="prijava" id={n.id} naziv={naziv} ugovorTekst={n.ugovorTekst}
                  sazetak={[`${rsd(n.vrednostRsd)} RSD`]} onPotpisano={() => onPotpisano(tp("novac_potpisano"))} />
              )}
              {/* Set 5.0.9 (donacije čl. 20 st. 2–3): uplata sa računa pokrovitelja uz poseban poziv
                  na broj, pa potvrda o uplati. Doprinos se evidentira u narednom obračunskom
                  periodu posle utvrđenja prijema — nikad unapred. */}
              {n.status === "POTPISANA" && n.pozivNaBroj && (
                <div className="space-y-2 border-t border-kolo-border pt-3 text-sm">
                  <p className="font-semibold text-kolo-text">{tp("uplata_naslov")}</p>
                  <p className="text-xs text-kolo-muted">{tp("uplata_opis")}</p>
                  <p className="font-mono text-xs text-kolo-text">
                    {tp("uplata_podaci", { racun, iznos: rsd(n.vrednostRsd), poziv: n.pozivNaBroj })}
                  </p>
                  {n.potvrdaPoslata ? (
                    <p className="text-xs font-semibold text-kolo-green-700">{tp("uplata_potvrda_poslata")}</p>
                  ) : (
                    <PosaljiPotvrdu donationId={n.id} url={`/api/pokroviteljstvo/prijava/${n.id}/potvrda`} onGotovo={ucitaj} />
                  )}
                </div>
              )}
            </Kartica>
          ))
        }
      </section>}

      {dobra.length > 0 && <section className="space-y-3">
        <NaslovSekcije>{t("naslov")}</NaslovSekcije>
        {
          dobra.map((u) => (
            <Kartica key={u.id} padding="sm" className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-kolo-text">{u.opis}</p>
                  <p className="text-sm text-kolo-muted">{u.mestaPrikaz.join("; ")}</p>
                  <p className="text-sm text-kolo-muted">{t("ugovor_vrednost", { broj: u.brojVaucera, vrednost: rsd(u.vrednostRsd) })}</p>
                  {u.stipsCena != null && u.stipsBiltenBroj && (
                    <p className="text-xs text-kolo-muted">
                      {tp("dobra_stips_izvor", {
                        cena: rsd(u.stipsCena), jedinica: u.stipsJedinica ?? "", kategorija: u.stipsKategorija ?? "",
                        bilten: u.stipsBiltenBroj, datum: datum(u.stipsDatumObjave),
                      })}{" "}
                      {(u.stipsPijace ?? []).map((p) => `${p.pijaca} ${rsd(p.cena)}`).join(", ")}
                      {u.stipsBiltenUrl && (
                        <> · <a href={u.stipsBiltenUrl} target="_blank" rel="noopener noreferrer" className="underline">{tp("dobra_stips_bilten_link")}</a></>
                      )}
                    </p>
                  )}
                  {u.status === "POTPISAN" && (
                    <p className="text-xs text-kolo-muted">
                      {t("ugovor_stanje_vaucera", u.vauceri)} · {t("vazi_do", { datum: datum(u.vaziDo) })}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-kolo-gold-700 mt-1">{STATUS_DOBRA[u.status]}</p>
                  {u.status === "ODBIJEN" && u.odbijenoRazlog && (
                    <p className="text-xs text-kolo-danger">{t("odbijeno_razlog", { razlog: u.odbijenoRazlog })}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  {u.ugovorTekst && (
                    <Dugme varijanta="sekundarno" velicina="sm" onClick={() => setOtvoren(otvoren === u.id ? null : u.id)}>
                      {otvoren === u.id ? t("sakrij_ugovor") : t("prikazi_ugovor")}
                    </Dugme>
                  )}
                  {u.status === "CEKA_POTPIS" && u.mojPotpis && (
                    <Dugme velicina="sm" onClick={() => setPotpisOtvoren(potpisOtvoren === u.id ? null : u.id)}>
                      {t("potpisi")}
                    </Dugme>
                  )}
                  {u.kontrolniBroj && (
                    <Link href={`/vauceri/davalac/ugovor/${u.id}`}
                      className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}>
                      {t("primerak_link")}
                    </Link>
                  )}
                </div>
              </div>
              {otvoren === u.id && u.ugovorTekst && potpisOtvoren !== u.id && (
                <pre className="text-xs text-kolo-text whitespace-pre-wrap font-sans bg-kolo-bg rounded-kontrola p-4">{u.ugovorTekst}</pre>
              )}
              {u.status === "CEKA_POTPIS" && potpisOtvoren === u.id && u.ugovorTekst && (
                <PotpisUgovora vrsta="dobra" id={u.id} naziv={naziv} ugovorTekst={u.ugovorTekst}
                  sazetak={[
                    tp("dobra_sazetak", { broj: u.brojVaucera, opis: u.opis, cena: `${rsd(u.cena)} ${u.valuta ? VALUTE[u.valuta] ?? u.valuta : "RSD"}`, vrednost: rsd(u.vrednostRsd) }),
                    ...u.mestaPrikaz,
                    tp("dobra_rok"),
                  ]}
                  onPotpisano={(ceka) => onPotpisano(ceka ? t("potpisano_ceka_fondaciju") : t("potpisano"))} />
              )}
            </Kartica>
          ))
        }
      </section>}
      {dobra.some((u) => u.status === "POTPISAN") && (
        <>
          <ProveraVaucera onRealizovano={() => { setPotvrdjeno((n) => n + 1); void ucitaj(); }} />
          <IskorisceniVauceri key={potvrdjeno} upisId={upisId} pocetni={potvrdjeno === 0 ? pocetni?.dobra?.iskorisceni ?? [] : []} />
        </>
      )}
    </div>
  );
}

/**
 * Iskorišćeni vaučeri pokrovitelja — beleže se kod davaoca uz PSEUDONIM imaoca i
 * pseudonim onoga ko je potvrdio (nabavke čl. 34 st. 2, Politika čl. 29). 🔴 Ništa
 * drugo o imaocu.
 */
function IskorisceniVauceri({ upisId, pocetni }: { upisId: string; pocetni: Iskoriscen[] }) {
  const t = useTranslations("vauceri");
  const locale = useLocale();
  const [redovi, setRedovi] = useState<Iskoriscen[]>(pocetni);

  useEffect(() => {
    let ziv = true;
    fetch(`/api/pokroviteljstvo/dobra?upisId=${encodeURIComponent(upisId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (ziv && d) setRedovi(d.iskorisceni ?? []); })
      .catch(() => {});
    return () => { ziv = false; };
  }, [upisId]);

  const datum = (d: string | null) =>
    d ? new Date(d).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Belgrade" }) : "";

  return (
    <Kartica as="section" className="space-y-2">
      <NaslovSekcije>{t("iskorisceni_naslov", { broj: redovi.length })}</NaslovSekcije>
      {redovi.length === 0 ? null : (
        <>
          {/* Potvrda o predaji bez naknade — zbirno po ugovoru za mesec ili po vaučeru
              (odluka vlasnika 20.10.2026). Mesec se računa po beogradskom vremenu. */}
          <p className="text-xs text-kolo-muted">{t("potvrda_objasnjenje")}</p>
          <div className="flex flex-wrap gap-2">
            {[...new Map(
              redovi
                .filter((i) => i.iskoriscenAt)
                .map((i) => {
                  const m = kljucMeseca(new Date(i.iskoriscenAt!));
                  return [`${i.ugovorId}|${m}`, { ugovorId: i.ugovorId, mesec: m, opis: i.opis }] as const;
                }),
            ).values()].map((g) => (
              <Link
                key={`${g.ugovorId}|${g.mesec}`}
                href={`/vauceri/davalac/potvrda/${g.ugovorId}?mesec=${g.mesec}`}
                className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
              >
                {t("potvrda_mesec", { mesec: g.mesec })} · {g.opis}
              </Link>
            ))}
          </div>
          <ul className="space-y-1 text-sm">
            {redovi.map((i) => (
              <li key={i.id} className="text-kolo-text">
                {datum(i.iskoriscenAt)} · {i.opis} · {i.pseudonim ? <Pseudonim>{i.pseudonim}</Pseudonim> : "—"}
                {i.potvrdio && <> · {t("potvrdio")} <Pseudonim>{i.potvrdio}</Pseudonim></>}
                {" · "}
                <Link href={`/vauceri/davalac/potvrda/${i.ugovorId}?vaucer=${i.id}`} className="text-xs text-kolo-green-700 underline">
                  {t("potvrda_jedan")}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Kartica>
  );
}
