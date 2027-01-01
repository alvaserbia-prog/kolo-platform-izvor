"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { DrzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import NovcanaPrijava from "../NovcanaPrijava";
import PrijavaDobra from "../PrijavaDobra";
import PrijavaPartnerstva from "../PrijavaPartnerstva";
import LogotipPolje from "../LogotipPolje";
import PartnerstvoUpisa, { type Partnerstvo } from "./PartnerstvoUpisa";
import UgovoriUpisa, { type PocetniUgovori } from "./UgovoriUpisa";
import PodaciUpisa from "./PodaciUpisa";
import ZaposleniUpisa from "./ZaposleniUpisa";
import Dugme from "@/components/ui/Dugme";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Obavestenje from "@/components/ui/Obavestenje";
import Stranica from "@/components/ui/Stranica";
import ZakljucanModul from "@/components/ui/ZakljucanModul";

export type UpisZaProfil = {
  id: string;
  vrsta: "FIRMA" | "GAZDINSTVO";
  drzava: DrzavaDavaoca;
  status: "NA_PROVERI" | "ODOBREN" | "ODBIJEN";
  naziv: string;
  logoUrl: string | null;
  maticniBroj: string | null;
  pib: string | null;
  bpg: string | null;
  imePrezime: string | null;
  kontaktEmail: string | null;
  kontaktTelefon: string | null;
  mapaMesto: string | null;
  mapaAdresa: string | null;
  mapaLat: number | null;
  mapaLng: number | null;
  odbijenoRazlog: string | null;
  izmenaNaziv: string | null;
  izmenaMaticniBroj: string | null;
  izmenaLogoUrl: string | null;
  izmenaNaProveri: boolean;
  izmenaOdbijenaRazlog: string | null;
  /** Status u registru koji je Fondacija zabeležila (čl. 18 st. 1, set 5.2.6); `null` = nije zabeležen. */
  statusURegistru: string | null;
};

type KodNespremnosti = "NIJE_ODOBREN" | "ZABRANA" | "NEPOTPUN" | "NIJE_U_KOLU" | "STATUS_REGISTRA" | "SAMO_DOBRA";

/**
 * Strana firme ili gazdinstva koji korisnik vodi — bez kartica i bez objašnjenja (odluka
 * vlasnika 24.12.2026, br. 16 i 17). `?novi=1` (iz poruke o odobrenju) otvara „Novi vaučer“.
 *
 * 🔴 „Novi vaučer“, novac i partnerstvo su dostupni samo iz odobrenog upisa i samo onome ko je u
 * Kolu; server ponovo proverava u svakoj ruti.
 */
export default function UpisProfil({
  upis,
  novac,
  dobra,
  partnerstvo,
  prviUgovor,
  pocetniUgovori,
  pocetnaPartnerstva,
}: {
  pocetniUgovori: PocetniUgovori;
  pocetnaPartnerstva: Partnerstvo[] | null;
  upis: UpisZaProfil;
  novac: KodNespremnosti | null;
  dobra: KodNespremnosti | null;
  /** Set 5.1.2 — prijava partnerstva (donacije čl. 38 st. 1). */
  partnerstvo: KodNespremnosti | null;
  /** Pokrovitelj još nema zaključen ugovor o dobrima (čl. 29 st. 3). */
  prviUgovor: boolean;
}) {
  const t = useTranslations("postaniPokrovitelj");
  const tv = useTranslations("vauceri");
  const router = useRouter();
  const sp = useSearchParams();
  const [panel, setPanel] = useState<"novac" | "dobra" | "partnerstvo" | null>(sp.get("novi") && !dobra ? "dobra" : null);
  const [osvezi, setOsvezi] = useState(0);
  const [poruka, setPoruka] = useState<{ tekst: string; ok: boolean } | null>(null);

  const STATUS: Record<UpisZaProfil["status"], string> = {
    NA_PROVERI: t("upis_status_na_proveri"),
    ODOBREN: t("upis_status_odobren"),
    ODBIJEN: t("upis_status_odbijen"),
  };
  const RAZLOG: Record<Exclude<KodNespremnosti, "NIJE_U_KOLU">, string> = {
    NIJE_ODOBREN: t("razlog_nije_odobren"),
    ZABRANA: t("razlog_zabrana"),
    NEPOTPUN: t("razlog_nepotpun"),
    STATUS_REGISTRA: t("razlog_status_registra"),
    SAMO_DOBRA: t("razlog_samo_dobra"),
  };

  function gotovo(tekst: string) {
    setPanel(null);
    setPoruka({ tekst, ok: true });
    setOsvezi((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
    router.refresh();
  }

  // Logotip stoji na vrhu i odatle ide na vaučere, mapu i spisak. Kod odobrenog upisa izmena
  // čeka proveru Fondacije (čl. 18 st. 2), a do odluke važi dosadašnji.
  async function sacuvajLogotip(url: string | null) {
    if (!url) return;
    const r = await fetch(`/api/pokroviteljstvo/upis/${upis.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logoUrl: url }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (r?.ok) setPoruka({ tekst: upis.status === "ODOBREN" ? t("podaci_ceka_potvrdu") : t("podaci_sacuvano"), ok: true });
    else setPoruka({ tekst: d?.error ?? t("forma_greska_slanja"), ok: false });
    router.refresh();
  }

  const veza = "min-h-10 font-medium text-kolo-green-700 underline disabled:text-kolo-muted disabled:no-underline";
  return (
    <Stranica>
      <LogotipPolje url={upis.izmenaLogoUrl ?? upis.logoUrl} onChange={(url) => void sacuvajLogotip(url)} />
      <NaslovStranice
        nazad={{ href: "/postani-pokrovitelj", oznaka: t("naslov") }}
        naslov={upis.naziv}
        opis={
          <>
            {upis.vrsta === "GAZDINSTVO" ? t("upis_vrsta_gazdinstvo") : t("upis_vrsta_firma")}
            {" · "}
            <span className={upis.status === "ODOBREN" ? "text-kolo-green-700 font-semibold" : upis.status === "ODBIJEN" ? "text-kolo-danger font-semibold" : "text-kolo-gold-700 font-semibold"}>
              {STATUS[upis.status]}
            </span>
            {upis.izmenaNaProveri && ` · ${t("upis_izmena_na_proveri")}`}
          </>
        }
      />
      {poruka && <Obavestenje vrsta={poruka.ok ? "uspeh" : "greska"}>{poruka.tekst}</Obavestenje>}
      {upis.status === "ODBIJEN" && upis.odbijenoRazlog && (
        <p className="text-sm text-kolo-danger">{t("odbijena_razlog")} {upis.odbijenoRazlog}</p>
      )}

      {dobra === "NIJE_U_KOLU" ? (
        <ZakljucanModul poruka={t("samo_u_kolu")} />
      ) : (
        <div className="space-y-2">
          <Dugme velicina="lg" onClick={() => { setPoruka(null); setPanel(panel === "dobra" ? null : "dobra"); }} disabled={!!dobra}>
            {t("doniraj_dobra")}
          </Dugme>
          {dobra && <p className="text-sm text-kolo-muted">{RAZLOG[dobra]}</p>}
          {upis.drzava === "RS" && !(novac && partnerstvo) && (
            <p className="text-sm text-kolo-muted">
              {t("drugi_nacini")}{" "}
              <button type="button" className={veza} disabled={!!novac} onClick={() => setPanel(panel === "novac" ? null : "novac")}>{t("drugi_nacini_novac")}</button>
              {" · "}
              <button type="button" className={veza} disabled={!!partnerstvo} onClick={() => setPanel(panel === "partnerstvo" ? null : "partnerstvo")}>{t("drugi_nacini_partnerstvo")}</button>
            </p>
          )}
        </div>
      )}

      {panel === "novac" && !novac && <NovcanaPrijava upisId={upis.id} naziv={upis.naziv} onPotpisano={() => gotovo(t("novac_potpisano"))} />}
      {panel === "partnerstvo" && !partnerstvo && <PrijavaPartnerstva upisId={upis.id} onPoslato={() => gotovo(t("partnerstvo_status_na_pregledu"))} />}
      {panel === "dobra" && !dobra && (
        <PrijavaDobra
          upisId={upis.id}
          naziv={upis.naziv}
          predaja={{
            mesto: upis.mapaMesto ?? "",
            adresa: upis.mapaAdresa ?? "",
            tacka: upis.mapaLat != null && upis.mapaLng != null ? { lat: upis.mapaLat, lng: upis.mapaLng } : null,
          }}
          drzava={upis.drzava}
          uPrekidu={upis.statusURegistru === "PRIVREMENI_PREKID"}
          prviUgovor={prviUgovor}
          onPotpisano={(ceka) => gotovo(ceka ? tv("potpisano_ceka_fondaciju") : tv("potpisano"))}
        />
      )}

      <UgovoriUpisa key={`u${osvezi}`} upisId={upis.id} naziv={upis.naziv} onPotpisano={gotovo} pocetni={osvezi === 0 ? pocetniUgovori : null} />
      {upis.drzava === "RS" && <PartnerstvoUpisa key={`p${osvezi}`} upisId={upis.id} pocetni={osvezi === 0 ? pocetnaPartnerstva : null} />}
      {upis.status === "ODOBREN" && <ZaposleniUpisa upisId={upis.id} />}
      <PodaciUpisa upis={upis} />
    </Stranica>
  );
}
