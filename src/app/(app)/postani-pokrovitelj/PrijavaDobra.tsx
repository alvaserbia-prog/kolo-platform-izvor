"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { intlTag } from "@/lib/format";
import {
  MIN_VREDNOST_UGOVORA_RSD,
  MAX_VREDNOST_PRVOG_UGOVORA_RSD,
  PREKID_MIN_VREDNOST_RSD,
  PREKID_MAX_CENA_RSD,
  brojVauceraUPrekidu,
  obimPoStatusu,
  vrednostUgovora,
} from "@/lib/pokroviteljstvo-dobrima-pravila";
import { VALUTA_DAVAOCA, uDinare, type DrzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import MestaPredajePolja from "./MestaPredajePolja";
import { saTackom, type MestoUnos } from "./MestoIAdresa";
import PotpisUgovora from "./PotpisUgovora";
import FaliUzDugme, { type OdgovorSaGreskama } from "./FaliUzDugme";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Dugme from "@/components/ui/Dugme";
import { klaseKartice } from "@/components/ui/Kartica";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";

/**
 * „Novi vaučer“ (Pravilnik o pokroviteljstvu i donacijama čl. 28; odluke vlasnika 24.12.2026):
 * šta se dobija za jedan vaučer, koliko vaučera i cena iz cenovnika. Predaja polazi od adrese iz
 * upisa. „Pregledaj i potpiši“ snima nacrt i otvara sažetak sa dugmetom „Potpiši“; „Izmeni“
 * vraća na obrazac, a novo slanje zamenjuje nacrt.
 *
 * 🔴 Na obrascu se ne pominje POEN: vrednost je dinarska, a broj POEN-a se iz nje ne izvodi pred
 * davaocem.
 *
 * Davalac koji je u registru privremeno prekinuo delatnost (`uPrekidu`, čl. 29 st. 6) ne bira
 * broj vaučera — izvodi se iz cene (`brojVauceraUPrekidu`). Isto pravilo proverava server.
 */
export default function PrijavaDobra({
  upisId,
  naziv,
  predaja,
  uPrekidu = false,
  prviUgovor,
  drzava = "RS",
  onPotpisano,
}: {
  upisId: string;
  naziv: string;
  /** Mesto, adresa i tačka iz upisa. */
  predaja: MestoUnos;
  uPrekidu?: boolean;
  /** Pokrovitelj još nema zaključen ugovor — vrednost najviše 40.000 dinara (čl. 29 st. 3). */
  prviUgovor: boolean;
  /** Država registra pokrovitelja: cena se upisuje u njenoj valuti, a vrednost je u dinarima. */
  drzava?: DrzavaDavaoca;
  onPotpisano: (cekaFondaciju: boolean) => void;
}) {
  const t = useTranslations("postaniPokrovitelj");
  const locale = useLocale();
  const [f, setF] = useState({ opis: "", brojVaucera: "", cenaPoJedinici: "" });
  const [mesta, setMesta] = useState<MestoUnos[]>([predaja]);
  const [radi, setRadi] = useState(false);
  const [odgovor, setOdgovor] = useState<OdgovorSaGreskama | null>(null);
  const [nacrt, setNacrt] = useState<{ id: string; ugovorTekst: string } | null>(null);
  const greske = odgovor?.polja ?? {};

  const skloni = (jePolje: (k: string) => boolean) =>
    setOdgovor((o) => {
      if (!o?.polja) return null;
      const ostale = Object.fromEntries(Object.entries(o.polja).filter(([k]) => !jePolje(k)));
      return Object.keys(ostale).length > 0 ? { polja: ostale } : null;
    });
  const postavi = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    skloni((x) => x === k);
  };

  const valuta = VALUTA_DAVAOCA[drzava];
  const cena = uDinare(Number(f.cenaPoJedinici) || 0, valuta);
  const broj = uPrekidu ? (brojVauceraUPrekidu(cena) ?? 0) : Number(f.brojVaucera) || 0;
  const vrednost = vrednostUgovora(broj, cena);
  const uGranicama = obimPoStatusu(uPrekidu ? "PRIVREMENI_PREKID" : null, broj, cena, prviUgovor).ok;
  const iznos = (n: number) => n.toLocaleString(intlTag(locale));

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    if (radi) return;
    setRadi(true);
    const saTackama = await Promise.all(mesta.map(saTackom));
    setMesta(saTackama);
    const r = await fetch("/api/pokroviteljstvo/dobra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upisId, ...f, brojVaucera: uPrekidu ? String(broj) : f.brojVaucera, mesta: saTackama }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(false);
    if (r?.ok) {
      setOdgovor(null);
      setNacrt({ id: d.id, ugovorTekst: d.ugovorTekst });
    } else setOdgovor(d ?? {});
  }

  if (nacrt)
    return (
      <section className={klaseKartice()}>
        <PotpisUgovora
          vrsta="dobra"
          id={nacrt.id}
          naziv={naziv}
          ugovorTekst={nacrt.ugovorTekst}
          sazetak={[
            t("dobra_sazetak", { broj, opis: f.opis.trim(), cena: `${iznos(Number(f.cenaPoJedinici))} ${valuta.oznaka}`, vrednost: iznos(vrednost) }),
            ...mesta.map((m) => t("dobra_predaja", { adresa: m.adresa, mesto: m.mesto })),
            t("dobra_rok"),
          ]}
          onPotpisano={onPotpisano}
          onIzmeni={() => setNacrt(null)}
        />
      </section>
    );

  return (
    <form onSubmit={posalji} noValidate className={`space-y-4 ${klaseKartice()}`}>
      <NaslovSekcije>{t("dobra_naslov")}</NaslovSekcije>
      <Polje oznaka={t("dobra_opis_label")} greska={greske.opis}>
        <textarea value={f.opis} onChange={postavi("opis")} rows={2} maxLength={500} placeholder={t("dobra_opis_primer")} className={KLASE_UNOSA} />
      </Polje>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Polje
          oznaka={t("dobra_broj_label")}
          greska={greske.brojVaucera}
          pomoc={uPrekidu ? t("dobra_broj_prekid", { min: iznos(PREKID_MIN_VREDNOST_RSD), max: iznos(PREKID_MAX_CENA_RSD) }) : undefined}
        >
          {uPrekidu
            ? <input type="number" readOnly value={broj || ""} className={KLASE_UNOSA} />
            : <input type="number" inputMode="numeric" min={1} value={f.brojVaucera} onChange={postavi("brojVaucera")} className={KLASE_UNOSA} />}
        </Polje>
        <Polje
          oznaka={drzava === "RS" ? t("dobra_cena_label") : t("dobra_cena_label_valuta", { valuta: valuta.oznaka })}
          greska={greske.cenaPoJedinici}
          pomoc={drzava === "RS" ? undefined : t("dobra_cena_odnos", { valuta: valuta.oznaka, dinara: valuta.uDinarima })}
        >
          <input type="number" inputMode="decimal" min={0} step="0.01" value={f.cenaPoJedinici} onChange={postavi("cenaPoJedinici")} className={KLASE_UNOSA} />
        </Polje>
      </div>
      {vrednost > 0 && (
        <p className="text-sm text-kolo-text">
          <span className="font-semibold">{t("dobra_ukupno", { vrednost: iznos(vrednost) })}</span>
          {!uGranicama && !uPrekidu && (
            <span className="block text-kolo-danger">
              {vrednost < MIN_VREDNOST_UGOVORA_RSD
                ? t("dobra_vrednost_min", { min: iznos(MIN_VREDNOST_UGOVORA_RSD) })
                : t("dobra_vrednost_max", { max: iznos(MAX_VREDNOST_PRVOG_UGOVORA_RSD) })}
            </span>
          )}
        </p>
      )}
      <MestaPredajePolja
        mesta={mesta}
        onChange={(m) => { setMesta(m); skloni((k) => /^(mesto|adresa)\d/.test(k)); }}
        greske={greske}
      />
      <FaliUzDugme odgovor={odgovor} />
      <Dugme type="submit" velicina="lg" punaSirina disabled={radi}>
        {radi ? t("forma_saljem") : t("dobra_pregledaj")}
      </Dugme>
    </form>
  );
}
