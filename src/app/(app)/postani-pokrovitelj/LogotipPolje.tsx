"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import LogotipPokrovitelja from "@/components/LogotipPokrovitelja";
import { LOGOTIP_PRIHVATA, proveriLogotip } from "@/lib/logotip-pokrovitelja-pravila";
import { pripremiSliku } from "@/lib/slika-upload";

/**
 * Logotip firme ili gazdinstva (Pravilnik o pokroviteljstvu i donacijama čl. 16 st. 5, čl. 26
 * st. 2): uokvirena zona preko cele širine, posle izbora sličica i „Zameni“ (odluke vlasnika
 * 24.12.2026, br. 4 i 15). Nije obavezan. Slika se smanjuje pre slanja, kao na Pijaci; fajl odmah
 * ide na skladište, a pozivalac dobija samo vraćeni URL.
 */
export default function LogotipPolje({
  url,
  onChange,
}: {
  url: string | null;
  onChange: (url: string | null) => void;
}) {
  const t = useTranslations("postaniPokrovitelj");
  const unos = useRef<HTMLInputElement>(null);
  const [salje, setSalje] = useState(false);
  const [greska, setGreska] = useState("");

  async function izaberi(izabran: File | undefined) {
    setGreska("");
    if (!izabran) return;
    setSalje(true);
    try {
      const p = await pripremiSliku(izabran);
      if (!p.ok || !proveriLogotip({ tip: p.file.type, velicina: p.file.size }).ok) {
        setGreska(t("logotip_greska_fajl"));
        return;
      }
      const fd = new FormData();
      fd.append("logotip", p.file);
      const res = await fetch("/api/pokroviteljstvo/logotip", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (res.ok && typeof d.url === "string") onChange(d.url);
      else setGreska(d.error ?? t("logotip_greska_slanja"));
    } catch {
      setGreska(t("logotip_greska_slanja"));
    } finally {
      setSalje(false);
    }
  }

  return (
    <div>
      <input
        ref={unos}
        type="file"
        accept={LOGOTIP_PRIHVATA}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void izaberi(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={salje}
        onClick={() => unos.current?.click()}
        className="flex min-h-16 w-full items-center justify-center gap-3 rounded-kontrola border-2 border-dashed border-kolo-green-700 bg-kolo-surface px-4 py-3 text-sm font-semibold text-kolo-green-700 transition-colors hover:bg-kolo-green-100 disabled:opacity-60"
      >
        {url && <LogotipPokrovitelja url={url} velicina={48} />}
        {salje ? t("logotip_saljem") : url ? t("logotip_zameni") : t("logotip_dodaj")}
      </button>
      {!url && <p className="mt-1 text-sm text-kolo-muted">{t("logotip_napomena_upis")}</p>}
      {greska && <p role="alert" className="mt-1 text-sm text-kolo-danger">{greska}</p>}
    </div>
  );
}
