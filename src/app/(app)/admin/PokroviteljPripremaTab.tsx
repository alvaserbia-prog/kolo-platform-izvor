"use client";

import { NAZIV_DRZAVE } from "@/lib/drzava-pravila";
import LokacijaSearch from "@/components/LokacijaSearch";
import { DRZAVE_DAVAOCA, VALUTA_DAVAOCA, drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useTranslations, useLocale } from "next-intl";
import { intlTag } from "@/lib/format";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { klaseKartice } from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { useDijalog } from "@/components/ui/Dijalog";
import { STATUSI_U_REGISTRU } from "@/lib/pokroviteljstvo-dobrima-pravila";
import { koordinateZaMesto } from "@/lib/udaljenost";
import type { TackaMesta } from "@/lib/mesta-pravila";
import MestaPredajePolja from "../postani-pokrovitelj/MestaPredajePolja";
import { PRAZNO_MESTO, saTackom, type MestoUnos } from "../postani-pokrovitelj/MestoIAdresa";

const MapaGazdinstava = dynamic(() => import("@/components/MapaGazdinstava"), { ssr: false });

/** Živ upis za pripremu samo prijave (iz liste upisa za administratorski tim). */
type ZivUpis = { id: string; drzava: string; naziv: string; status: string; obrisanAt: string | null; vlasnikPseudonim: string };

type Priprema = {
  id: string;
  naziv: string;
  korisnikPseudonim: string;
  vrstaPrijave: "NOVAC" | "DOBRA" | null;
  vrednostRsd: number | null;
  createdAt: string;
  prihvacenoAt: string | null;
  upisId: string | null;
  prijavaId: string | null;
  postojeciUpis: boolean;
  zapocetoNedovrseno: boolean;
};

const POLJE = "w-full rounded-kontrola border border-kolo-border px-2 py-1 text-sm text-kolo-text";

/**
 * Admin → Pokrovitelji → Priprema (Pravilnik o pokroviteljstvu i donacijama čl. 16 st. 6,
 * čl. 17 st. 2, čl. 18 st. 2; set 5.1.2). Samo superadmin.
 *
 * Na zahtev pokrovitelja Fondacija iz dostavljenih podataka priprema upis i, po želji, prijavu
 * za korisnika koji je U KOLU i koji će upis voditi. On dobija obaveštenje i sa svog naloga
 * prihvata ili odbija; tek prihvatanjem nastaju upis i prijava. 🔴 Lice koje priprema ne zastupa
 * pokrovitelja, ne prihvata umesto njega i ne dobija POEN. Za firmu je obavezna potvrda da je
 * izvršeno poređenje sa registrom. Polja su ista kao u upisu i „Novom vaučeru“.
 *
 * Uz izbor „postojeći upis" priprema se samo prijava; prihvata je korisnik koji vodi taj upis.
 */
export default function PokroviteljPripremaTab({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const { dijalog, obavesti, potvrdi } = useDijalog();
  const { data: pripreme = [], refetch } = useQuery({
    queryKey: ["admin-pokroviteljstvo-priprema"],
    queryFn: async (): Promise<Priprema[]> => {
      const r = await fetch("/api/admin/pokroviteljstvo/priprema");
      if (!r.ok) throw new Error("Greška pri učitavanju");
      return (await r.json()).pripreme ?? [];
    },
  });
  const [f, setF] = useState<Record<string, string>>({ vrsta: "FIRMA", drzava: "RS", vrstaPrijave: "" });
  const { data: upisi = [] } = useQuery({
    queryKey: ["admin-pokroviteljstvo-upisi-zivi"],
    queryFn: async (): Promise<ZivUpis[]> => {
      const r = await fetch("/api/admin/pokroviteljstvo/upisi");
      if (!r.ok) throw new Error("Greška pri učitavanju");
      return ((await r.json()).upisi ?? []).filter((u: ZivUpis) => u.status === "ODOBREN" && !u.obrisanAt);
    },
  });
  const [postojeci, setPostojeci] = useState(false);
  const [postojeciUpisId, setPostojeciUpisId] = useState("");
  const [tacka, setTacka] = useState<TackaMesta | null>(null);
  const [mesta, setMesta] = useState<MestoUnos[]>([PRAZNO_MESTO]);
  const [apr, setApr] = useState(false);
  const [radi, setRadi] = useState(false);
  const postavi = (k: string) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const gazdinstvo = f.vrsta === "GAZDINSTVO";
  const broj = (n: number) => n.toLocaleString(intlTag(locale));
  const drzavaPokrovitelja = drzavaDavaoca(postojeci ? upisi.find((u) => u.id === postojeciUpisId)?.drzava : f.drzava);
  // Pokroviteljstvo u novcu van Srbije nije otvoreno, pa ranije izabran novac ne važi.
  const bezNovca = drzavaPokrovitelja !== "RS";
  const izabranaPrijava = f.vrstaPrijave === "NOVAC" && bezNovca ? "" : (f.vrstaPrijave ?? "");
  // Uz postojeći upis priprema se uvek prijava, pa „bez prijave" nije izbor.
  const vrstaPrijave = izabranaPrijava || (postojeci ? (bezNovca ? "DOBRA" : "NOVAC") : "");
  const centarUpisa = koordinateZaMesto(f.mapaMesto ?? "");

  async function pripremi() {
    setRadi(true);
    const fd = new FormData();
    if (postojeci) fd.append("postojeciUpisId", postojeciUpisId);
    fd.append("korisnik", f.korisnik ?? "");
    fd.append(
      "upis",
      JSON.stringify({
        vrsta: f.vrsta,
        drzava: f.drzava,
        imePrezime: f.imePrezime,
        naziv: f.naziv,
        bpg: gazdinstvo ? f.bpg : undefined,
        pib: gazdinstvo || f.drzava !== "RS" ? undefined : f.pib,
        maticniBroj: gazdinstvo ? undefined : f.maticniBroj,
        statusURegistru: gazdinstvo ? undefined : f.statusURegistru,
        kontaktTelefon: f.kontaktTelefon,
        mapaAdresa: f.mapaAdresa,
        mapaLat: tacka?.lat,
        mapaLng: tacka?.lng,
      }),
    );
    fd.append("mapaMesto", f.mapaMesto ?? "");
    fd.append("aprUporedjeno", apr ? "true" : "false");
    fd.append("vrstaPrijave", vrstaPrijave);
    if (vrstaPrijave === "NOVAC") fd.append("vrednostRsd", f.vrednostRsd ?? "");
    if (vrstaPrijave === "DOBRA") {
      fd.append("predmet", JSON.stringify({ opis: f.opis, brojVaucera: f.brojVaucera, cenaPoJedinici: f.cenaPoJedinici }));
      (await Promise.all(mesta.map(saTackom))).forEach((m, i) => {
        fd.append(i === 0 ? "mestoPredaje" : "dodatnoMesto", m.mesto);
        fd.append(i === 0 ? "adresaPredaje" : "dodatnaAdresa", m.adresa.trim());
        fd.append("tackaLat", m.tacka ? String(m.tacka.lat) : "");
        fd.append("tackaLng", m.tacka ? String(m.tacka.lng) : "");
      });
    }
    const r = await fetch("/api/admin/pokroviteljstvo/priprema", { method: "POST", body: fd });
    const d = await r.json().catch(() => ({}));
    setRadi(false);
    if (!r.ok) {
      await obavesti(d.error ?? t("greska_generalna"));
      return;
    }
    await obavesti(t("priprema_poslato"));
    setF({ vrsta: "FIRMA", drzava: "RS", vrstaPrijave: "" });
    setApr(false);
    setTacka(null);
    setMesta([PRAZNO_MESTO]);
    setPostojeci(false);
    setPostojeciUpisId("");
    await refetch();
    onDone?.();
  }

  async function povuci(p: Priprema) {
    if (!(await potvrdi({ poruka: t("priprema_povuci_potvrda", { naziv: p.naziv }), opasno: true, dugme: t("priprema_povuci") }))) return;
    const r = await fetch(`/api/admin/pokroviteljstvo/priprema/${p.id}`, { method: "DELETE" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) await obavesti(d.error ?? t("greska_generalna"));
    await refetch();
  }

  const unos = (k: string, oznaka: string, tip = "text") => (
    <label className="text-xs text-kolo-muted space-y-1">
      <span className="block">{oznaka}</span>
      <input type={tip} value={f[k] ?? ""} onChange={postavi(k)} className={POLJE} />
    </label>
  );

  return (
    <div className="space-y-4">
      {dijalog}
      <section className={klaseKartice({ padding: "md" }) + " space-y-3"}>
        <NaslovSekcije opis={t("priprema_opis")}>{t("priprema_naslov")}</NaslovSekcije>
        <div className="flex flex-wrap gap-4 text-sm text-kolo-text">
          <label className="flex items-center gap-2">
            <input type="radio" checked={!postojeci} onChange={() => setPostojeci(false)} />
            {t("priprema_nov_upis")}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={postojeci} onChange={() => setPostojeci(true)} />
            {t("priprema_postojeci_upis")}
          </label>
        </div>
        {postojeci ? (
          <label className="text-xs text-kolo-muted space-y-1 block">
            <span className="block">{t("priprema_postojeci_izbor")}</span>
            <select value={postojeciUpisId} onChange={(e) => setPostojeciUpisId(e.target.value)} className={POLJE}>
              <option value="">—</option>
              {upisi.map((u) => <option key={u.id} value={u.id}>{u.naziv} · {u.vlasnikPseudonim}</option>)}
            </select>
            <span className="block">{t("priprema_postojeci_napomena")}</span>
          </label>
        ) : (
        <>
        <div className="grid gap-2 sm:grid-cols-2">
          {unos("korisnik", t("priprema_korisnik"))}
          <label className="text-xs text-kolo-muted space-y-1">
            <span className="block">{t("priprema_vrsta")}</span>
            <select value={f.vrsta} onChange={postavi("vrsta")} className={POLJE}>
              <option value="FIRMA">{t("priprema_vrsta_firma")}</option>
              <option value="GAZDINSTVO">{t("priprema_vrsta_gazdinstvo")}</option>
            </select>
          </label>
          <label className="text-xs text-kolo-muted space-y-1">
            <span className="block">{t("priprema_drzava")}</span>
            <select value={f.drzava} onChange={postavi("drzava")} className={POLJE}>
              {DRZAVE_DAVAOCA.map((d) => <option key={d} value={d}>{NAZIV_DRZAVE[d]}</option>)}
            </select>
          </label>
          {unos("imePrezime", t("priprema_ime"))}
          {unos("naziv", t("priprema_naziv"))}
          {gazdinstvo ? unos("bpg", f.drzava === "RS" ? t("priprema_bpg") : t("dobra_broj_iz_registra")) : (
            <>
              {f.drzava === "RS" && unos("pib", t("priprema_pib"))}
              {unos("maticniBroj", f.drzava === "RS" ? t("priprema_mb") : t("priprema_broj_firme"))}
            </>
          )}
          {unos("kontaktTelefon", t("priprema_telefon"))}
          {/* Mesto se bira sa spiska: ruta prima samo naselje iz šifarnika. */}
          <label className="text-xs text-kolo-muted space-y-1">
            <span className="block">{t("priprema_mapa_mesto")}</span>
            <LokacijaSearch value={f.mapaMesto ?? ""} onChange={(v) => { setF((s) => ({ ...s, mapaMesto: v })); setTacka(null); }} />
          </label>
          {unos("mapaAdresa", t("priprema_mapa_adresa"))}
        </div>
        <p className="text-xs text-kolo-muted">{t("priprema_mapa_tacka")}</p>
        <MapaGazdinstava
          izbor={tacka}
          onIzbor={setTacka}
          centar={tacka ? [tacka.lat, tacka.lng] : centarUpisa ? [centarUpisa[0], centarUpisa[1]] : null}
          zumCentra={tacka ? 17 : 14}
          visina={260}
        />
        {!gazdinstvo && (
          <>
            <label className="flex items-center gap-2 text-xs text-kolo-text">
              <input type="checkbox" checked={apr} onChange={(e) => setApr(e.target.checked)} />
              {t(f.drzava === "RS" ? "priprema_apr" : "upisi_registar_cekiraj")}
            </label>
            <label className="block text-xs text-kolo-muted space-y-1 sm:max-w-sm">
              <span className="block">{t("upisi_status_registra")}</span>
              <select value={f.statusURegistru ?? ""} onChange={postavi("statusURegistru")} className={POLJE}>
                <option value="">{t("upisi_status_registra_izaberi")}</option>
                {STATUSI_U_REGISTRU.map((s) => <option key={s} value={s}>{t(`status_registra_${s}`)}</option>)}
              </select>
            </label>
          </>
        )}
        </>
        )}

        <label className="text-xs text-kolo-muted space-y-1 block">
          <span className="block">{t("priprema_prijava")}</span>
          <select value={vrstaPrijave} onChange={postavi("vrstaPrijave")} className={POLJE}>
            {!postojeci && <option value="">{t("priprema_prijava_bez")}</option>}
            {!bezNovca && <option value="NOVAC">{t("priprema_prijava_novac")}</option>}
            <option value="DOBRA">{t("priprema_prijava_dobra")}</option>
          </select>
        </label>
        {vrstaPrijave === "NOVAC" && <div className="grid gap-2 sm:grid-cols-2">{unos("vrednostRsd", t("priprema_iznos"), "number")}</div>}
        {vrstaPrijave === "DOBRA" && (
          <div className="grid gap-2 sm:grid-cols-2">
            {unos("opis", t("priprema_opis_dobra"))}
            {unos("brojVaucera", t("priprema_broj_vaucera"), "number")}
            {unos("cenaPoJedinici", t("priprema_cena_valuta", { valuta: VALUTA_DAVAOCA[drzavaPokrovitelja].oznaka }), "number")}
            <div className="sm:col-span-2">
              <MestaPredajePolja mesta={mesta} onChange={setMesta} />
            </div>
          </div>
        )}
        <p className="text-xs text-kolo-muted">{t("priprema_napomena")}</p>
        <button onClick={pripremi} disabled={radi} className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" })}>
          {t("priprema_posalji")}
        </button>
      </section>

      <section className="space-y-2">
        <NaslovSekcije>{t("priprema_spisak")}</NaslovSekcije>
        {pripreme.length === 0 ? (
          <div className={klaseKartice({ padding: "nema" })}>
            <PraznoStanje naslov={t("priprema_prazno")} />
          </div>
        ) : (
          <ul className="space-y-2">
            {pripreme.map((p) => (
              <li key={p.id} className={klaseKartice({ padding: "sm" }) + " flex flex-wrap items-center justify-between gap-2 text-sm"}>
                <span>
                  <span className="font-semibold text-kolo-text">{p.naziv}</span>
                  <span className="text-kolo-muted"> · {p.korisnikPseudonim}</span>
                  {p.vrstaPrijave && (
                    <span className="text-kolo-muted">
                      {" · "}{p.vrstaPrijave === "NOVAC" ? t("priprema_prijava_novac") : t("priprema_prijava_dobra")}
                      {p.vrednostRsd != null ? ` ${broj(p.vrednostRsd)} RSD` : ""}
                    </span>
                  )}
                  {p.postojeciUpis && <span className="text-kolo-muted"> · {t("priprema_postojeci_upis")}</span>}
                  <span className="block text-xs text-kolo-muted">
                    {p.zapocetoNedovrseno ? t("priprema_nedovrseno") + " · " : ""}
                    {p.prihvacenoAt ? t("priprema_prihvaceno", { datum: new Date(p.prihvacenoAt).toLocaleDateString(intlTag(locale)) }) : t("priprema_ceka")}
                  </span>
                </span>
                {!p.prihvacenoAt && !p.zapocetoNedovrseno && (
                  <button onClick={() => povuci(p)} className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>
                    {t("priprema_povuci")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
