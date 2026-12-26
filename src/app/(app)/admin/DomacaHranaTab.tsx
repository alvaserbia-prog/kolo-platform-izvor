"use client";

/**
 * Domaća hrana — Fondacija pregleda tri oglasa proizvođača i odobrava 5.000 POEN-a (odluka
 * vlasnika 23.12.2026). Vraćanje traži razlog; oglasi ostaju na Pijaci. Poništenje
 * odobrenja (neistinita izjava) otpisuje POEN i vidi ga samo superadmin. Oglasi hrane
 * bez oznake su rezerva: Fondacija oglas označi, uz obaveštenje oglašivaču, ili ga skloni sa spiska.
 */

import { adresaSlikeOglasa } from "@/lib/slika-oglasa-pravila";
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
type NaPregledu = { id: string; korisnik: Korisnik; podnetoAt: string; oglasi: { id: string; title: string; opis: string; location: string | null; oznakaSlike: string | null }[] };
type Oglasivac = { korisnik: Korisnik; oglasi: { id: string; title: string }[] };
type NaPutu = Oglasivac & { uKolu: boolean };
type Odobren = { id: string; korisnik: Korisnik; mesto: string | null; odlucenoAt: string | null };

export default function DomacaHranaTab({ jeSuperadmin, onDone }: { jeSuperadmin: boolean; onDone?: () => void }) {
  const t = useTranslations("admin");
  const iznos = IZNOS_DOMACA_HRANA.toLocaleString("sr-RS");
  const [naPregledu, setNaPregledu] = useState<NaPregledu[]>([]);
  const [odobreni, setOdobreni] = useState<Odobren[]>([]);
  const [naPutu, setNaPutu] = useState<NaPutu[]>([]);
  const [oglasivaci, setOglasivaci] = useState<Oglasivac[]>([]);
  const [izabrani, setIzabrani] = useState<string[]>([]);
  const [salje, setSalje] = useState(false);
  const [uspeh, setUspeh] = useState("");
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
      setNaPutu(d.naPutu ?? []);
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

  /** Označava izabrane oglase, ili ih (`nije`) samo sklanja sa spiska. */
  async function resi(nije: boolean) {
    const n = izabrani.length;
    if (!(await potvrdi(nije ? { poruka: t("dh_nije_potvrda", { n }), dugme: t("dh_nije") } : { poruka: t("dh_obelezi_potvrda", { n }), dugme: t("dh_obelezi") }))) return;
    setSalje(true);
    setGreska("");
    setUspeh("");
    try {
      const res = await fetch("/api/admin/domaca-hrana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oglasi: izabrani, nije }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setGreska(d.error ?? t("dh_greska"));
      setUspeh(nije ? t("dh_sklonjeno", { n: d.sklonjeno ?? 0 }) : t("dh_obelezeno", { n: d.obelezeno ?? 0 }));
      setIzabrani([]);
      await ucitaj();
      onDone?.();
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
                      <Image src={adresaSlikeOglasa(o.id, 0, o.oznakaSlike)} alt="" fill sizes="80px" className="object-cover" />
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

      {naPutu.length > 0 && (
        <section className="space-y-3">
          <NaslovSekcije nivo={3}>{t("dh_na_putu", { n: naPutu.length })}</NaslovSekcije>
          <ul className={`${klaseKartice({ padding: "sm" })} divide-y divide-kolo-border`}>
            {naPutu.map((c) => (
              <li key={c.korisnik.id} className="py-3 text-sm">
                <p>
                  <Link href={profilHref(c.korisnik)} className="font-semibold hover:underline"><Pseudonim>{c.korisnik.pseudonim}</Pseudonim></Link>
                  <span className="text-kolo-muted"> · {t(c.uKolu ? "dh_u_kolu" : "dh_nije_u_kolu")} · </span>
                  <span className="font-semibold">{t("dh_ima", { n: c.oglasi.length, broj: MIN_OGLASA_DOMACE_HRANE })}</span>
                </p>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {c.oglasi.map((o) => (
                    <Link key={o.id} href={izAdmina(`/pijaca/${o.id}`)} className="text-kolo-green-700 hover:underline">{o.title}</Link>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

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

      {/* Rezerva, sklopljena: ne čeka radnju (odluka vlasnika 25.12.2026). */}
      <details className="space-y-3">
        <summary className="cursor-pointer text-sm text-kolo-muted">{t("dh_oglasivaci")}</summary>
        <p className="text-sm text-kolo-muted">{t("dh_oglasivaci_opis", { broj: MIN_OGLASA_DOMACE_HRANE, iznos })}</p>
        {oglasivaci.length > 0 && (
          <ul className={`${klaseKartice({ padding: "sm" })} divide-y divide-kolo-border`}>
            {oglasivaci.map((c) => (
              <li key={c.korisnik.id} className="py-3 text-sm">
                <Link href={profilHref(c.korisnik)} className="font-semibold hover:underline"><Pseudonim>{c.korisnik.pseudonim}</Pseudonim></Link>
                {c.oglasi.map((o) => (
                  <label key={o.id} className="mt-2 flex items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-kolo-green-700"
                      aria-label={o.title}
                      disabled={salje}
                      checked={izabrani.includes(o.id)}
                      onChange={(e) => setIzabrani((s) => (e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id)))}
                    />
                    <Link href={izAdmina(`/pijaca/${o.id}`)} className="text-kolo-green-700 hover:underline">{o.title}</Link>
                  </label>
                ))}
              </li>
            ))}
          </ul>
        )}
        {uspeh && <Obavestenje vrsta="uspeh">{uspeh}</Obavestenje>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={klaseDugmeta({ velicina: "sm" })} disabled={salje || izabrani.length === 0} onClick={() => void resi(false)}>
            {t("dh_obelezi")}
          </button>
          <button type="button" className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })} disabled={salje || izabrani.length === 0} onClick={() => void resi(true)}>
            {t("dh_nije")}
          </button>
        </div>
      </details>
    </div>
  );
}
