"use client";

/**
 * Domaća hrana — Fondacija pregleda tri oglasa proizvođača i odobrava 5.000 POEN-a (odluka
 * vlasnika 23.12.2026). Vraćanje traži razlog; oglasi ostaju na Pijaci. Poništenje
 * odobrenja (neistinita izjava) otpisuje POEN i vidi ga samo superadmin.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "next-intl";
import Pseudonim from "@/components/Pseudonim";
import { profilHref } from "@/lib/profil-link";
import { izAdmina } from "@/lib/povratak-admin";
import { IZNOS_DOMACA_HRANA, MIN_OGLASA_DOMACE_HRANE } from "@/lib/domaca-hrana-pravila";
import { klaseKartice } from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { useDijalog } from "@/components/ui/Dijalog";

type Korisnik = { id: string; pseudonim: string };
type NaPregledu = { id: string; korisnik: Korisnik; podnetoAt: string; oglasi: { id: string; title: string; opis: string; location: string | null }[] };
type Oglasivac = { korisnik: Korisnik; oglasi: { id: string; title: string }[]; javljeno: boolean };
type Odobren = { id: string; korisnik: Korisnik; mesto: string | null; odlucenoAt: string | null };

export default function DomacaHranaTab({ jeSuperadmin, onDone }: { jeSuperadmin: boolean; onDone?: () => void }) {
  const t = useTranslations("admin");
  const iznos = IZNOS_DOMACA_HRANA.toLocaleString("sr-RS");
  const [naPregledu, setNaPregledu] = useState<NaPregledu[]>([]);
  const [odobreni, setOdobreni] = useState<Odobren[]>([]);
  const [oglasivaci, setOglasivaci] = useState<Oglasivac[]>([]);
  const [izabrani, setIzabrani] = useState<string[]>([]);
  const [salje, setSalje] = useState(false);
  const [poslato, setPoslato] = useState<number | null>(null);
  const [ucitava, setUcitava] = useState(true);
  const [radiId, setRadiId] = useState<string | null>(null);
  const [greska, setGreska] = useState("");
  const [razlozi, setRazlozi] = useState<Record<string, string>>({});
  const { dijalog, potvrdi } = useDijalog();

  const ucitaj = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/domaca-hrana");
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setGreska(d.error ?? t("dh_greska"));
      setNaPregledu(d.naPregledu ?? []);
      setOdobreni(d.odobreni ?? []);
      setOglasivaci(d.oglasivaci ?? []);
    } finally {
      setUcitava(false);
    }
  }, [t]);
  useEffect(() => void ucitaj(), [ucitaj]);

  async function odluci(id: string, odluka: "ODOBRI" | "VRATI" | "PONISTI") {
    const razlog = razlozi[id]?.trim() ?? "";
    if (odluka !== "ODOBRI" && !razlog) return setGreska(t("dh_razlog_obavezan"));
    if (odluka === "PONISTI" && !(await potvrdi({ poruka: t("dh_ponisti_potvrda"), dugme: t("dh_ponisti") }))) return;
    setRadiId(id);
    setGreska("");
    try {
      const res = await fetch(`/api/admin/domaca-hrana/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ odluka, razlog }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setGreska(d.error ?? t("dh_greska"));
      await ucitaj();
      onDone?.();
    } finally {
      setRadiId(null);
    }
  }

  async function posaljiPoruku() {
    if (!(await potvrdi({ poruka: t("dh_poziv_potvrda", { n: izabrani.length }), dugme: t("dh_poziv_dugme") }))) return;
    setSalje(true);
    setGreska("");
    setPoslato(null);
    try {
      const res = await fetch("/api/admin/domaca-hrana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ korisnici: izabrani }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setGreska(d.error ?? t("dh_greska"));
      setPoslato(d.poslato ?? 0);
      setIzabrani([]);
      await ucitaj();
    } finally {
      setSalje(false);
    }
  }

  const poljeRazloga = (id: string) => (
    <input
      className={`${KLASE_UNOSA} max-w-sm`}
      placeholder={t("dh_razlog")}
      aria-label={t("dh_razlog")}
      value={razlozi[id] ?? ""}
      onChange={(e) => setRazlozi((r) => ({ ...r, [id]: e.target.value }))}
    />
  );

  return (
    <div className="space-y-6">
      {dijalog}
      <p className="text-sm text-kolo-muted">{t("dh_uvod", { broj: MIN_OGLASA_DOMACE_HRANE, iznos })}</p>
      <p className="text-xs text-kolo-muted">{t("zabranjeno_dobro_podsetnik")}</p>
      {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}

      <section className="space-y-3">
        <NaslovSekcije nivo={3}>{t("dh_na_pregledu", { n: naPregledu.length })}</NaslovSekcije>
        {!ucitava && naPregledu.length === 0 && <PraznoStanje naslov={t("dh_nema")} />}
        {naPregledu.map((p) => (
          <div key={p.id} className={klaseKartice()}>
            <p className="text-sm">
              <Link href={profilHref(p.korisnik)} className="font-semibold hover:underline"><Pseudonim>{p.korisnik.pseudonim}</Pseudonim></Link>
              <span className="text-kolo-muted"> · {new Date(p.podnetoAt).toLocaleDateString("sr-RS")}</span>
            </p>
            <ul className="mt-3 space-y-3">
              {p.oglasi.map((o) => (
                <li key={o.id}>
                  <Link href={izAdmina(`/pijaca/${o.id}`)} className="flex gap-3 hover:underline">
                    <span className="relative size-20 shrink-0 overflow-hidden rounded-kontrola bg-kolo-bg">
                      <Image src={`/api/pijaca/slika/${o.id}/0`} alt="" fill sizes="80px" className="object-cover" />
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="block font-semibold text-kolo-green-700">{o.title}</span>
                      {o.location && <span className="block text-xs text-kolo-muted">{o.location}</span>}
                      <span className="line-clamp-3 text-xs text-kolo-muted">{o.opis}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {p.oglasi.length < MIN_OGLASA_DOMACE_HRANE && (
              <Obavestenje vrsta="upozorenje">{t("dh_malo_oglasa", { n: p.oglasi.length, broj: MIN_OGLASA_DOMACE_HRANE })}</Obavestenje>
            )}
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <button type="button" className={klaseDugmeta({ velicina: "sm" })} disabled={radiId === p.id || p.oglasi.length < MIN_OGLASA_DOMACE_HRANE} onClick={() => void odluci(p.id, "ODOBRI")}>
                {t("dh_odobri", { iznos })}
              </button>
              {poljeRazloga(p.id)}
              <button type="button" className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })} disabled={radiId === p.id} onClick={() => void odluci(p.id, "VRATI")}>
                {t("dh_vrati")}
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <NaslovSekcije nivo={3}>{t("dh_oglasivaci", { n: oglasivaci.length })}</NaslovSekcije>
        <p className="text-sm text-kolo-muted">{t("dh_oglasivaci_opis", { broj: MIN_OGLASA_DOMACE_HRANE, iznos })}</p>
        {oglasivaci.length > 0 && (
          <ul className={`${klaseKartice({ padding: "sm" })} divide-y divide-kolo-border`}>
            {oglasivaci.map((c) => (
              <li key={c.korisnik.id} className="flex items-start gap-3 py-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-kolo-green-700"
                  aria-label={c.korisnik.pseudonim}
                  disabled={c.javljeno || salje}
                  checked={izabrani.includes(c.korisnik.id)}
                  onChange={(e) => setIzabrani((s) => (e.target.checked ? [...s, c.korisnik.id] : s.filter((x) => x !== c.korisnik.id)))}
                />
                <span className="min-w-0">
                  <Link href={profilHref(c.korisnik)} className="font-semibold hover:underline"><Pseudonim>{c.korisnik.pseudonim}</Pseudonim></Link>
                  {c.javljeno && <span className="text-kolo-muted"> · {t("dh_javljeno")}</span>}
                  {c.oglasi.map((o) => (
                    <Link key={o.id} href={izAdmina(`/pijaca/${o.id}`)} className="block text-xs text-kolo-green-700 hover:underline">{o.title}</Link>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
        {poslato !== null && <Obavestenje vrsta="uspeh">{t("dh_poziv_poslat", { n: poslato })}</Obavestenje>}
        <button type="button" className={klaseDugmeta({ velicina: "sm" })} disabled={salje || izabrani.length === 0} onClick={() => void posaljiPoruku()}>
          {t("dh_poziv_dugme")}
        </button>
      </section>

      <section className="space-y-3">
        <NaslovSekcije nivo={3}>{t("dh_odobreni")}</NaslovSekcije>
        {odobreni.map((p) => (
          <div key={p.id} className={klaseKartice({ padding: "sm" })}>
            <p className="text-sm">
              <Link href={profilHref(p.korisnik)} className="font-semibold hover:underline"><Pseudonim>{p.korisnik.pseudonim}</Pseudonim></Link>
              <span className="text-kolo-muted"> · {p.mesto ?? t("dh_bez_mesta")}</span>
            </p>
            {jeSuperadmin && (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                {poljeRazloga(p.id)}
                <button type="button" className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })} disabled={radiId === p.id} onClick={() => void odluci(p.id, "PONISTI")}>
                  {t("dh_ponisti")}
                </button>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
