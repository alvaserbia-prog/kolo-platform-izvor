"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import Pseudonim from "@/components/Pseudonim";
import AdminLogotip from "./AdminLogotip";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Lampica from "@/components/ui/Lampica";
import type { CekanjePokrovitelja } from "@/lib/admin-cekanje";
import dynamic from "next/dynamic";
import type { PokroviteljItem } from "./admin-tipovi";

const PokroviteljPrijaveTab = dynamic(() => import("./PokroviteljPrijaveTab"), { ssr: false });
const PokroviteljstvoDobraTab = dynamic(() => import("./PokroviteljstvoDobraTab"), { ssr: false });
const PokroviteljUpisiTab = dynamic(() => import("./PokroviteljUpisiTab"), { ssr: false });
const PokroviteljPripremaTab = dynamic(() => import("./PokroviteljPripremaTab"), { ssr: false });
const StipsTab = dynamic(() => import("./StipsTab"), { ssr: false });
const PokroviteljPartnerstvoTab = dynamic(() => import("./PokroviteljPartnerstvoTab"), { ssr: false });

export default function AdminPokroviteljiTab({
  pokrovitelji,
  cekanje,
  verifikovaniKorisnici,
  superadmin,
  onDone,
}: {
  pokrovitelji: PokroviteljItem[];
  /** Priprema upisa i prijave (donacije čl. 16 st. 6) i STIPS cena (čl. 29 st. 1) — samo superadmin. */
  superadmin: boolean;
  /** Žuti krug po pod-tabu: upisi (i izmene), prijave, dobra — isti račun kao zbir na tabu. */
  cekanje: CekanjePokrovitelja;
  verifikovaniKorisnici: { id: string; pseudonim: string }[];
  onDone: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("admin");
  // Otvara se pod-tab u kome nešto čeka radnju — inače potvrda prijave ostaje skrivena
  // iza podrazumevanih „Upisa" (prijava vlasnika, 01.11.2026).
  const [subTab, setSubTab] = useState<"upisi" | "lista" | "prijave" | "dobra" | "partnerstvo" | "priprema" | "stips" | "novi">(() =>
    cekanje.upisi + cekanje.izmene > 0 ? "upisi" : cekanje.prijave > 0 ? "prijave" : cekanje.dobra > 0 ? "dobra" : cekanje.partnerstvo > 0 ? "partnerstvo" : "upisi",
  );
  const [loading, setLoading] = useState(false);
  const [poruka, setPoruka] = useState<{ text: string; ok: boolean } | null>(null);

  // Forma — novi pokrovitelj
  const [noviNaziv, setNoviNaziv] = useState("");
  const [noviPib, setNoviPib] = useState("");
  const [noviAdresa, setNoviAdresa] = useState("");
  const [noviEmail, setNoviEmail] = useState("");
  const [noviTelefon, setNoviTelefon] = useState("");
  const [noviVlasnikId, setNoviVlasnikId] = useState("");


  async function kreirajPokrovitelja() {
    if (!noviNaziv.trim() || !noviPib.trim() || !noviVlasnikId) {
      setPoruka({ text: t("pokrovitelji_obavezna_polja"), ok: false });
      return;
    }
    setLoading(true);
    setPoruka(null);
    const res = await fetch("/api/admin/pokrovitelji", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        naziv: noviNaziv.trim(),
        pib: noviPib.trim(),
        adresa: noviAdresa.trim() || undefined,
        kontaktEmail: noviEmail.trim() || undefined,
        kontaktTelefon: noviTelefon.trim() || undefined,
        vlasnikId: noviVlasnikId,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (res.ok) {
      setPoruka({ text: t("pokrovitelji_kreiran_msg"), ok: true });
      setNoviNaziv(""); setNoviPib(""); setNoviAdresa(""); setNoviEmail(""); setNoviTelefon(""); setNoviVlasnikId("");
      setTimeout(() => { onDone(); setSubTab("lista"); }, 1200);
    } else {
      setPoruka({ text: data.error ?? t("greska_generalna"), ok: false });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* Pod-tab „doprinos" (ručni upis novčanog doprinosa) je ukinut setom 5.0: novčano
            pokroviteljstvo ide samo kroz prijavu, a POEN podnosiocu (donacije čl. 19–20, 23). */}
        {(["upisi", "lista", "prijave", "dobra", "partnerstvo", ...(superadmin ? (["priprema"] as const) : []), "stips", "novi"] as const).map((s) => (
          <button
            key={s}
            onClick={() => { setSubTab(s); setPoruka(null); }}
            aria-pressed={subTab === s}
            className={`min-h-9 px-3 rounded-kontrola text-sm font-medium transition-colors ${
              subTab === s ? "bg-kolo-green-700 text-white" : "bg-kolo-bg text-kolo-muted hover:bg-kolo-border"
            }`}
          >
            {s === "upisi" ? t("pokrovitelji_tab_upisi") : s === "lista" ? t("pokrovitelji_tab_lista", { count: pokrovitelji.length }) : s === "prijave" ? t("pokrovitelji_tab_prijave") : s === "dobra" ? t("pokrovitelji_tab_dobra") : s === "partnerstvo" ? t("pokrovitelji_tab_partnerstvo") : s === "priprema" ? t("pokrovitelji_tab_priprema") : s === "stips" ? t("pokrovitelji_tab_stips") : t("pokrovitelji_tab_novi")}
            <Lampica broj={s === "upisi" ? cekanje.upisi + cekanje.izmene : s === "prijave" ? cekanje.prijave : s === "dobra" ? cekanje.dobra : s === "partnerstvo" ? cekanje.partnerstvo : 0} />
          </button>
        ))}
      </div>

      {poruka && (
        <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.text}</Obavestenje>
      )}

      {/* Upis u evidenciju pokrovitelja (donacije čl. 16 i 18) — poređenje sa registrom. */}
      {subTab === "upisi" && <PokroviteljUpisiTab onDone={onDone} />}
      {subTab === "prijave" && <PokroviteljPrijaveTab onDone={onDone} />}
      {subTab === "dobra" && <PokroviteljstvoDobraTab onDone={onDone} superadmin={superadmin} />}
      {/* Partnerstvo (donacije Glava V, set 5.1.2) — odluke samo direktor. */}
      {subTab === "partnerstvo" && <PokroviteljPartnerstvoTab onDone={onDone} superadmin={superadmin} />}
      {/* Priprema upisa i prijave od strane Fondacije (donacije čl. 16 st. 6, set 5.1.2). */}
      {subTab === "priprema" && superadmin && <PokroviteljPripremaTab onDone={onDone} />}
      {/* STIPS bilteni i dominantne cene pijaca (donacije čl. 29 st. 1, set 5.1.3). */}
      {subTab === "stips" && <StipsTab />}

      {subTab === "lista" && (
        <div className="space-y-2">
          {pokrovitelji.length === 0 ? (
            <div className={klaseKartice({ padding: "nema" })}>
              <PraznoStanje naslov={t("pokrovitelji_nema")} />
            </div>
          ) : (
            pokrovitelji.map((p) => (
              <div key={p.id} className={`${klaseKartice({ padding: "nema" })} px-5 py-3 flex items-center justify-between gap-4`}>
                <div className="min-w-0">
                  <div className="font-medium text-kolo-text truncate">{p.naziv}</div>
                  <div className="text-xs text-kolo-muted mt-0.5">
                    {p.bpg
                      ? t.rich("pokrovitelji_bpg_vlasnik", { bpg: p.bpg, vlasnik: p.vlasnikPseudonim, ime: (c) => <Pseudonim>{c}</Pseudonim> })
                      : t.rich("pokrovitelji_pib_vlasnik", { pib: p.pib ?? "", vlasnik: p.vlasnikPseudonim, ime: (c) => <Pseudonim>{c}</Pseudonim> })}
                  </div>
                  <AdminLogotip izvor="POKROVITELJ" id={p.id} url={p.logoUrl} onUklonjen={onDone} />
                </div>
                <div className="shrink-0 text-right">
                  {/* Bez nivoa: nivoa nema (odluka vlasnika 18.12.2026, donacije čl. 22). */}
                  <div className="text-xs text-kolo-muted mt-0.5">
                    {p.rsdKumulativ.toLocaleString(intlTag(locale))} RSD · {p.brDoprinosa !== 1 ? t("pokrovitelji_doprinos_count_pl", { count: p.brDoprinosa }) : t("pokrovitelji_doprinos_count_sing", { count: p.brDoprinosa })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === "novi" && (
        <div className={`${klaseKartice()} space-y-4`}>
          <NaslovSekcije nivo={3}>{t("pokrovitelji_novi_naslov")}</NaslovSekcije>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="adm-pokrovitelji-naziv-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("pokrovitelji_naziv_label")}</label>
              <input id="adm-pokrovitelji-naziv-label" value={noviNaziv} onChange={(e) => setNoviNaziv(e.target.value)}
                className={KLASE_UNOSA}
                placeholder={t("pokrovitelji_naziv_placeholder")} />
            </div>
            <div>
              <label htmlFor="adm-pokrovitelji-pib-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("pokrovitelji_pib_label")}</label>
              <input id="adm-pokrovitelji-pib-label" value={noviPib} onChange={(e) => setNoviPib(e.target.value)}
                className={KLASE_UNOSA}
                placeholder={t("pokrovitelji_pib_placeholder")} />
            </div>
          </div>
          <div>
            <label htmlFor="adm-pokrovitelji-adresa-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("pokrovitelji_adresa_label")}</label>
            <input id="adm-pokrovitelji-adresa-label" value={noviAdresa} onChange={(e) => setNoviAdresa(e.target.value)}
              className={KLASE_UNOSA}
              placeholder={t("pokrovitelji_adresa_placeholder")} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="adm-pokrovitelji-email-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("pokrovitelji_email_label")}</label>
              <input id="adm-pokrovitelji-email-label" value={noviEmail} onChange={(e) => setNoviEmail(e.target.value)}
                className={KLASE_UNOSA}
                placeholder="kontakt@firma.rs" />
            </div>
            <div>
              <label htmlFor="adm-pokrovitelji-telefon-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("pokrovitelji_telefon_label")}</label>
              <input id="adm-pokrovitelji-telefon-label" value={noviTelefon} onChange={(e) => setNoviTelefon(e.target.value)}
                className={KLASE_UNOSA}
                placeholder="+381..." />
            </div>
          </div>
          <div>
            <label htmlFor="adm-pokrovitelji-vlasnik-label" className="block text-sm font-medium text-kolo-text mb-1.5">{t("pokrovitelji_vlasnik_label")}</label>
            <select id="adm-pokrovitelji-vlasnik-label" value={noviVlasnikId} onChange={(e) => setNoviVlasnikId(e.target.value)}
              className={KLASE_UNOSA}>
              <option value="">{t("pokrovitelji_vlasnik_placeholder")}</option>
              {verifikovaniKorisnici.map((k) => (
                <option key={k.id} value={k.id}>{k.pseudonim}</option>
              ))}
            </select>
          </div>
          <button
            onClick={kreirajPokrovitelja}
            disabled={loading}
            className={klaseDugmeta() + " w-full"}
          >
            {loading ? t("pokrovitelji_kreiranje") : t("pokrovitelji_kreiraj_btn")}
          </button>
        </div>
      )}

    </div>
  );
}
