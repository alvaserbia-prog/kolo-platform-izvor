"use client";

/**
 * Pregled → „Šta koči razmenu“: oglašivači sa aktivnom ponudom koji ne dolaze 7 dana, da
 * im se Fondacija javi. Telefon je samo broj sa oglasa; ostalima se piše sa profila.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { KLASE_TABELE, KLASE_ZAGLAVLJA, KLASE_REDA, klaseTh, klaseTd } from "./tabela";
import { klaseKartice } from "@/components/ui/Kartica";
import Obavestenje from "@/components/ui/Obavestenje";
import Pseudonim from "@/components/Pseudonim";
import { profilHref } from "@/lib/profil-link";

interface Red {
  id: string;
  pseudonim: string;
  mesto: string | null;
  telefon: string | null;
  ponuda: number;
  poslednji: string | null;
  neprocitanih: number;
}

export default function OglasivaciSpisak() {
  const t = useTranslations("admin");
  const [spisak, setSpisak] = useState<Red[] | null>(null);
  const [greska, setGreska] = useState(false);

  useEffect(() => {
    let otkazano = false;
    fetch("/api/admin/oglasivaci")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d: { spisak: Red[] }) => { if (!otkazano) setSpisak(d.spisak); })
      .catch(() => { if (!otkazano) setGreska(true); });
    return () => { otkazano = true; };
  }, []);

  if (greska) return <Obavestenje vrsta="greska">{t("oglasivaci_greska")}</Obavestenje>;
  if (!spisak) return <p className="text-sm text-kolo-muted">{t("levak_ucitavanje")}</p>;
  if (spisak.length === 0) return <p className="text-sm text-kolo-muted">{t("oglasivaci_nema")}</p>;

  return (
    <div className="space-y-2">
      <p className="text-xs text-kolo-muted">{t("oglasivaci_opis")}</p>
      <div className={`${klaseKartice({ padding: "nema" })} overflow-x-auto`}>
        <table className={KLASE_TABELE}>
          <thead>
            <tr className={KLASE_ZAGLAVLJA}>
              <th className={klaseTh()}>{t("oglasivaci_ko")}</th>
              <th className={klaseTh()}>{t("oglasivaci_telefon")}</th>
              <th className={klaseTh("desno")}>{t("oglasivaci_poruke")}</th>
              <th className={klaseTh("desno")}>{t("oglasivaci_poslednji")}</th>
              <th className={klaseTh("desno")}>{t("oglasivaci_ponuda")}</th>
            </tr>
          </thead>
          <tbody>
            {spisak.map((r) => (
              <tr key={r.id} className={KLASE_REDA}>
                <td className={klaseTd()}>
                  <Link href={profilHref(r)} className="font-semibold text-kolo-green-700 hover:underline">
                    <Pseudonim>{r.pseudonim}</Pseudonim>
                  </Link>
                  {r.mesto && <span className="block text-xs text-kolo-muted">{r.mesto}</span>}
                </td>
                <td className={`${klaseTd()} whitespace-nowrap`}>
                  {r.telefon ? (
                    <a href={`tel:${r.telefon.replace(/[^+\d]/g, "")}`} className="text-kolo-green-700 hover:underline">{r.telefon}</a>
                  ) : "—"}
                </td>
                <td className={`${klaseTd("desno")} ${r.neprocitanih > 0 ? "font-semibold text-kolo-text" : "text-kolo-muted"}`}>
                  {r.neprocitanih}
                </td>
                <td className={`${klaseTd("desno")} whitespace-nowrap text-kolo-muted`}>
                  {r.poslednji ? new Date(r.poslednji).toLocaleDateString("sr-RS") : "—"}
                </td>
                <td className={`${klaseTd("desno")} text-kolo-muted`}>{r.ponuda}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
