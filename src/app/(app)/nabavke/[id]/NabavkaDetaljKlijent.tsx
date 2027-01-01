"use client";

import Dugme from "@/components/ui/Dugme";
import Filter from "@/components/ui/Filter";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Obavestenje from "@/components/ui/Obavestenje";
import Stranica from "@/components/ui/Stranica";
import Ucitavanje from "@/components/ui/Ucitavanje";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { daniPeriodaPreuzimanja } from "@/lib/nabavka-pravila";
import { rokPotvrde } from "@/lib/nabavka-pravila";
import { usePoen } from "@/components/Mera";

type Moja = {
  status: string;
  mesto: number | null;
  kod: string | null;
  danPreuzimanja: string | null;
  rezervisano: number;
  pozvanAt: string | null;
};
/** Dopunski rok (nabavke čl. 26, set 5.1.4) — računa ga server iz perioda preuzimanja. */
type Dopunski = {
  od: string;
  do: string;
  traje: boolean;
  slobodnih: number;
  otvorenZahtev: boolean;
  mozeZatraziti: boolean;
  delovi: { id: string; status: string; kod: string | null; rezervisano: number }[];
};
export type Detalj = {
  id: string;
  naziv: string;
  status: string;
  jedinicaMere: string | null;
  poenObrazlozenje: string | null;
  brojJedinica: number | null;
  brojDelova: number | null;
  velicinaDela: number | null;
  poenPoDelu: number | null;
  /** Izabrani dobavljač i ukupan dinarski trošak (čl. 37 st. 2) — `null` dok dobavljač nije izabran. */
  dobavljac: string | null;
  ukupanTrosakRSD: number | null;
  ukupnoPoena: number | null;
  mestoPreuzimanja: string | null;
  preuzimanjeOd: string | null;
  preuzimanjeDo: string | null;
  dopunski: Dopunski | null;
  prijaveDo: string | null;
  obustavaRazlog: string | null;
  brojPrijava: number;
  /** `null` kad posmatrač nije učesnik — spisak dobijaju samo učesnici (nabavke čl. 37 st. 3). */
  preuzeli: { pseudonim: string; mesto: number | null }[] | null;
  moja: Moja | null;
};

const rsd = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("sr-RS", { maximumFractionDigits: 2 })} RSD`);
// Datumi se ispisuju po srpskom vremenu — obračunski dan, isti kao na serveru.
const dan = (s: string | null) => (s ? new Date(s).toLocaleDateString("sr-RS", { timeZone: "Europe/Belgrade" }) : "—");

/** Dani objavljenog perioda preuzimanja, za birač dana (nabavke čl. 21 st. 2) — iz pravila, po obračunskom danu. */
function daniPerioda(od: string | null, doD: string | null): string[] {
  if (!od || !doD) return [];
  return daniPeriodaPreuzimanja(new Date(od), new Date(doD));
}

/**
 * Kartica jedne nabavke: cela kalkulacija (nabavke čl. 18) i sopstveno mesto u postupku.
 *
 * Izabrani dobavljač i ukupan dinarski trošak stoje na kartici čim je dobavljač izabran
 * (čl. 18 st. 2, čl. 37 st. 2; set 5.3.4). Sve ponude i nabavna cena po jedinici su u
 * izveštaju o raspolaganju sredstvima Fondacije (`/sistem?sekcija=fondacija`).
 */
export default function NabavkaDetaljKlijent({ id, pocetni }: { id: string; pocetni: Detalj | null }) {
  const t = useTranslations("nabavke");
  const { poen: ispis } = usePoen();
  const poen = (x: number | null) => (x === null ? "—" : ispis(x));
  const [n, setN] = useState<Detalj | null>(pocetni);
  const [ucitava, setUcitava] = useState(!pocetni);
  const [radi, setRadi] = useState(false);
  const [izabranDan, setIzabranDan] = useState("");
  const [greska, setGreska] = useState<string | null>(null);

  const ucitaj = useCallback(async () => {
    const res = await fetch(`/api/nabavke/${id}`, { cache: "no-store" });
    if (res.ok) setN(await res.json());
    setUcitava(false);
  }, [id]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  async function posalji(putanja: string, telo?: unknown) {
    setRadi(true);
    setGreska(null);
    try {
      const res = await fetch(`/api/nabavke/${id}/${putanja}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: telo ? JSON.stringify(telo) : undefined,
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGreska(d.greska ?? d.error ?? t("greska_opsta"));
        return;
      }
      await ucitaj();
    } finally {
      setRadi(false);
    }
  }

  if (ucitava) return <Stranica><Ucitavanje /></Stranica>;
  if (!n) return <Stranica><Obavestenje vrsta="greska">{t("nije_nadjena")}</Obavestenje></Stranica>;

  const dani = daniPerioda(n.preuzimanjeOd, n.preuzimanjeDo);
  const m = n.moja;
  const dop = n.dopunski;
  // Poslednji dan dopunskog roka: kraj roka je ponoć kojom počinje sledeći dan.
  const dopDo = dop ? new Date(new Date(dop.do).getTime() - 1).toISOString() : null;

  return (
    <Stranica>
      <NaslovStranice
        nazad={{ href: "/nabavke", oznaka: t("nazad") }}
        naslov={n.naziv}
        opis={t(`status_${n.status}` as never)}
      />

      {n.obustavaRazlog && (
        <Obavestenje vrsta="greska">{t("obustavljena", { razlog: n.obustavaRazlog })}</Obavestenje>
      )}

      {/* ── Moje mesto u postupku ─────────────────────────────────────────── */}
      <Kartica as="section" ton="zelena">
        {!m && n.status === "OBJAVLJENA" && (
          <>
            <p className="text-sm">{t("prijava_opis", { rok: dan(n.prijaveDo) })}</p>
            <Dugme punaSirina className="mt-3" onClick={() => posalji("prijavi")} disabled={radi}>
              {t("prijavi_se")}
            </Dugme>
          </>
        )}

        {!m && n.status !== "OBJAVLJENA" && <p className="text-sm">{t("prijave_zatvorene")}</p>}

        {m?.status === "PRIJAVLJEN" && (
          <>
            <p className="text-sm font-medium">
              {m.mesto ? t("cekas_mesto", { mesto: m.mesto }) : t("cekas_red")}
            </p>
            <Dugme varijanta="sekundarno" velicina="sm" className="mt-3" onClick={() => posalji("odustani")} disabled={radi}>
              {t("odustani")}
            </Dugme>
          </>
        )}

        {m?.status === "POZVAN" && (
          <>
            <p className="text-sm font-medium">
              {t("pozvan", { mesto: m.mesto ?? 0, poen: poen(n.poenPoDelu) })}
            </p>
            <p className="mt-1 text-sm text-kolo-muted">{t("pozvan_uputstvo")}</p>
            {/* Rok za odgovor (331): čovek ga ranije video tek kad istekne. Čita se iz pravila. */}
            {m.pozvanAt && (
              <p className="mt-1 text-sm font-medium text-kolo-text">
                {t("pozvan_odgovori_do", { datum: dan(rokPotvrde(new Date(m.pozvanAt)).toISOString()) })}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("pozvan_uputstvo")}>
              {dani.map((d) => (
                <Filter key={d} ukljucen={izabranDan === d} onClick={() => setIzabranDan(d)}>
                  {new Date(d).toLocaleDateString("sr-RS", { timeZone: "UTC" })}
                </Filter>
              ))}
            </div>
            {/* Dugme se ne gasi dok dan nije izabran: klik kaže šta fali. */}
            <Dugme
              punaSirina
              className="mt-3"
              onClick={() => (izabranDan ? posalji("potvrdi", { dan: izabranDan }) : setGreska(t("izaberi_dan")))}
              disabled={radi}
            >
              {t("potvrdi")}
            </Dugme>
            <Dugme varijanta="sekundarno" velicina="sm" className="mt-2" onClick={() => posalji("odustani")} disabled={radi}>
              {t("odustani")}
            </Dugme>
          </>
        )}

        {m?.status === "POTVRDIO" && (
          <>
            <p className="text-sm font-medium">
              {t("potvrdjeno", { dan: dan(m.danPreuzimanja), mesto: n.mestoPreuzimanja ?? "" })}
            </p>
            <p className="mt-2 inline-block rounded-kontrola bg-kolo-surface px-4 py-2 font-mono text-lg font-bold tracking-wider">
              {m.kod}
            </p>
            <p className="mt-2 text-sm text-kolo-muted">{t("kod_uputstvo")}</p>
            <p className="mt-1 text-sm">{t("rezervisano", { poen: poen(m.rezervisano) })}</p>
            <Dugme varijanta="sekundarno" velicina="sm" className="mt-3" onClick={() => posalji("odustani")} disabled={radi}>
              {t("odustani")}
            </Dugme>
          </>
        )}

        {m?.status === "PREUZEO" && <p className="text-sm font-medium">{t("preuzeto", { poen: poen(n.poenPoDelu) })}</p>}

        {/* ── Dopunski rok (čl. 26, set 5.1.4) ─────────────────────────────── */}
        {m?.status === "PREUZEO" && dop && (dop.traje || dop.delovi.length > 0) && (
          <div className="mt-3 space-y-2">
            {dop.traje && (
              <p className="text-sm">
                {t("dopunski_opis", { do: dan(dopDo), delova: dop.slobodnih, poen: poen(n.poenPoDelu) })}
              </p>
            )}
            {dop.delovi.map((d) => (
              <div key={d.id} className="space-y-1 text-sm">
                {d.status === "ZATRAZEN" && (
                  <>
                    <p>{t("dopunski_zahtev_ceka")}</p>
                    <Dugme varijanta="sekundarno" velicina="sm" onClick={() => posalji("dodatni", { radnja: "odustani", deoId: d.id })} disabled={radi}>
                      {t("dopunski_povuci")}
                    </Dugme>
                  </>
                )}
                {d.status === "DODELJEN" && (
                  <>
                    <p className="font-medium">{t("dopunski_dodeljen")}</p>
                    <p className="inline-block rounded-kontrola bg-kolo-surface px-4 py-2 font-mono text-lg font-bold tracking-wider">{d.kod}</p>
                    <p>{t("rezervisano", { poen: poen(d.rezervisano) })}</p>
                    <Dugme varijanta="sekundarno" velicina="sm" onClick={() => posalji("dodatni", { radnja: "odustani", deoId: d.id })} disabled={radi}>
                      {t("dopunski_odustani")}
                    </Dugme>
                  </>
                )}
                {d.status === "PREUZEO" && <p>{t("dopunski_preuzet")}</p>}
                {d.status === "OSLOBODJEN" && <p className="text-kolo-muted">{t("dopunski_oslobodjen")}</p>}
                {d.status === "NIJE_DODELJEN" && <p className="text-kolo-muted">{t("dopunski_nije_dodeljen")}</p>}
                {d.status === "ODUSTAO" && <p className="text-kolo-muted">{t("dopunski_odustao")}</p>}
              </div>
            ))}
            {dop.mozeZatraziti && (
              <Dugme punaSirina onClick={() => posalji("dodatni", { radnja: "zatrazi" })} disabled={radi}>
                {t("dopunski_zatrazi")}
              </Dugme>
            )}
          </div>
        )}
        {m && ["ODUSTAO", "ISTEKAO", "NIJE_PREUZEO"].includes(m.status) && (
          <p className="text-sm">{t(`moja_${m.status}` as never)}</p>
        )}

        {greska && <Obavestenje vrsta="greska" className="mt-3">{greska}</Obavestenje>}
      </Kartica>

      {/* ── Kalkulacija (čl. 18 st. 1) ────────────────────────────────────── */}
      {n.poenPoDelu !== null && (
        <Kartica as="section">
          <NaslovSekcije>{t("kalkulacija")}</NaslovSekcije>
          <dl className="mt-3 divide-y divide-kolo-border text-sm">
            {[
              [t("k_jedinica"), String(n.brojJedinica ?? "—")],
              [t("k_delova"), String(n.brojDelova ?? "—")],
              [t("k_deo"), `${n.velicinaDela ?? "—"} × ${n.jedinicaMere ?? ""}`],
              [t("k_poen_po_delu"), poen(n.poenPoDelu)],
              [t("k_ukupno_poena"), poen(n.ukupnoPoena)],
              [t("k_mesto"), n.mestoPreuzimanja ?? "—"],
              [t("k_period"), `${dan(n.preuzimanjeOd)} – ${dan(n.preuzimanjeDo)}`],
              // Čl. 18 st. 1 t. 4 (set 5.1.4) — kalkulacija objavljuje i dopunski rok; računa se iz
              // perioda preuzimanja, pa se snimljena kalkulacija zatečenih nabavki ne menja.
              ...(dop ? [[t("k_dopunski"), `${dan(dop.od)} – ${dan(dopDo)}`]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-1.5">
                <dt className="text-kolo-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {n.poenObrazlozenje && (
            <p className="mt-3 text-xs text-kolo-muted">{t("k_obrazlozenje", { obrazlozenje: n.poenObrazlozenje })}</p>
          )}
          <p className="mt-2 text-xs text-kolo-muted">{t("paritet_napomena")}</p>
        </Kartica>
      )}

      {/* ── Dinarska strana (čl. 18 st. 2, čl. 37 st. 2; set 5.3.4) ───────── */}
      {n.poenPoDelu !== null && (
        <Kartica as="section">
          <NaslovSekcije>{t("dinarska_naslov")}</NaslovSekcije>
          {n.dobavljac ? (
            <dl className="mt-3 divide-y divide-kolo-border text-sm">
              {[
                [t("dinarska_dobavljac"), n.dobavljac],
                [t("dinarska_ukupno"), rsd(n.ukupanTrosakRSD)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-1.5">
                  <dt className="text-kolo-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-kolo-muted">{t("dinarska_ceka")}</p>
          )}
          <p className="mt-3 text-xs text-kolo-muted">
            {t("dinarska_upucivanje")}{" "}
            <Link href="/sistem?sekcija=fondacija" className="font-medium text-kolo-green-700 hover:underline">
              {t("dinarska_link")}
            </Link>
          </p>
        </Kartica>
      )}

      {/* ── Ko je preuzeo (čl. 37 st. 3) ──────────────────────────────────── */}
      {n.preuzeli && n.preuzeli.length > 0 && (
        <Kartica as="section">
          <NaslovSekcije>{t("preuzeli")}</NaslovSekcije>
          <ul className="mt-3 space-y-1 text-sm">
            {n.preuzeli.map((p, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="truncate">{p.pseudonim}</span>
                <span className="shrink-0 text-kolo-muted">{p.mesto}.</span>
              </li>
            ))}
          </ul>
          {/* Broj POEN-a u zapisu se uz spisak NE objavljuje (čl. 37 st. 3). */}
          <p className="mt-2 text-xs text-kolo-muted">{t("preuzeli_napomena")}</p>
        </Kartica>
      )}

      <p className="text-sm text-kolo-muted">{t("broj_prijava", { broj: n.brojPrijava })}</p>
    </Stranica>
  );
}
