"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import { useDijalog } from "@/components/ui/Dijalog";
import Segmenti from "@/components/ui/Segmenti";
import Pseudonim from "@/components/Pseudonim";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import dynamic from "next/dynamic";
import type { AdminOglasItem, AdminPedData } from "./admin-tipovi";

const OperativniUoTab = dynamic(() => import("./OperativniUoTab"), { ssr: false });

// ── Evidencija doprinosa tab ─────────────────────────────────────────────────────────

const sourceLabel = (t: ReturnType<typeof useTranslations<"admin">>): Record<string, string> => ({ FONDACIJA: t("source_fondacija"), KRUG: t("source_krug"), PROJEKAT: t("source_projekat") });
const sourceCls: Record<string, string> = {
  FONDACIJA: "bg-kolo-green-100 text-kolo-green-700",
  KRUG:   "bg-kolo-info-light text-kolo-info",
  PROJEKAT:  "bg-kolo-gold-100 text-kolo-gold-700",
};

export default function AdminPedTab({ data, onDone }: { data: AdminPedData; onDone: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [view, setView] = useState<"oglasi" | "prijave" | "evidencije" | "novi" | "uo">("oglasi");
  const [loading, setLoading] = useState<string | null>(null);
  const [poruke, setPoruke] = useState<Record<string, { text: string; ok: boolean }>>({});
  const [izmenaOglas, setIzmenaOglas] = useState<AdminOglasItem | null>(null);
  const { dijalog, potvrdi, unesi } = useDijalog();

  async function odobriPrijavu(id: string) {
    setLoading(id);
    const res = await fetch(`/api/admin/doprinos-oglasi/prijave/${id}/odobri`, { method: "POST" });
    const d = await res.json();
    setLoading(null);
    setPoruke((p) => ({ ...p, [id]: { text: res.ok ? t("ped_odobri_loading") : (d.error ?? t("greska_generalna")), ok: res.ok } }));
    if (res.ok) setTimeout(onDone, 1000);
  }

  async function odbijPrijavu(id: string, razlog: string) {
    setLoading(id);
    const res = await fetch(`/api/admin/doprinos-oglasi/prijave/${id}/odbij`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ razlog }),
    });
    const d = await res.json();
    setLoading(null);
    setPoruke((p) => ({ ...p, [id]: { text: res.ok ? t("ped_odbijeno_msg") : (d.error ?? t("greska_generalna")), ok: res.ok } }));
    if (res.ok) setTimeout(onDone, 1000);
  }

  async function odobriEvidenciju(id: string) {
    setLoading(id);
    const res = await fetch(`/api/admin/doprinos-oglasi/evidencija/${id}/odobri`, { method: "POST" });
    const d = await res.json();
    setLoading(null);
    setPoruke((p) => ({ ...p, [id]: { text: res.ok ? t("ped_potvrdjeno_msg", { poen: d.predlozeniPoen?.toLocaleString(intlTag(locale)) }) : (d.error ?? t("greska_generalna")), ok: res.ok } }));
    if (res.ok) setTimeout(onDone, 1000);
  }

  async function odbijEvidenciju(id: string) {
    // Odbijanje se obrazlaže (operativni 5.0 čl. 15 st. 2 t. 2).
    const obrazlozenje = await unesi({ poruka: t("ped_odbij_obrazlozenje"), oznaka: t("ped_obrazlozenje"), opasno: true });
    if (obrazlozenje == null) return;
    setLoading(id);
    const res = await fetch(`/api/admin/doprinos-oglasi/evidencija/${id}/odbij`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ obrazlozenje }),
    });
    const d = await res.json();
    setLoading(null);
    setPoruke((p) => ({ ...p, [id]: { text: res.ok ? t("ped_odbijeno_msg") : (d.error ?? t("greska_generalna")), ok: res.ok } }));
    if (res.ok) setTimeout(onDone, 1000);
  }

  async function zatvoriOglas(id: string) {
    // Povlačenje (operativni 5.0 čl. 8): zadatak u izvršenju samo uz javno obrazloženje.
    const obrazlozenje = await unesi({ poruka: t("ped_povuci_obrazlozenje"), oznaka: t("ped_obrazlozenje"), opasno: true, opciono: true, dugme: t("ped_zatvori") });
    if (obrazlozenje == null) return;
    setLoading(id);
    const res = await fetch(`/api/admin/doprinos-oglasi/oglasi/${id}/zatvori`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ obrazlozenje }),
    });
    const d = await res.json().catch(() => ({}));
    setLoading(null);
    if (res.ok) onDone();
    else setPoruke((p) => ({ ...p, [id]: { text: d.error ?? t("greska_generalna"), ok: false } }));
  }

  const subTabs: [typeof view, string][] = [
    ["oglasi", t("ped_tab_oglasi", { count: data.oglasi.length })],
    ["prijave", `${t("ped_tab_prijave")}${data.pendingPrijave.length > 0 ? ` (${data.pendingPrijave.length})` : ""}`],
    ["evidencije", `${t("ped_tab_evidencije")}${data.pendingEvidencije.length > 0 ? ` (${data.pendingEvidencije.length})` : ""}`],
    ["novi", t("ped_tab_novi")],
    ["uo", t("ped_tab_uo")],
  ];

  return (
    <div className="space-y-4">
      {dijalog}
      {/* Podtabovi — zajednički prekidač (Segmenti). */}
      <div className="max-w-full overflow-x-auto">
        <Segmenti
          oznaka={t("tab_ped")}
          vrednost={view}
          onPromena={setView}
          opcije={subTabs.map(([key, label]) => ({ vrednost: key, oznaka: label }))}
        />
      </div>

      {/* Odluke lica koje potvrđuje (čl. 12–18) donose čuvari Kola i lice koje UO
          ovlasti, ne admin nivo; ovde je samo pregled i ulaz (#10, #51). */}
      {(view === "prijave" || view === "evidencije") && (
        <Obavestenje vrsta="info">
          {t("ped_potvrde_ulaz")}{" "}
          <a href="/doprinos-oglasi/potvrde" className="underline">{t("ped_potvrde_link")}</a>
        </Obavestenje>
      )}
      {view === "uo" && <OperativniUoTab />}

      {/* Oglasi */}
      {view === "oglasi" && izmenaOglas && (
        <NoviOglasForma
          oglas={izmenaOglas}
          onSuccess={() => { setIzmenaOglas(null); onDone(); }}
          onCancel={() => setIzmenaOglas(null)}
        />
      )}
      {view === "oglasi" && !izmenaOglas && (
        <div className="space-y-3">
          {data.oglasi.length === 0 ? (
            <div className={klaseKartice({ padding: "nema" })}><PraznoStanje naslov={t("ped_nema_oglasa")} /></div>
          ) : data.oglasi.map((o) => (
            <div key={o.id} className={klaseKartice()}>
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${sourceCls[o.source]}`}>{sourceLabel(t)[o.source]}</span>
                    {o.krugName && <span className="text-xs text-kolo-muted">{o.krugName}</span>}
                    <span className={`text-xs px-2 py-0.5 rounded ${o.status === "ACTIVE" ? "bg-kolo-green-100 text-kolo-green-700" : "bg-kolo-bg text-kolo-muted"}`}>
                      {o.status === "ACTIVE" ? t("ped_oglas_aktivan") : t("ped_oglas_zatvoren")}
                    </span>
                  </div>
                  <p className="font-semibold text-kolo-text text-sm">{o.title}{o.zadruzni ? ` · ${t("ped_zadruzni")}` : ""}</p>
                  {poruke[o.id] && !poruke[o.id].ok && <Obavestenje vrsta="greska">{poruke[o.id].text}</Obavestenje>}
                  <p className="text-xs text-kolo-muted mt-1">
                    {o.predlozeniPoen > 0 ? o.predlozeniPoen.toLocaleString(intlTag(locale)) : t("ped_neograniceno")} {t("ped_predlozeni_poen")}{o.saOdobravanjem ? ` · ${t("ped_oglas_sa_odobravanjem")}` : ""} · {o.positions} {o.positions === 1 ? t("ped_oglas_izvršilac_sing") : t("ped_oglas_izvršilac_pl")} · {o.ukupnoPrijava} {t("ped_oglas_prijava")} · {o.pendingEvidencija} {t("ped_oglas_za_verifikaciju")}
                  </p>
                </div>
                {o.status === "ACTIVE" && (
                  <div className="flex gap-2 shrink-0">
                    {o.ukupnoPrijava === 0 && (
                      <button onClick={() => setIzmenaOglas(o)} disabled={loading === o.id}
                        className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}>
                        {t("ped_izmeni")}
                      </button>
                    )}
                    <button onClick={() => zatvoriOglas(o.id)} disabled={loading === o.id}
                      className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>
                      {t("ped_zatvori")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Prijave */}
      {view === "prijave" && (
        <div className="space-y-3">
          {data.pendingPrijave.length === 0 ? (
            <div className={klaseKartice({ padding: "nema" })}><PraznoStanje naslov={t("ped_nema_prijava")} /></div>
          ) : data.pendingPrijave.map((p) => {
            const poruka = poruke[p.id];
            return (
              <div key={p.id} className={`${klaseKartice()} space-y-3`}>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-kolo-text text-sm"><Pseudonim>{p.pseudonim}</Pseudonim></p>
                    <p className="text-xs text-kolo-muted mt-0.5">{p.oglasTitle} · {p.predlozeniPoen > 0 ? p.predlozeniPoen.toLocaleString(intlTag(locale)) : t("ped_neograniceno")} {t("ped_predlozeni_poen")}</p>
                    {p.planIzvrsenja && <p className="text-xs text-kolo-muted mt-1 line-clamp-3"><span className="font-semibold">{t("ped_plan_label")}</span> {p.planIzvrsenja}</p>}
                    {/* Izjava izvršioca (operativni čl. 10 st. 1 t. 3) — snimljena uz prijavu. */}
                    {p.izjavaTekst && (
                      <details className="mt-1">
                        <summary className="text-xs text-kolo-muted cursor-pointer font-semibold">{t("ped_izjava_label")}</summary>
                        <p className="mt-1 text-xs text-kolo-muted whitespace-pre-line">{p.izjavaTekst}</p>
                      </details>
                    )}
                    <p className="text-xs text-kolo-muted">{new Date(p.createdAt).toLocaleDateString(intlTag(locale))}</p>
                  </div>
                  <div className="flex gap-2">
                    <OdbijForma onOdbij={(r) => odbijPrijavu(p.id, r)} loading={loading === p.id} />
                    <button onClick={() => odobriPrijavu(p.id)} disabled={loading === p.id}
                      className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" })}>
                      {loading === p.id ? "..." : t("ped_odobri")}
                    </button>
                  </div>
                </div>
                {poruka && <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.text}</Obavestenje>}
              </div>
            );
          })}
        </div>
      )}

      {/* Evidencije */}
      {view === "evidencije" && (
        <div className="space-y-3">
          {data.pendingEvidencije.length === 0 ? (
            <div className={klaseKartice({ padding: "nema" })}><PraznoStanje naslov={t("ped_nema_evidencija")} /></div>
          ) : data.pendingEvidencije.map((e) => {
            const poruka = poruke[e.id];
            return (
              <div key={e.id} className={`${klaseKartice()} space-y-3`}>
                <div className="flex justify-between items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-kolo-text text-sm"><Pseudonim>{e.pseudonim}</Pseudonim></p>
                    <p className="text-xs text-kolo-muted mt-0.5">{e.oglasTitle} · {new Date(e.date).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "short" })}</p>
                    <p className="text-xs text-kolo-muted mt-1 line-clamp-2">{e.description}</p>
                    {e.dokaz && (/\.(jpe?g|png|webp)(\?.*)?$/i.test(e.dokaz) && /^https?:\/\//.test(e.dokaz) ? (
                      // Screenshot dokaz (R2) — sličica koja se otvara u punoj veličini.
                      <a href={e.dokaz} target="_blank" rel="noopener noreferrer" className="inline-block mt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={e.dokaz} alt={t("ped_dokaz_label")} className="h-24 rounded-lg border border-kolo-border object-cover" />
                      </a>
                    ) : (
                      <p className="text-xs text-kolo-info mt-1 line-clamp-1">
                        {t("ped_dokaz_label")}{" "}
                        {/^https?:\/\//.test(e.dokaz) ? (
                          <a href={e.dokaz} target="_blank" rel="noopener noreferrer" className="underline break-all">{e.dokaz}</a>
                        ) : e.dokaz}
                      </p>
                    ))}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-kolo-text">{e.predlozeniPoen.toLocaleString(intlTag(locale))} {t("ped_p_predlozeno")}</p>
                    {e.celina != null && <p className="text-xs text-kolo-muted">{t("ped_celina", { broj: e.celina })}</p>}
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => odbijEvidenciju(e.id)} disabled={loading === e.id}
                        className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>
                        {t("krug_odbij")}
                      </button>
                      <button onClick={() => odobriEvidenciju(e.id)} disabled={loading === e.id}
                        className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" })}>
                        {loading === e.id ? "..." : t("ped_odobri")}
                      </button>
                    </div>
                  </div>
                </div>
                {poruka && <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.text}</Obavestenje>}
              </div>
            );
          })}
        </div>
      )}

      {/* Novi oglas */}
      {view === "novi" && <NoviOglasForma onSuccess={() => { onDone(); setView("oglasi"); }} />}
    </div>
  );
}

function OdbijForma({ onOdbij, loading }: { onOdbij: (razlog: string) => void; loading: boolean }) {
  const t = useTranslations("admin");
  const [show, setShow] = useState(false);
  const [razlog, setRazlog] = useState("");
  if (!show) return (
    <button onClick={() => setShow(true)} className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>{t("krug_odbij")}</button>
  );
  return (
    <div className="flex gap-1 items-center">
      <input type="text" placeholder={t("odbij_razlog_placeholder")} aria-label={t("odbij_razlog_placeholder")} value={razlog} onChange={(e) => setRazlog(e.target.value)}
        className="px-2 py-1.5 rounded-kontrola border border-kolo-border text-xs w-28 bg-kolo-surface outline-none focus:border-kolo-green-700 min-h-10" />
      <button onClick={() => { onOdbij(razlog); setShow(false); }} disabled={loading}
        className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}>✓</button>
      <button onClick={() => setShow(false)} className={klaseDugmeta({ varijanta: "tiho", velicina: "sm" })}>✕</button>
    </div>
  );
}

function NoviOglasForma({ oglas, onSuccess, onCancel }: { oglas?: AdminOglasItem; onSuccess: () => void; onCancel?: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [title, setTitle] = useState(oglas?.title ?? "");
  const [description, setDescription] = useState(oglas?.description ?? "");
  // Celine (čl. 5, 6; S1): POEN za jednu celinu × broj celina = predloženi POEN zadatka.
  const [poenPoCelini, setPoenPoCelini] = useState(oglas?.brojCelina ? String(Math.floor(oglas.predlozeniPoen / oglas.brojCelina)) : "");
  const [brojCelina, setBrojCelina] = useState(oglas?.brojCelina ? String(oglas.brojCelina) : "");
  const [opisCeline, setOpisCeline] = useState(oglas?.opisCeline ?? "");
  const [procenaObima, setProcenaObima] = useState(oglas?.procenaObima ?? "");
  const [obrazlozenje, setObrazlozenje] = useState(oglas?.obrazlozenje ?? "");
  const [saOdobravanjem, setSaOdobravanjem] = useState(oglas?.saOdobravanjem ?? false);
  const [positions, setPositions] = useState(oglas ? String(oglas.positions) : "");
  const [deadline, setDeadline] = useState(oglas?.deadline ? oglas.deadline.slice(0, 10) : "");
  const [rokIzvrsenja, setRokIzvrsenja] = useState(oglas?.rokIzvrsenja ? oglas.rokIzvrsenja.slice(0, 10) : "");
  const [kvalifikacioniUslov, setKvalifikacioniUslov] = useState(oglas?.kvalifikacioniUslov ?? "");
  const [kvalifikacioniObrazlozenje, setKvalifikacioniObrazlozenje] = useState(oglas?.kvalifikacioniObrazlozenje ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const po = Number(poenPoCelini);
  const broj = Number(brojCelina);
  const celineOk = Number.isInteger(po) && po >= 1 && Number.isInteger(broj) && broj >= 1;
  const predlozeni = celineOk ? po * broj : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!celineOk || !opisCeline.trim() || !procenaObima.trim()) { setError(t("novi_oglas_celine_validacija")); return; }
    setLoading(true);
    try {
      const res = await fetch(oglas ? `/api/admin/doprinos-oglasi/oglasi/${oglas.id}` : "/api/admin/doprinos-oglasi/oglasi", {
        method: oglas ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          poenPoCelini: po,
          brojCelina: broj,
          opisCeline: opisCeline.trim(),
          procenaObima: procenaObima.trim(),
          obrazlozenje: obrazlozenje.trim() || undefined,
          saOdobravanjem,
          positions: positions.trim() ? Number(positions) : undefined,
          deadline: deadline || null,
          rokIzvrsenja: rokIzvrsenja || null,
          kvalifikacioniUslov: kvalifikacioniUslov.trim() || null,
          kvalifikacioniObrazlozenje: kvalifikacioniObrazlozenje.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? t("novi_oglas_greska_generalna")); return; }
      onSuccess();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={`${klaseKartice({ padding: "lg" })} space-y-4`}>
      <NaslovSekcije nivo={3}>{oglas ? t("izmena_oglas_naslov_forme") : t("novi_oglas_naslov_forme")}</NaslovSekcije>

      <div>
        <label htmlFor="adm-novi-oglas-naziv-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_naziv_label")}</label>
        <input id="adm-novi-oglas-naziv-label" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("novi_oglas_naziv_placeholder")}
          className={KLASE_UNOSA} />
      </div>

      <div>
        <label htmlFor="adm-novi-oglas-opis-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_opis_label")}</label>
        <textarea id="adm-novi-oglas-opis-label" rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder={t("novi_oglas_opis_placeholder")}
          className={KLASE_UNOSA + " resize-none"} />
      </div>

      <div>
        <label htmlFor="adm-novi-oglas-procena-obima" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_procena_obima_label")}</label>
        <textarea id="adm-novi-oglas-procena-obima" rows={2} value={procenaObima} onChange={(e) => setProcenaObima(e.target.value)}
          placeholder={t("novi_oglas_procena_obima_placeholder")}
          className={KLASE_UNOSA + " resize-none"} />
      </div>

      <div>
        <label htmlFor="adm-novi-oglas-opis-celine" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_opis_celine_label")}</label>
        <input id="adm-novi-oglas-opis-celine" type="text" value={opisCeline} onChange={(e) => setOpisCeline(e.target.value)}
          placeholder={t("novi_oglas_opis_celine_placeholder")}
          className={KLASE_UNOSA} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="adm-novi-oglas-poen-po-celini" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_poen_po_celini_label")}</label>
          <input id="adm-novi-oglas-poen-po-celini" type="number" min={1} step={1} value={poenPoCelini} onChange={(e) => setPoenPoCelini(e.target.value)}
            className={KLASE_UNOSA} />
        </div>
        <div>
          <label htmlFor="adm-novi-oglas-broj-celina" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_broj_celina_label")}</label>
          <input id="adm-novi-oglas-broj-celina" type="number" min={1} step={1} value={brojCelina} onChange={(e) => setBrojCelina(e.target.value)}
            className={KLASE_UNOSA} />
        </div>
      </div>

      <div>
        <label htmlFor="adm-novi-oglas-obrazlozenje-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_obrazlozenje_label")}</label>
        <input id="adm-novi-oglas-obrazlozenje-label" type="text" value={obrazlozenje} onChange={(e) => setObrazlozenje(e.target.value)}
          placeholder={t("novi_oglas_obrazlozenje_placeholder")}
          className={KLASE_UNOSA} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="adm-novi-oglas-br-izvrilaca-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_br_izvršilaca_label")}</label>
          <input id="adm-novi-oglas-br-izvrilaca-label" type="number" min={1} value={positions} onChange={(e) => setPositions(e.target.value)}
            placeholder={t("novi_oglas_br_izvršilaca_placeholder")}
            className={KLASE_UNOSA} />
        </div>
        <div>
          <label htmlFor="adm-novi-oglas-rok-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_rok_label")}</label>
          <input id="adm-novi-oglas-rok-label" type="date" lang="sr-RS" value={deadline} onChange={(e) => setDeadline(e.target.value)}
            className={KLASE_UNOSA} />
        </div>
      </div>

      <div>
        <label htmlFor="adm-novi-oglas-rok-izvrsenja" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_rok_izvrsenja_label")}</label>
        <input id="adm-novi-oglas-rok-izvrsenja" type="date" lang="sr-RS" value={rokIzvrsenja} onChange={(e) => setRokIzvrsenja(e.target.value)}
          className={KLASE_UNOSA} />
      </div>

      {/* Kvalifikacioni filter (operativni 5.0 čl. 5 t. 10, čl. 9 st. 3) — obrazložen i srazmeran. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="adm-novi-oglas-uslov" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_uslov_label")}</label>
          <input id="adm-novi-oglas-uslov" type="text" value={kvalifikacioniUslov} onChange={(e) => setKvalifikacioniUslov(e.target.value)}
            className={KLASE_UNOSA} />
        </div>
        <div>
          <label htmlFor="adm-novi-oglas-uslov-obr" className="block text-sm font-medium text-kolo-text mb-1.5">{t("novi_oglas_uslov_obrazlozenje_label")}</label>
          <input id="adm-novi-oglas-uslov-obr" type="text" value={kvalifikacioniObrazlozenje} onChange={(e) => setKvalifikacioniObrazlozenje(e.target.value)}
            className={KLASE_UNOSA} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-kolo-text cursor-pointer">
        <input type="checkbox" checked={saOdobravanjem} onChange={(e) => setSaOdobravanjem(e.target.checked)}
          className="w-4 h-4 accent-kolo-green-700" />
        {t("novi_oglas_sa_odobravanjem_label")}
      </label>

      {error && <Obavestenje vrsta="greska">{error}</Obavestenje>}

      <Obavestenje vrsta="upozorenje">
        {t("novi_oglas_napomena_box", { poen: celineOk ? predlozeni.toLocaleString(intlTag(locale)) : "—", broj: celineOk ? broj : "—", po: celineOk ? po.toLocaleString(intlTag(locale)) : "—" })}
      </Obavestenje>

      <div className="flex gap-2">
        {oglas && onCancel && (
          <button type="button" onClick={onCancel} disabled={loading}
            className={klaseDugmeta({ varijanta: "sekundarno", velicina: "lg" }) + " flex-1"}>
            {t("izmena_oglas_otkazi")}
          </button>
        )}
        <button type="submit" disabled={loading || !title.trim() || !description.trim() || !celineOk || !opisCeline.trim() || !procenaObima.trim() || obrazlozenje.trim().length < 10 || !deadline || !rokIzvrsenja}
          className={klaseDugmeta({ varijanta: "primarno", velicina: "lg" }) + " flex-1"}>
          {loading ? (oglas ? t("izmena_oglas_cuvanje") : t("novi_oglas_kreiranje")) : (oglas ? t("izmena_oglas_sacuvaj") : t("novi_oglas_kreiraj"))}
        </button>
      </div>
    </form>
  );
}
