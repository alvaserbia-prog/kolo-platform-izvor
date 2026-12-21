"use client";

import { useState } from "react";
import { intlTag } from "@/lib/format";
import { useTranslations, useLocale } from "next-intl";
import { klaseKartice } from "@/components/ui/Kartica";
import { useDijalog } from "@/components/ui/Dijalog";
import Pseudonim from "@/components/Pseudonim";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import PraznoStanje from "@/components/ui/PraznoStanje";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import type { BlogObjavaAdmin } from "./admin-tipovi";

export default function VestiTab({ objave, onDone }: { objave: BlogObjavaAdmin[]; onDone: () => void }) {
  const locale = useLocale();
  const t = useTranslations("admin");
  const [editId, setEditId] = useState<string | null>(null);
  const [naslov, setNaslov] = useState("");
  const [sadrzaj, setSadrzaj] = useState("");
  const [datum, setDatum] = useState("");
  const [salje, setSalje] = useState(false);
  const [poruka, setPoruka] = useState<{ text: string; ok: boolean } | null>(null);
  const { dijalog, potvrdi, obavesti } = useDijalog();

  function resetForma() {
    setEditId(null);
    setNaslov("");
    setSadrzaj("");
    setDatum("");
    setPoruka(null);
  }

  function pocniIzmenu(o: BlogObjavaAdmin) {
    setEditId(o.id);
    setNaslov(o.title);
    setSadrzaj(o.content);
    setDatum(o.publishedAt.slice(0, 16));
    setPoruka(null);
  }

  async function sacuvaj(e: React.FormEvent) {
    e.preventDefault();
    if (!naslov.trim() || !sadrzaj.trim() || salje) return;
    setSalje(true);
    setPoruka(null);

    const url = editId ? `/api/admin/blog/${editId}` : "/api/admin/blog";
    const method = editId ? "PATCH" : "POST";
    const body: { title: string; content: string; publishedAt?: string } = {
      title: naslov.trim(),
      content: sadrzaj.trim(),
    };
    if (datum) body.publishedAt = new Date(datum).toISOString();

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setPoruka({ text: data.error ?? t("greska_generalna"), ok: false });
        return;
      }
      setPoruka({ text: editId ? t("vesti_izmenjena_msg") : t("vesti_sacuvana_msg"), ok: true });
      resetForma();
      setTimeout(onDone, 800);
    } catch {
      setPoruka({ text: t("vesti_mrezna_greska"), ok: false });
    } finally {
      setSalje(false);
    }
  }

  async function obrisi(id: string) {
    if (!(await potvrdi({ poruka: t("vesti_obrisi_confirm"), opasno: true, dugme: t("vesti_obrisi_btn") }))) return;
    const res = await fetch(`/api/admin/blog/${id}`, { method: "DELETE" });
    if (res.ok) {
      onDone();
    } else {
      const data = await res.json();
      await obavesti(data.error ?? t("greska_generalna"));
    }
  }

  return (
    <div className="space-y-5">
      {dijalog}
      {/* Forma */}
      <div className={klaseKartice()}>
        <div className="mb-3"><NaslovSekcije nivo={3}>
          {editId ? t("vesti_izmeni_objavu") : t("vesti_nova_objava")}
        </NaslovSekcije></div>
        <form onSubmit={sacuvaj} className="space-y-3">
          <input
            type="text"
            value={naslov}
            onChange={(e) => setNaslov(e.target.value)}
            placeholder={t("vesti_naslov_placeholder")} aria-label={t("vesti_naslov_placeholder")}
            maxLength={200}
            className={KLASE_UNOSA}
          />
          <textarea
            value={sadrzaj}
            onChange={(e) => setSadrzaj(e.target.value)}
            placeholder={t("vesti_sadrzaj_placeholder")} aria-label={t("vesti_sadrzaj_placeholder")}
            rows={8}
            maxLength={20000}
            className={KLASE_UNOSA + " resize-y"}
          />
          <div className="flex items-center gap-3 flex-wrap">
            <label className="text-sm font-medium text-kolo-text">
              {t("vesti_datum_label")}{" "}
              <input
                type="datetime-local"
                value={datum}
                onChange={(e) => setDatum(e.target.value)}
                className="ml-1 min-h-10 px-3 py-1 rounded-kontrola border border-kolo-border bg-kolo-surface text-sm font-normal outline-none focus:border-kolo-green-700"
              />
            </label>
            <span className="text-xs text-kolo-muted ml-auto">
              {t("vesti_znakovi", { count: sadrzaj.length })}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!naslov.trim() || !sadrzaj.trim() || salje}
              className={klaseDugmeta()}
            >
              {salje ? "..." : editId ? t("vesti_sacuvaj_izmene") : t("vesti_objavi")}
            </button>
            {editId && (
              <button
                type="button"
                onClick={resetForma}
                className={klaseDugmeta({ varijanta: "sekundarno", velicina: "md" })}
              >
                {t("vesti_otkazi")}
              </button>
            )}
          </div>
          {poruka && (
            <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.text}</Obavestenje>
          )}
        </form>
      </div>

      {/* Lista postojećih */}
      <div>
        <div className="mb-3"><NaslovSekcije nivo={3}>
          {t("vesti_postojece_naslov", { count: objave.length })}
        </NaslovSekcije></div>
        {objave.length === 0 ? (
          <div className={klaseKartice({ padding: "nema" })}>
            <PraznoStanje naslov={t("vesti_nema")} />
          </div>
        ) : (
          <div className="space-y-2">
            {objave.map((o) => (
              <div
                key={o.id}
                className={`${klaseKartice({ padding: "sm" })} flex items-start gap-4`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-kolo-text">{o.title}</p>
                  <p className="text-xs text-kolo-muted mt-0.5">
                    {new Date(o.publishedAt).toLocaleString(intlTag(locale), {
                      day: "2-digit", month: "2-digit", year: "numeric",
                      hour: "2-digit", minute: "2-digit",
                    })}{" "}
                    · <Pseudonim>{o.authorPseudonim}</Pseudonim>
                  </p>
                  <p className="text-xs text-kolo-muted mt-1 line-clamp-2">
                    {o.content.slice(0, 200)}
                    {o.content.length > 200 ? "…" : ""}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => pocniIzmenu(o)}
                    className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}
                  >
                    {t("vesti_izmeni_btn")}
                  </button>
                  <button
                    onClick={() => obrisi(o.id)}
                    className={klaseDugmeta({ varijanta: "opasno", velicina: "sm" })}
                  >
                    {t("vesti_obrisi_btn")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
