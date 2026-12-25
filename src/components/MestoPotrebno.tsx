"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMePatch, ME_KEY } from "@/hooks/useMe";
import { razresiMesto } from "@/lib/naselje";
import LokacijaSearch from "@/components/LokacijaSearch";
import Polje from "@/components/ui/Polje";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";

/**
 * Zatečen nalog bez mesta upisuje ga pre daljeg rada (odluka vlasnika 25.12.2026; Uslovi čl. 9
 * st. 1). Prekrivač, ne preusmeravanje — razlog je u `PolitikaPristanak`. Montira ga `AppShell`,
 * a `/profil` je izuzet: preuzimanje podataka i gašenje naloga ostaju dostupni i bez mesta.
 */
export default function MestoPotrebno() {
  const t = useTranslations("mestoPotrebno");
  const tReg = useTranslations("registracija");
  const router = useRouter();
  const qc = useQueryClient();
  const patchMe = useMePatch();
  const [mesto, setMesto] = useState("");
  const [greska, setGreska] = useState("");
  const [cuva, setCuva] = useState(false);

  async function sacuvaj(e: React.FormEvent) {
    e.preventDefault();
    setGreska("");
    if (!razresiMesto(mesto)) { setGreska(tReg("greska_mesto")); return; }
    setCuva(true);
    try {
      const res = await fetch("/api/profil/lokacija", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: mesto.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setGreska(d.error ?? tReg("greska_mesto"));
        return;
      }
      patchMe({ mestoPotrebno: false });
      qc.invalidateQueries({ queryKey: ME_KEY });
      router.refresh();
    } catch {
      setGreska(tReg("greska_mesto"));
    } finally {
      setCuva(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-kolo-bg/95 backdrop-blur-sm flex items-start justify-center p-4 py-8 overscroll-contain">
      <form onSubmit={sacuvaj} noValidate className="bg-kolo-surface rounded-kartica border border-kolo-border p-5 sm:p-8 max-w-md w-full shadow-kartica space-y-4">
        <h1 className="kolo-naslov">{t("naslov")}</h1>
        <p className="text-sm text-kolo-text">{t("tekst")}</p>
        <Polje oznaka={`${tReg("mesto")} *`}>
          <LokacijaSearch vanSrbije value={mesto} onChange={setMesto} placeholder={tReg("mesto_primer")} />
        </Polje>
        {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
        <Dugme type="submit" disabled={cuva} velicina="lg" punaSirina>{cuva ? t("cuvanje") : t("sacuvaj")}</Dugme>
        <p className="text-xs text-center">
          <Link href="/profil" className="text-kolo-green-700 underline">{t("profil")}</Link>
        </p>
      </form>
    </div>
  );
}
