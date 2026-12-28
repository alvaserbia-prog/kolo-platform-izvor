"use client";

import { Fragment, useState, useMemo } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { jeSuperadmin } from "@/lib/dozvole";
import { korisnikOdgovara } from "@/lib/admin-pretraga-pravila";
import { klaseKartice } from "@/components/ui/Kartica";
import { useDijalog } from "@/components/ui/Dijalog";
import Pseudonim from "@/components/Pseudonim";
import OznakaStatusa from "@/components/OznakaStatusa";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Fioka from "@/components/ui/Fioka";
import type { KorisnikInfo } from "./admin-tipovi";
import { adminNivoLabel, ADMIN_NIVOI, statusBoja, statusLabel } from "./admin-tipovi";

/** Koliko redova se crta odjednom; pretraga i filteri uvek rade nad svim nalozima. */
const PO_STRANI = 50;

export default function KorisniciTab({ users, onDone, viewerJeSuperadmin, viewerId }: { users: KorisnikInfo[]; onDone: () => void; viewerJeSuperadmin: boolean; viewerId: string }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const { dijalog, potvrdi, unesi, obavesti } = useDijalog();
  const [filter, setFilter] = useState("");
  // Filter po statusu. Nazive statusa ispisuje samo `OznakaStatusa`.
  const [poStatusu, setPoStatusu] = useState<"svi" | "KORISNIK" | "CLAN_BEZ_POTVRDE" | "CLAN_KOLA" | "suspendovani">("svi");
  const [prikazano, setPrikazano] = useState(PO_STRANI);
  const [otvoren, setOtvoren] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [izmeniKorisnik, setIzmeniKorisnik] = useState<KorisnikInfo | null>(null);
  const [maloletno, setMaloletno] = useState<KorisnikInfo | null>(null);

  const filtered = useMemo(
    () =>
      users.filter((u) => {
        if (!korisnikOdgovara(u, filter)) return false;
        const s = u.statusUcesnika;
        switch (poStatusu) {
          case "svi": return true;
          case "suspendovani": return u.status === "SUSPENDED";
          case "CLAN_KOLA": return s === "CLAN_KOLA" || s === "CUVAR_KOLA" || s === "OSNIVAC";
          default: return s === poStatusu;
        }
      }),
    [users, filter, poStatusu]
  );
  const vidljivi = filtered.slice(0, prikazano);
  const anl = useMemo(() => adminNivoLabel(t), [t]);
  const sl = useMemo(() => statusLabel(t), [t]);

  async function akcija(userId: string, tip: "suspenduj" | "aktiviraj" | "iskljuci" | "lazni-verifikator") {
    if (tip === "iskljuci" && !(await potvrdi({ poruka: t("korisnici_iskljuci_confirm"), opasno: true, dugme: t("korisnici_iskljuci") }))) return;
    if (tip === "lazni-verifikator" && !(await potvrdi({ poruka: t("korisnici_lazni_confirm"), opasno: true, dugme: t("korisnici_lazni_verifikator") }))) return;
    let razlog: string | null = null;
    if (tip === "suspenduj") {
      razlog = await unesi({ poruka: t("korisnici_suspenzija_razlog_prompt"), opasno: true, dugme: t("korisnici_suspenduj") });
      if (razlog === null) return;
    }
    setLoadingId(userId);
    const res = await fetch(`/api/admin/korisnici/${userId}/${tip}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: razlog !== null ? JSON.stringify({ razlog }) : "{}",
    });
    const d = await res.json().catch(() => ({}));
    setLoadingId(null);
    if (res.ok) {
      if (tip === "lazni-verifikator") await obavesti(t("korisnici_ponisteno_msg", { count: d.poistenoVerifikacija ?? 0 }));
      onDone();
    } else {
      await obavesti(d.error ?? t("greska_generalna"));
    }
  }

  // Vraća nalog na dan registracije — za probu kako platforma izgleda novom
  // čoveku, bez otvaranja novog naloga. Nepovratno, pa se pseudonim otkuca:
  // klik ne sme da promaši red u spisku.
  async function resetujNalog(u: KorisnikInfo) {
    const upisano = await unesi({ poruka: t("korisnici_reset_prompt", { pseudonim: u.pseudonim }), oznaka: t("korisnici_reset_oznaka"), opasno: true, dugme: t("korisnici_reset") });
    if (upisano === null) return;
    setLoadingId(u.id);
    const res = await fetch(`/api/admin/korisnici/${u.id}/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pseudonim: upisano }),
    });
    const d = await res.json().catch(() => ({}));
    setLoadingId(null);
    if (res.ok) {
      await obavesti(
        t("korisnici_reset_gotovo", {
          pseudonim: d.pseudonim ?? u.pseudonim,
          poen: (d.poenVracenProtokolu ?? 0).toLocaleString(intlTag(locale)),
          potvrde: d.ponistenoVerifikacija ?? 0,
          oglasi: d.obrisanoOglasa ?? 0,
        }),
      );
      onDone();
    } else {
      await obavesti(d.error ?? t("greska_generalna"));
    }
  }

  // 🔴 Svaka dodela uloge traži potvrdu — i ADMIN (pre je bila jednim dodirom
  // na pilulu od ~22 px; potvrdu je tražio samo SUPERADMIN).
  async function postaviAdminRolu(userId: string, nivo: string) {
    // Zadružni admin (U2) se vezuje za jednu upisanu zadrugu — bira se po nazivu.
    let zadrugaId: string | undefined;
    if (nivo === "ZADRUGA") {
      const r = await fetch("/api/admin/zadruge", { cache: "no-store" });
      const zadruge: { id: string; naziv: string; prestanakAt: string | null }[] =
        r.ok ? ((await r.json()).zadruge ?? []).filter((z: { prestanakAt: string | null }) => !z.prestanakAt) : [];
      if (zadruge.length === 0) {
        await obavesti(t("korisnici_zadruga_nema"));
        return;
      }
      const naziv = await unesi({
        poruka: t("korisnici_zadruga_izbor", { spisak: zadruge.map((z) => z.naziv).join(", ") }),
        dugme: t("admin_nivo_zadruga"),
      });
      if (!naziv?.trim()) return;
      const z = zadruge.find((x) => x.naziv.trim().toLowerCase() === naziv.trim().toLowerCase());
      if (!z) {
        await obavesti(t("korisnici_zadruga_nepoznata"));
        return;
      }
      zadrugaId = z.id;
    }
    const poruka =
      nivo === "SUPERADMIN" ? t("korisnici_superadmin_confirm")
      : nivo === "ADMIN" ? t("korisnici_admin_confirm")
      : nivo === "ZADRUGA" ? t("korisnici_zadruga_confirm")
      : t("korisnici_bez_uloge_confirm");
    if (!(await potvrdi({ poruka, opasno: nivo !== "NONE" }))) return;
    setLoadingId(userId);
    const res = await fetch(`/api/admin/korisnici/${userId}/admin-rola`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nivo, zadrugaId }),
    });
    const d = await res.json().catch(() => ({}));
    setLoadingId(null);
    if (res.ok) onDone();
    else await obavesti(d.error ?? t("greska_generalna"));
  }

  const bezopasno = klaseDugmeta({ varijanta: "sekundarno" });
  const opasno = klaseDugmeta({ varijanta: "opasno" });

  const FILTERI = [
    { kljuc: "svi" as const, oznaka: <>{t("korisnici_filter_svi")}</> },
    { kljuc: "KORISNIK" as const, oznaka: <OznakaStatusa status="KORISNIK" /> },
    { kljuc: "CLAN_BEZ_POTVRDE" as const, oznaka: <OznakaStatusa status="CLAN_BEZ_POTVRDE" /> },
    { kljuc: "CLAN_KOLA" as const, oznaka: <OznakaStatusa status="CLAN_KOLA" /> },
    { kljuc: "suspendovani" as const, oznaka: <>{t("korisnici_status_suspendovan")}</> },
  ];

  return (
    <div className="space-y-4">
      {dijalog}
      <input
        type="text"
        value={filter}
        onChange={(e) => { setFilter(e.target.value); setPrikazano(PO_STRANI); }}
        placeholder={t("korisnici_pretrazi_placeholder")}
        aria-label={t("korisnici_pretrazi_placeholder")}
        className={KLASE_UNOSA}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("korisnici_filter")}>
        {FILTERI.map((f) => (
          <Fragment key={f.kljuc}>
            <button
              type="button"
              aria-pressed={poStatusu === f.kljuc}
              onClick={() => { setPoStatusu(f.kljuc); setPrikazano(PO_STRANI); }}
              className={`inline-flex min-h-10 items-center rounded-kontrola border px-3 text-sm font-medium transition-colors ${
                poStatusu === f.kljuc ? "border-kolo-green-700 ring-2 ring-kolo-green-700/30 bg-kolo-surface" : "border-kolo-border bg-kolo-surface text-kolo-muted hover:border-kolo-green-500"
              }`}
            >
              {f.oznaka}
            </button>
          </Fragment>
        ))}
      </div>

      <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
        {filtered.length === 0 ? (
          <PraznoStanje naslov={t("korisnici_nema")} />
        ) : (
          vidljivi.map((u, i) => {
            const imaRadnje = !jeSuperadmin(u) || (viewerJeSuperadmin && u.id !== viewerId);
            const otvoreno = otvoren === u.id;
            return (
            <div key={u.id} className={`px-4 py-3 ${i < vidljivi.length - 1 ? "border-b border-kolo-border" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-kolo-text break-all"><Pseudonim>{u.pseudonim}</Pseudonim></span>
                    {u.status !== "ACTIVE" && (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBoja[u.status] ?? "bg-kolo-bg text-kolo-muted"}`}>
                        {sl[u.status] ?? u.status}
                      </span>
                    )}
                    <OznakaStatusa status={u.statusUcesnika} />
                    {u.admin !== "NONE" && (
                      <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-kolo-green-700 text-white">{anl[u.admin]}</span>
                    )}
                  </div>
                  <p className="text-xs text-kolo-muted mt-0.5">
                    {u.balance.toLocaleString(intlTag(locale))} P
                    {u.location && <span> · {u.location}</span>}
                    {u.suspendedReason && <span className="ml-1 text-kolo-gold-700">— {u.suspendedReason}</span>}
                  </p>
                </div>
                {imaRadnje && (
                  <button
                    type="button"
                    onClick={() => setOtvoren(otvoreno ? null : u.id)}
                    aria-expanded={otvoreno}
                    className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" }) + " shrink-0"}
                  >
                    {t("korisnici_radnje")} {otvoreno ? "▴" : "▾"}
                  </button>
                )}
              </div>

              {/* Radnje su sklopljene: bezopasne gore, opasne ispod crte. Ranije je
                  svaki red imao šest otvorenih dugmadi, „Izmeni" tik uz „Isključi". */}
              {otvoreno && (
                <div className="mt-3 space-y-3 rounded-kontrola bg-kolo-bg p-4">
                  {(u.email || u.telefon) && (
                    <div className="space-y-0.5 text-xs text-kolo-muted">
                      {u.email && <p className="break-all">✉ {u.email}</p>}
                      {u.telefon && (
                        <p>☎ <a href={`tel:${u.telefon.replace(/[^+\d]/g, "")}`} className="hover:text-kolo-green-700">{u.telefon}</a></p>
                      )}
                    </div>
                  )}
                  {!jeSuperadmin(u) && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setIzmeniKorisnik(u)} disabled={loadingId === u.id} className={bezopasno}>
                        {t("korisnici_izmeni")}
                      </button>
                      {u.status === "SUSPENDED" && (
                        <button onClick={() => akcija(u.id, "aktiviraj")} disabled={loadingId === u.id} className={bezopasno}>
                          {t("korisnici_aktiviraj")}
                        </button>
                      )}
                    </div>
                  )}
                  {viewerJeSuperadmin && u.id !== viewerId && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm text-kolo-muted">{t("korisnici_admin_rola")}</span>
                      {ADMIN_NIVOI.map((nivo) => (
                        <button
                          key={nivo}
                          onClick={() => postaviAdminRolu(u.id, nivo)}
                          disabled={loadingId === u.id || u.admin === nivo}
                          aria-pressed={u.admin === nivo}
                          className={`min-h-9 px-3 rounded-kontrola text-sm font-semibold transition-colors ${
                            u.admin === nivo
                              ? "bg-kolo-green-700 text-white"
                              : "bg-kolo-surface border border-kolo-border text-kolo-muted hover:bg-kolo-bg disabled:opacity-60"
                          }`}
                        >
                          {anl[nivo]}
                        </button>
                      ))}
                    </div>
                  )}
                  {!jeSuperadmin(u) && (
                    <div className="border-t border-kolo-border pt-3">
                      <div className="mb-2"><NaslovSekcije nivo={3} varijanta="oznaka">{t("korisnici_opasne")}</NaslovSekcije></div>
                      <div className="flex flex-wrap gap-2">
                        {u.status === "ACTIVE" && (
                          <button onClick={() => akcija(u.id, "suspenduj")} disabled={loadingId === u.id} className={opasno}>
                            {t("korisnici_suspenduj")}
                          </button>
                        )}
                        {u.status !== "EXCLUDED" && (
                          <button onClick={() => akcija(u.id, "iskljuci")} disabled={loadingId === u.id} className={opasno}>
                            {t("korisnici_iskljuci")}
                          </button>
                        )}
                        {/* Nalog koji je otvorilo maloletno lice (Pravilnik čl. 52): gasi se,
                            nije isključenje. Samo superadmin, uz obrazloženje. */}
                        {viewerJeSuperadmin && u.id !== viewerId && u.status !== "EXCLUDED" && (
                          <button onClick={() => setMaloletno(u)} disabled={loadingId === u.id} className={opasno}>
                            {t("korisnici_maloletno_lice")}
                          </button>
                        )}
                        {u.verified && u.status !== "EXCLUDED" && (
                          <button onClick={() => akcija(u.id, "lazni-verifikator")} disabled={loadingId === u.id} className={opasno}>
                            {t("korisnici_lazni_verifikator")}
                          </button>
                        )}
                        {/* Vraćanje naloga na dan registracije — samo superadmin, i
                            samo za tuđ nalog (sopstveni bi se resetovao pod nogama). */}
                        {viewerJeSuperadmin && u.id !== viewerId && u.admin === "NONE" && u.status !== "EXCLUDED" && (
                          <button onClick={() => resetujNalog(u)} disabled={loadingId === u.id} className={opasno}>
                            {t("korisnici_reset")}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            );
          })
        )}
      </div>

      {filtered.length > 0 && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-kolo-muted" aria-live="polite">
            {t("korisnici_prikazano", { prikazano: vidljivi.length, ukupno: filtered.length })}
          </p>
          {vidljivi.length < filtered.length && (
            <button type="button" onClick={() => setPrikazano((n) => n + PO_STRANI)} className={klaseDugmeta({ varijanta: "sekundarno" })}>
              {t("korisnici_prikazi_jos")}
            </button>
          )}
        </div>
      )}

      {izmeniKorisnik && (
        <IzmeniKorisnikaForma
          korisnik={izmeniKorisnik}
          onClose={() => setIzmeniKorisnik(null)}
          onDone={() => { setIzmeniKorisnik(null); onDone(); }}
        />
      )}

      {maloletno && (
        <MaloletnoLiceForma
          korisnik={maloletno}
          onClose={() => setMaloletno(null)}
          onDone={() => { setMaloletno(null); onDone(); }}
        />
      )}
    </div>
  );
}

/**
 * Gašenje naloga koji je otvorilo maloletno lice
 * (`POST /api/admin/korisnici/[id]/maloletno-lice`; Pravilnik čl. 52, Uslovi čl. 7 st. 2).
 * Pseudonim se otkuca (klik ne sme da promaši red), a obrazloženje ide na adresu naloga
 * i u audit log.
 */
function MaloletnoLiceForma({ korisnik, onClose, onDone }: {
  korisnik: KorisnikInfo;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("admin");
  const [potvrda, setPotvrda] = useState("");
  const [obrazlozenje, setObrazlozenje] = useState("");
  const [loading, setLoading] = useState(false);
  const [greska, setGreska] = useState("");
  const { dijalog, obavesti } = useDijalog();

  const moze =
    !loading &&
    obrazlozenje.trim() !== "" &&
    potvrda.trim().toLowerCase() === korisnik.pseudonim.toLowerCase();

  async function posalji() {
    setGreska("");
    setLoading(true);
    const res = await fetch(`/api/admin/korisnici/${korisnik.id}/maloletno-lice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pseudonim: potvrda.trim(), obrazlozenje: obrazlozenje.trim() }),
    });
    const d = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) { setGreska(d.error ?? t("greska_generalna")); return; }
    await obavesti(
      t(d.obrazlozenjePoslato ? "korisnici_maloletno_gotovo" : "korisnici_maloletno_gotovo_bez_mejla", {
        pseudonim: d.pseudonim ?? korisnik.pseudonim,
      }),
    );
    onDone();
  }

  return (
    <>
    <Fioka naslov={t("korisnici_maloletno_naslov")} onZatvori={onClose} sirina="sm">
        <p className="text-sm text-kolo-text">{t("korisnici_maloletno_posledice")}</p>

        <div>
          <label htmlFor="adm-maloletno-obrazlozenje" className="block text-sm font-medium text-kolo-text mb-1.5">{t("korisnici_maloletno_obrazlozenje")}</label>
          <textarea id="adm-maloletno-obrazlozenje"
            value={obrazlozenje}
            onChange={(e) => setObrazlozenje(e.target.value)}
            rows={4}
            maxLength={1000}
            className={KLASE_UNOSA + " resize-y"}
          />
        </div>

        <div>
          <label htmlFor="adm-maloletno-potvrda" className="block text-sm font-medium text-kolo-text mb-1.5">
            {t("korisnici_maloletno_potvrda", { pseudonim: korisnik.pseudonim })}
          </label>
          <input id="adm-maloletno-potvrda"
            type="text"
            value={potvrda}
            onChange={(e) => setPotvrda(e.target.value)}
            autoComplete="off"
            className={KLASE_UNOSA}
          />
        </div>

        {greska && (
          <Obavestenje vrsta="greska">{greska}</Obavestenje>
        )}

        <div className="flex gap-3 pt-1">
          <button onClick={onClose}
            className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" }) + " flex-1"}>
            {t("izmeni_otkazi")}
          </button>
          <button onClick={posalji} disabled={!moze}
            className={klaseDugmeta({ varijanta: "opasno" }) + " flex-1"}>
            {loading ? t("korisnici_maloletno_radim") : t("korisnici_maloletno_dugme")}
          </button>
        </div>
    </Fioka>
    {dijalog}
    </>
  );
}

function IzmeniKorisnikaForma({ korisnik, onClose, onDone }: {
  korisnik: KorisnikInfo;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("admin");
  const [email, setEmail] = useState(korisnik.email ?? "");
  const [pseudonim, setPseudonim] = useState(korisnik.pseudonim);
  const [loading, setLoading] = useState(false);
  const [greska, setGreska] = useState("");

  async function sacuvaj() {
    setGreska("");
    const data: Record<string, string> = {};
    if (email.trim() !== (korisnik.email ?? "")) data.email = email.trim();
    if (pseudonim.trim() !== korisnik.pseudonim) data.pseudonim = pseudonim.trim();
    if (Object.keys(data).length === 0) { onClose(); return; }

    setLoading(true);
    const res = await fetch(`/api/admin/korisnici/${korisnik.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const resData = await res.json();
    setLoading(false);
    if (res.ok) {
      onDone();
    } else {
      setGreska(resData.error ?? t("izmeni_greska_generalna"));
    }
  }

  return (
    <Fioka naslov={t("izmeni_korisnika_naslov")} onZatvori={onClose} sirina="sm">
        <p className="text-sm text-kolo-muted -mt-2"><Pseudonim>{korisnik.pseudonim}</Pseudonim></p>

        <div>
          <label htmlFor="adm-izmeni-email-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("izmeni_email_label")}</label>
          <input id="adm-izmeni-email-label"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={KLASE_UNOSA}
          />
        </div>

        <div>
          <label htmlFor="adm-izmeni-pseudonim-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("izmeni_pseudonim_label")}</label>
          <input id="adm-izmeni-pseudonim-label"
            type="text"
            value={pseudonim}
            onChange={(e) => setPseudonim(e.target.value)}
            maxLength={30}
            className={KLASE_UNOSA}
          />
        </div>

        {greska && (
          <Obavestenje vrsta="greska">{greska}</Obavestenje>
        )}

        <div className="flex gap-3 pt-1">
          <button onClick={onClose}
            className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" }) + " flex-1"}>
            {t("izmeni_otkazi")}
          </button>
          <button onClick={sacuvaj} disabled={loading}
            className={klaseDugmeta() + " flex-1"}>
            {loading ? t("izmeni_cuvam") : t("izmeni_sacuvaj")}
          </button>
        </div>
    </Fioka>
  );
}
