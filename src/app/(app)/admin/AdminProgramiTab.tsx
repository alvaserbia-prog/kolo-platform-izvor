"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import { useDijalog } from "@/components/ui/Dijalog";
import Prekidac from "@/components/ui/Prekidac";
import Pseudonim from "@/components/Pseudonim";
import { faktorRasta, sidro } from "@/lib/dnevni-limit-pravila";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import StatKartica from "@/components/ui/StatKartica";
import type { PendingEnrollment, AdminProgramiData } from "./admin-tipovi";

export default function AdminProgramiTab({ data, opticaj, sme, onDone }: { data: AdminProgramiData; opticaj: number; sme: boolean; onDone: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [loadingToggle, setLoadingToggle] = useState<string | null>(null);
  const [loadingNocna, setLoadingNocna] = useState(false);
  const [nocnaRezultat, setNocnaRezultat] = useState<string | null>(null);
  const [loadingZrno, setLoadingZrno] = useState(false);
  const { dijalog, potvrdi, unesi, obavesti } = useDijalog();
  const dnevniLimit = data.dnevniLimit.limit;
  const cinioci = data.dnevniLimit.cinioci;
  const dec = (n: number) => n.toLocaleString(intlTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function toggleZrnoKanal() {
    setLoadingZrno(true);
    await fetch("/api/admin/zrno/nocna", { method: "PATCH" });
    setLoadingZrno(false);
    onDone();
  }

  async function pokreniZrnoNocnu() {
    if (!(await potvrdi({ poruka: t("programi_zrno_confirm"), dugme: t("programi_zrno_obrada_btn") }))) return;
    setLoadingZrno(true);
    const res = await fetch("/api/admin/zrno/nocna", { method: "POST" });
    const d = await res.json();
    setLoadingZrno(false);
    await obavesti(res.ok ? `ZRNO: kurs ${Number(d.kurs).toFixed(2)}, u Protokolu: ${d.zrnaUProtokolu?.toLocaleString(intlTag(locale))}` : d.error);
    onDone();
  }

  async function toggleProgram(type: string) {
    setLoadingToggle(type);
    const res = await fetch(`/api/admin/programi/${type}/toggle`, { method: "POST" });
    setLoadingToggle(null);
    if (res.ok) onDone();
  }

  async function pokreniNocnu() {
    if (!(await potvrdi({ poruka: t("programi_nocna_confirm"), dugme: t("programi_pokreni_emisiju") }))) return;
    setLoadingNocna(true); setNocnaRezultat(null);
    const res = await fetch("/api/admin/emisija/nocna", { method: "POST" });
    const data = await res.json();
    setLoadingNocna(false);
    if (res.ok) {
      setNocnaRezultat(t("programi_nocna_rezultat", { emitted: data.totalEmitted?.toLocaleString(intlTag(locale)), requested: data.totalRequested?.toLocaleString(intlTag(locale)), koef: Number(data.koeficijent).toFixed(4) }));
      onDone();
    } else {
      setNocnaRezultat(t("programi_greska_prefix", { msg: data.error }));
    }
  }

  async function odobriEnrollment(id: string, dailyAmount?: number) {
    const prijava = data.pendingEnrollments.find((e) => e.id === id);
    let obrazlozenjeFondacije: string | undefined;
    if (prijava?.cekaFondaciju) {
      const unos = await unesi({ poruka: t("programi_fondacija_obrazlozenje_prompt") });
      if (unos === null) return;
      obrazlozenjeFondacije = unos.trim();
    }
    const res = await fetch(`/api/admin/programi/enrollments/${id}/odobri`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(dailyAmount != null ? { dailyAmount } : {}),
        ...(obrazlozenjeFondacije ? { obrazlozenjeFondacije } : {}),
      }),
    });
    if (res.ok) onDone();
    else { const d = await res.json(); await obavesti(d.error); }
  }

  async function odbijEnrollment(id: string) {
    const razlog = await unesi({ poruka: t("programi_odbij_razlog_prompt"), opasno: true, opciono: true });
    if (razlog === null) return;
    const res = await fetch(`/api/admin/programi/enrollments/${id}/odbij`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ razlog }),
    });
    if (res.ok) onDone();
  }

  return (
    <div className="space-y-6">
      {dijalog}
      {/* Opticaj + dnevni limit programa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatKartica oznaka={t("emisija_opticaj_label")} vrednost={opticaj.toLocaleString(intlTag(locale))} />
        <StatKartica
          oznaka={t("emisija_dnevni_limit")}
          vrednost={dnevniLimit.toLocaleString(intlTag(locale))}
          podnaslov={t("emisija_dnevni_limit_sub")}
        />
      </div>
      {cinioci && (
        <p className="text-xs text-kolo-muted">
          {t("emisija_cinioci", {
            razmena: cinioci.razmena.toLocaleString(intlTag(locale)),
            lica: cinioci.lica.toLocaleString(intlTag(locale)),
            licaPre: cinioci.licaPre.toLocaleString(intlTag(locale)),
            ponudjaci: cinioci.ponudjaci.toLocaleString(intlTag(locale)),
            ponudjaciPre: cinioci.ponudjaciPre.toLocaleString(intlTag(locale)),
            faktor: (() => { const f = faktorRasta(cinioci); return f == null ? "—" : dec(f); })(),
            sidro: dec(sidro(cinioci.opticaj, cinioci.ucesnici)),
            ucesnici: cinioci.ucesnici.toLocaleString(intlTag(locale)),
          })}
          {!cinioci.ponudjaciPreZabelezeni && <> {t("emisija_cinioci_bez_pre")}</>}
        </p>
      )}

      {/* ZRNO tržište */}
      <div className={`${klaseKartice({ padding: "nema" })} px-5 py-4 flex justify-between items-center`}>
        <div>
          <NaslovSekcije nivo={3}>{t("programi_zrno_kanal_naslov")}</NaslovSekcije>
          <p className="text-xs text-kolo-muted mt-0.5">
            {data.zrnoKanalAktivan ? t("programi_zrno_aktivno") : t("programi_zrno_neaktivno")}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-4">
          <button onClick={pokreniZrnoNocnu} disabled={loadingZrno}
            className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" })}>
            ▶ {loadingZrno ? "..." : t("programi_zrno_obrada_btn")}
          </button>
          <Prekidac
            ukljuceno={data.zrnoKanalAktivan}
            onPromena={toggleZrnoKanal}
            zauzet={loadingZrno}
            oznaka={data.zrnoKanalAktivan ? t("programi_deaktiviraj") : t("programi_aktiviraj")}
          />
        </div>
      </div>

      {/* Status programa */}
      <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
        <div className="px-5 py-3 border-b border-kolo-border flex justify-between items-center">
          <NaslovSekcije nivo={3}>{t("programi_status_naslov")}</NaslovSekcije>
          <button onClick={pokreniNocnu} disabled={loadingNocna}
            className={klaseDugmeta({ varijanta: "primarno", velicina: "sm" })}>
            ▶ {loadingNocna ? "..." : t("programi_pokreni_emisiju")}
          </button>
        </div>
        {nocnaRezultat && (
          <div className="px-5 py-3 border-b border-kolo-border">
            <Obavestenje vrsta="uspeh">{nocnaRezultat}</Obavestenje>
          </div>
        )}
        {data.programi.map((p, i) => (
          <div key={p.type} className={`px-5 py-3 flex justify-between items-center ${i < data.programi.length - 1 ? "border-b border-kolo-border" : ""}`}>
            <div>
              <span className="text-sm font-medium text-kolo-text">{p.label}</span>
              {p.activatedAt && p.isActive && (
                <span className="ml-2 text-xs text-kolo-muted">{t("programi_aktiviran_label", { datum: new Date(p.activatedAt).toLocaleDateString(intlTag(locale)) })}</span>
              )}
            </div>
            <Prekidac
              ukljuceno={p.isActive}
              onPromena={() => toggleProgram(p.type)}
              zauzet={loadingToggle === p.type}
              oznaka={`${p.label}: ${p.isActive ? t("programi_deaktiviraj") : t("programi_aktiviraj")}`}
            />
          </div>
        ))}
      </div>

      {/* Pending prijave na programe */}
      {data.pendingEnrollments.length > 0 && (
        <div className="space-y-3">
          <NaslovSekcije nivo={3}>{t("programi_prijave_naslov", { count: data.pendingEnrollments.length })}</NaslovSekcije>
          {data.pendingEnrollments.map((e) => (
            <EnrollmentKartica key={e.id} e={e} sme={sme} onOdobri={(amt) => odobriEnrollment(e.id, amt)} onOdbij={() => odbijEnrollment(e.id)} />
          ))}
        </div>
      )}

      {data.pendingEnrollments.length === 0 && (
        <div className={klaseKartice({ padding: "nema" })}>
          <PraznoStanje naslov={t("programi_nema_zahteva")} />
        </div>
      )}

      {/* Istorija emisija */}
      {data.poslednjeEmisije.length > 0 && (
        <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
          <div className="px-5 py-3 border-b border-kolo-border">
            <NaslovSekcije nivo={3}>{t("programi_istorija_emisija")}</NaslovSekcije>
          </div>
          {data.poslednjeEmisije.map((s, i) => (
            <div key={s.date} className={`px-5 py-3 flex justify-between items-center text-sm ${i < data.poslednjeEmisije.length - 1 ? "border-b border-kolo-border" : ""}`}>
              <span className="text-kolo-muted">{new Date(s.date).toLocaleDateString(intlTag(locale), { day: "2-digit", month: "short" })}</span>
              <span className="font-semibold text-kolo-green-700">{s.totalEmitted.toLocaleString(intlTag(locale))} P</span>
              {s.koeficijent < 1 && (
                <span className="text-xs text-kolo-gold-700">{t("programi_koef_label", { val: s.koeficijent.toFixed(3) })}</span>
              )}
              <span className="text-xs text-kolo-muted">{t("programi_lim_label", { val: s.limit.toLocaleString(intlTag(locale)) })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EnrollmentKartica({ e, sme, onOdobri, onOdbij }: {
  e: PendingEnrollment;
  /** Superadmin — jedini koji vidi unete podatke i jedini koji odlučuje (DPIA 5.6). */
  sme: boolean;
  onOdobri: (dailyAmount?: number) => void;
  onOdbij: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [dailyAmount, setDailyAmount] = useState("");

  const metaLines = [
    e.osnov ? `osnov: ${e.osnov}` : null,
    e.metadata ? Object.entries(e.metadata).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(" · ") : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className={`${klaseKartice({ padding: "nema" })} px-5 py-4 space-y-3`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm font-semibold text-kolo-text"><Pseudonim>{e.pseudonim}</Pseudonim></p>
          <p className="text-xs text-kolo-green-700 font-medium">{e.label}</p>
          {metaLines && <p className="text-xs text-kolo-muted mt-0.5">{metaLines}</p>}
        </div>
        <span className="text-xs text-kolo-muted">{new Date(e.createdAt).toLocaleDateString(intlTag(locale))}</span>
      </div>
      {!sme && <p className="text-xs text-kolo-muted">{t("programi_samo_superadmin")}</p>}
      {sme && e.type === "SKOLOVANJE" && (
        <input type="number" min={100} placeholder={t("programi_dnevni_iznos_placeholder")} aria-label={t("programi_dnevni_iznos_placeholder")} value={dailyAmount}
          onChange={(ev) => setDailyAmount(ev.target.value)}
          className={KLASE_UNOSA} />
      )}
      {sme && <div className="flex gap-2">
        <button onClick={() => onOdobri(dailyAmount ? Number(dailyAmount) : undefined)}
          disabled={e.type === "SKOLOVANJE" && !dailyAmount}
          className={klaseDugmeta() + " flex-1"}>
          {t("ped_odobri")}
        </button>
        <button onClick={onOdbij}
          className={klaseDugmeta({ varijanta: "opasno", velicina: "md" }) + " flex-1"}>
          {t("krug_odbij")}
        </button>
      </div>}
    </div>
  );
}
