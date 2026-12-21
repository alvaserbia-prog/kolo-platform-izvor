"use client";

/**
 * Prvi oglasi — odobravanje doprinosa iz Pravilnika čl. 38 za naloge BEZ POTVRDE.
 *
 * Oglas je već objavljen i vidi se na Pijaci; ovde se odlučuje samo o 1.000 POEN.
 * Zato tab nudi „Odobri" i „Odbij", ali NE i uklanjanje oglasa — uklanjanje je
 * moderacija (Uslovi čl. 23, 29) i živi u tabu Pijaca. Dve različite odluke.
 *
 * Odbijanje traži razlog (ide korisniku) i oslobađa kanal: kad čovek dopuni oglas
 * ili objavi bolji, doprinos se ponovo beleži i vraća ovde.
 *
 * Podaci se učitavaju lenjo, iz taba — server stranica šalje samo broj za badge.
 */

import { useState, useEffect, useCallback } from "react";
import { intlTag } from "@/lib/format";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { izAdmina } from "@/lib/povratak-admin";
import Image from "next/image";
import Pseudonim from "@/components/Pseudonim";
import { profilHref } from "@/lib/profil-link";
import { useStanjeUAdresi } from "@/hooks/useStanjeUAdresi";
import { klaseKartice } from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import Segmenti from "@/components/ui/Segmenti";
import { useDijalog } from "@/components/ui/Dijalog";
import { IZNOS as IZNOS_PRVOG_OGLASA } from "@/lib/doprinos-pravila";

type Prikaz = "cekanje" | "odobreni";

interface Stavka {
  id: string;
  iznos: number;
  status: string;
  okidac: string | null;
  zabelezenAt: string;
  evidentiranAt: string | null;
  korisnik: { id: string; pseudonim: string; tipKorisnika: string; createdAt: string };
  oglas: {
    id: string;
    title: string;
    opis: string;
    category: string;
    location: string | null;
    status: string;
    brojSlika: number;
    createdAt: string;
  } | null;
}

const PRIKAZI: [Prikaz, string][] = [
  ["cekanje", "po_prikaz_cekanje"],
  ["odobreni", "po_prikaz_odobreni"],
];

export default function PrviOglasiTab({ onDone }: { onDone?: () => void }) {
  const locale = useLocale();
  const ta = useTranslations("admin");
  // Broj POENA za prvi oglas čita se iz pravila (CLAUDE.md pravilo 10; stavka 377).
  const iznosPrvog = IZNOS_PRVOG_OGLASA.toLocaleString(intlTag(useLocale()));
  // Pod-prikaz živi u adresi, da „nazad" sa oglasa ili profila
  // vrati na isti spisak.
  const [prikazIzAdrese, setPrikaz] = useStanjeUAdresi("prikaz", "cekanje");
  const prikaz: Prikaz = PRIKAZI.find(([k]) => k === prikazIzAdrese)?.[0] ?? "cekanje";
  const [stavke, setStavke] = useState<Stavka[]>([]);
  const [ukupnoNaCekanju, setUkupnoNaCekanju] = useState(0);
  const [ucitava, setUcitava] = useState(true);
  const [greska, setGreska] = useState("");
  const [radiId, setRadiId] = useState<string | null>(null);
  // Id doprinosa čija je forma za odbijanje otvorena + upisan razlog.
  const [odbijaId, setOdbijaId] = useState<string | null>(null);
  const [razlog, setRazlog] = useState("");
  const { dijalog, potvrdi } = useDijalog();

  const ucitaj = useCallback(async () => {
    setUcitava(true);
    try {
      const res = await fetch(`/api/admin/prvi-oglasi?prikaz=${prikaz}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGreska(data.error ?? ta("po_greska_ucitavanje"));
        return;
      }
      setStavke(data.stavke ?? []);
      setUkupnoNaCekanju(data.ukupnoNaCekanju ?? 0);
      setGreska("");
    } finally {
      setUcitava(false);
    }
  }, [prikaz]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  async function odobri(id: string) {
    if (!(await potvrdi({ poruka: ta("po_odobri_potvrda", { iznos: iznosPrvog }), dugme: ta("po_odobri", { iznos: iznosPrvog }) }))) return;
    setRadiId(id);
    setGreska("");
    try {
      const res = await fetch(`/api/admin/prvi-oglasi/${id}/odobri`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setGreska(data.error ?? ta("po_greska_odobravanje"));
      else {
        await ucitaj();
        onDone?.();
      }
    } finally {
      setRadiId(null);
    }
  }

  /** Oglasom se nudi alkoholno piće: oglas ostaje, doprinos se ne evidentira (Uslovi čl. 19 st. 2). */
  async function oznaciAlkohol(oglasId: string, doprinosId: string) {
    if (!(await potvrdi({ poruka: ta("alkohol_potvrda"), dugme: ta("alkohol_oznaci") }))) return;
    setRadiId(doprinosId);
    setGreska("");
    try {
      const res = await fetch(`/api/admin/pijaca/${oglasId}/alkoholno-pice`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setGreska(data.error ?? ta("alkohol_greska"));
      else {
        await ucitaj();
        onDone?.();
      }
    } finally {
      setRadiId(null);
    }
  }

  async function odbij(id: string) {
    if (!razlog.trim()) {
      setGreska(ta("po_razlog_obavezan"));
      return;
    }
    setRadiId(id);
    setGreska("");
    try {
      const res = await fetch(`/api/admin/prvi-oglasi/${id}/odbij`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razlog: razlog.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGreska(data.error ?? ta("po_greska_odbijanje"));
        return;
      }
      setOdbijaId(null);
      setRazlog("");
      await ucitaj();
      onDone?.();
    } finally {
      setRadiId(null);
    }
  }

  return (
    <div className="space-y-4">
      {dijalog}
      {/* Registar 2026-10, P3-M1: odobrenje proverava i zabranjena dobra (Uslovi čl. 19 st. 2). */}
      <p className="text-xs text-kolo-muted">{ta("zabranjeno_dobro_podsetnik")}</p>
      <Obavestenje vrsta="info">
        {ta.rich("po_uvod", { iznos: iznosPrvog, b: (c) => <strong>{c}</strong> })}
      </Obavestenje>

      <Segmenti
        oznaka={PRIKAZI.map(([, labela]) => ta(labela)).join(" / ")}
        vrednost={prikaz}
        onPromena={setPrikaz}
        opcije={PRIKAZI.map(([kljuc, labela]) => ({
          vrednost: kljuc,
          oznaka: `${ta(labela)}${kljuc === "cekanje" && ukupnoNaCekanju > 0 ? ` (${ukupnoNaCekanju})` : ""}`,
        }))}
      />

      {greska && (
        <Obavestenje vrsta="greska">{greska}</Obavestenje>
      )}

      {ucitava ? (
        <div className="text-sm text-kolo-muted py-8 text-center">{ta("po_ucitavanje")}</div>
      ) : stavke.length === 0 ? (
        <PraznoStanje
          naslov={prikaz === "cekanje" ? ta("po_nema_cekanje") : ta("po_nema_odobrenih")}
        />
      ) : (
        <div className="space-y-3">
          {stavke.map((s) => (
            <div key={s.id} className={klaseKartice({ padding: "sm" })}>
              <div className="flex gap-4">
                {/* Sličica vodi na sam oglas — odluka se ne donosi po naslovu. */}
                {s.oglas && s.oglas.brojSlika > 0 ? (
                  <Link
                    href={izAdmina(`/pijaca/${s.oglas.id}`)}
                    className="shrink-0 relative w-24 h-24 rounded-lg overflow-hidden bg-kolo-bg"
                  >
                    <Image
                      src={`/api/pijaca/slika/${s.oglas.id}/0`}
                      alt={s.oglas.title}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </Link>
                ) : (
                  <div className="shrink-0 w-24 h-24 rounded-lg bg-kolo-bg flex items-center justify-center text-xs text-kolo-muted text-center px-1">
                    {ta("po_bez_slike")}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {s.oglas ? (
                        <Link
                          href={izAdmina(`/pijaca/${s.oglas.id}`)}
                          className="text-sm font-semibold text-kolo-green-700 hover:underline"
                        >
                          {s.oglas.title}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-kolo-muted">{ta("po_obrisan")}</span>
                      )}
                      <div className="text-xs text-kolo-muted mt-0.5">
                        <Link href={profilHref(s.korisnik)} className="hover:underline">
                          <Pseudonim>{s.korisnik.pseudonim}</Pseudonim>
                        </Link>
                        {s.oglas?.location ? ` · ${s.oglas.location}` : ""}
                        {s.oglas?.category ? ` · ${s.oglas.category}` : ""}
                        {" · "}
                        {new Date(s.zabelezenAt).toLocaleString(intlTag(locale))}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs px-2 py-0.5 rounded-md bg-kolo-gold-100 text-kolo-gold-700 font-medium">
                      {s.iznos.toLocaleString(intlTag(locale))} POEN
                    </span>
                  </div>

                  {s.oglas?.opis && (
                    <p className="text-xs text-kolo-muted leading-relaxed whitespace-pre-line line-clamp-4">
                      {s.oglas.opis}
                    </p>
                  )}

                  {s.oglas?.status === "UKLONJEN" && (
                    <Obavestenje vrsta="upozorenje">
                      {ta("po_uklonjen")}
                    </Obavestenje>
                  )}

                  {prikaz === "odobreni" ? (
                    <div className="text-xs text-kolo-muted">
                      {ta("po_evidentirano", { vreme: s.evidentiranAt ? new Date(s.evidentiranAt).toLocaleString(intlTag(locale)) : "—" })}
                      {s.okidac ? ` · ${ta("po_okidac", { okidac: s.okidac })}` : ""}
                    </div>
                  ) : odbijaId === s.id ? (
                    <div className="space-y-2">
                      <textarea
                        value={razlog}
                        onChange={(e) => setRazlog(e.target.value)}
                        rows={2}
                        placeholder={ta("po_razlog_placeholder")}
                        aria-label={ta("po_razlog_placeholder")}
                        className={KLASE_UNOSA}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => void odbij(s.id)}
                          disabled={radiId === s.id}
                          className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}
                        >
                          {radiId === s.id ? ta("po_saljem") : ta("po_potvrdi_odbijanje")}
                        </button>
                        <button
                          onClick={() => {
                            setOdbijaId(null);
                            setRazlog("");
                          }}
                          className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
                        >
                          {ta("po_odustani")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => void odobri(s.id)}
                        disabled={radiId === s.id}
                        className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" })}
                      >
                        {radiId === s.id ? ta("po_zapisujem") : ta("po_odobri", { iznos: iznosPrvog })}
                      </button>
                      <button
                        onClick={() => {
                          setOdbijaId(s.id);
                          setRazlog("");
                          setGreska("");
                        }}
                        className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
                      >
                        {ta("po_odbij")}
                      </button>
                      {s.oglas && (
                        <button
                          onClick={() => void oznaciAlkohol(s.oglas!.id, s.id)}
                          disabled={radiId === s.id}
                          className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
                        >
                          {ta("alkohol_oznaci")}
                        </button>
                      )}
                      {s.oglas && (
                        <Link
                          href={izAdmina(`/pijaca/${s.oglas.id}`)}
                          className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
                        >
                          {ta("po_otvori_oglas")} →
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
