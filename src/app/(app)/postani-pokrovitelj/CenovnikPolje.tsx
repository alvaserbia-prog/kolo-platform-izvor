"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { pripremiFajlove } from "@/lib/slika-upload";
import { DOKAZ_MAX_FAJLOVA } from "@/lib/pokroviteljstvo-dobrima-pravila";

/**
 * Izbor fotografija cenovnika (donacije čl. 28 st. 2 t. 4) — prijava dobara, prijava
 * partnerstva i priprema Fondacije.
 *
 * 🔴 Fotografija se smanjuje PRE slanja, kao na Pijaci: ruta prima najviše 2 MB po
 * fotografiji, a fotografija sa telefona je po pravilu veća; preko ~4,5 MB zahtev
 * odbija platforma, pa čovek dobija samo „Greška pri slanju“. Slanje čeka dok se
 * fotografije pripremaju (`onObrada`).
 */
export default function CenovnikPolje({
  onChange,
  onObrada,
  id,
}: {
  onChange: (fajlovi: File[]) => void;
  onObrada: (radi: boolean) => void;
  /** Daje ga `Polje`, radi veze sa oznakom. */
  id?: string;
}) {
  const t = useTranslations("pijaca");
  const [obrada, setObrada] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);

  async function izaberi(polje: HTMLInputElement) {
    const izabrane = Array.from(polje.files ?? []).slice(0, DOKAZ_MAX_FAJLOVA);
    setGreska(null);
    onChange([]);
    setObrada(true);
    onObrada(true);
    try {
      const { fajlovi, odbijeno } = await pripremiFajlove(izabrane);
      onChange(fajlovi);
      if (odbijeno) {
        setGreska(t("slika_format"));
        // Ime odbijenog fajla ne ostaje u polju kao da je priložen.
        if (fajlovi.length === 0) polje.value = "";
      }
    } finally {
      setObrada(false);
      onObrada(false);
    }
  }

  return (
    <>
      <input id={id} type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={obrada}
        onChange={(e) => void izaberi(e.currentTarget)} className="text-sm" />
      {obrada && <p className="text-xs text-kolo-muted">{t("slike_priprema")}</p>}
      {greska && <p className="text-xs text-kolo-danger">{greska}</p>}
    </>
  );
}
