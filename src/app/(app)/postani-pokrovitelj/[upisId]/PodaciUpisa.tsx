"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CIFARA_BROJA_FIRME } from "@/lib/drzava-davaoca-pravila";
import { MAX_IME_PREZIME } from "@/lib/identitet-pravila";
import MestoIAdresa, { saTackom, type MestoUnos } from "../MestoIAdresa";
import FaliUzDugme, { type OdgovorSaGreskama } from "../FaliUzDugme";
import type { UpisZaProfil } from "./UpisProfil";
import { klaseKartice } from "@/components/ui/Kartica";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";
import { useDijalog } from "@/components/ui/Dijalog";

/**
 * „Izmeni podatke“ i „Obriši upis“ na dnu strane firme (donacije čl. 18 st. 2 i 4; odluka
 * vlasnika 24.12.2026, br. 16).
 *
 * Kontakt i adresa na mapi menjaju se odmah; naziv i broj idu na ponovnu proveru Fondacije, a do
 * odluke važe ranije odobreni. PIB i BPG se ne menjaju (drugi PIB je drugi pokrovitelj), pa
 * stoje kao tekst. Logotip se menja na vrhu strane. Brisanje je jedno pitanje; uklanjanje sa
 * spiska pokrovitelja je u „Obrisani upisi“.
 */
export default function PodaciUpisa({ upis }: { upis: UpisZaProfil }) {
  const t = useTranslations("postaniPokrovitelj");
  const router = useRouter();
  const firma = upis.vrsta === "FIRMA";
  const srbija = upis.drzava === "RS";
  const pocetnoMesto: MestoUnos = {
    mesto: upis.mapaMesto ?? "",
    adresa: upis.mapaAdresa ?? "",
    tacka: upis.mapaLat != null && upis.mapaLng != null ? { lat: upis.mapaLat, lng: upis.mapaLng } : null,
  };
  const [otvoreno, setOtvoreno] = useState(false);
  const [f, setF] = useState({
    naziv: upis.izmenaNaziv ?? upis.naziv,
    maticniBroj: upis.izmenaMaticniBroj ?? upis.maticniBroj ?? "",
    kontaktEmail: upis.kontaktEmail ?? "",
    kontaktTelefon: upis.kontaktTelefon ?? "",
    imePrezime: "",
  });
  const [mesto, setMesto] = useState(pocetnoMesto);
  const [mestoMenjano, setMestoMenjano] = useState(false);
  const [radi, setRadi] = useState(false);
  const [odgovor, setOdgovor] = useState<OdgovorSaGreskama | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);
  const { dijalog, potvrdi, obavesti } = useDijalog();
  const greske = odgovor?.polja ?? {};
  const postavi = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    setOdgovor(null);
  };

  async function sacuvaj(e: React.FormEvent) {
    e.preventDefault();
    if (radi) return;
    setRadi(true);
    setPoruka(null);
    const m = mestoMenjano ? await saTackom(mesto) : null;
    if (m) setMesto(m);
    const { imePrezime, maticniBroj, ...ostalo } = f;
    const r = await fetch(`/api/pokroviteljstvo/upis/${upis.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...ostalo,
        ...(firma ? { maticniBroj } : {}),
        ...(!upis.imePrezime && imePrezime.trim() ? { imePrezime } : {}),
        ...(m ? { mapaMesto: m.mesto, mapaAdresa: m.adresa, mapaLat: m.tacka?.lat, mapaLng: m.tacka?.lng } : {}),
      }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(false);
    if (!r?.ok) {
      setOdgovor(d ?? {});
      return;
    }
    const naProveru = upis.status === "ODOBREN" && (f.naziv.trim() !== upis.naziv || (firma && maticniBroj.trim() !== (upis.maticniBroj ?? "")));
    setPoruka(naProveru ? t("podaci_ceka_potvrdu") : t("podaci_sacuvano"));
    setOdgovor(null);
    setMestoMenjano(false);
    setOtvoreno(false);
    router.refresh();
  }

  async function obrisi() {
    if (!(await potvrdi({ poruka: t("brisanje_pitanje", { naziv: upis.naziv }), opasno: true, dugme: t("brisanje_potvrdi") }))) return;
    setRadi(true);
    const r = await fetch(`/api/pokroviteljstvo/upis/${upis.id}`, { method: "DELETE" }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setRadi(false);
    if (r?.ok) {
      router.push("/postani-pokrovitelj");
      router.refresh();
    } else await obavesti(d?.error ?? t("forma_greska_slanja"));
  }

  const nepromenljivo = (oznaka: string, vrednost: string | null) => (
    <div>
      <p className="mb-1.5 text-sm font-medium text-kolo-text">{oznaka}</p>
      <p className="py-2 text-sm text-kolo-text">{vrednost ?? "—"}</p>
    </div>
  );

  return (
    <section className="space-y-4 border-t border-kolo-border pt-4">
      {dijalog}
      {poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}
      {upis.izmenaOdbijenaRazlog && <Obavestenje vrsta="greska">{t("podaci_izmena_odbijena", { razlog: upis.izmenaOdbijenaRazlog })}</Obavestenje>}
      {otvoreno && (
        <form onSubmit={sacuvaj} noValidate className={`space-y-4 ${klaseKartice()}`}>
          <Polje oznaka={firma ? t("forma_naziv_label") : t("dobra_naziv_gazdinstva_label")} greska={greske.naziv}>
            <input value={f.naziv} onChange={postavi("naziv")} className={KLASE_UNOSA} />
          </Polje>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {firma ? (
              <>
                <Polje oznaka={t(srbija ? "forma_mb_label" : `forma_broj_firme_${upis.drzava}`)} greska={greske.maticniBroj}>
                  <input value={f.maticniBroj} onChange={postavi("maticniBroj")} inputMode="numeric" maxLength={upis.drzava === "RS" ? 8 : CIFARA_BROJA_FIRME[upis.drzava]} className={KLASE_UNOSA} />
                </Polje>
                {srbija && nepromenljivo(t("forma_pib_label"), upis.pib)}
              </>
            ) : nepromenljivo(t(srbija ? "dobra_bpg_label" : "dobra_broj_gazdinstva_label"), upis.bpg)}
          </div>
          <MestoIAdresa
            vrednost={mesto}
            onChange={(m) => { setMesto(m); setMestoMenjano(true); setOdgovor(null); }}
            oznakaAdrese={t("upis_mapa_adresa_label")}
            greske={{ mesto: greske.mapaMesto, adresa: greske.mapaAdresa }}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {!upis.imePrezime && (
              <Polje oznaka={t("dobra_podnosilac_label")} greska={greske.imePrezime}>
                <input value={f.imePrezime} onChange={postavi("imePrezime")} maxLength={MAX_IME_PREZIME} autoComplete="name" className={KLASE_UNOSA} />
              </Polje>
            )}
            <Polje oznaka={t("upis_kontakt_email_label")} greska={greske.kontaktEmail}>
              <input type="email" value={f.kontaktEmail} onChange={postavi("kontaktEmail")} className={KLASE_UNOSA} />
            </Polje>
            <Polje oznaka={t("upis_kontakt_telefon_label")} greska={greske.kontaktTelefon}>
              <input type="tel" value={f.kontaktTelefon} onChange={postavi("kontaktTelefon")} className={KLASE_UNOSA} />
            </Polje>
          </div>
          <FaliUzDugme odgovor={odgovor} />
          <Dugme type="submit" disabled={radi}>{t("podaci_sacuvaj")}</Dugme>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        <Dugme varijanta="sekundarno" onClick={() => { setPoruka(null); setOtvoreno(!otvoreno); }}>{t("podaci_izmeni")}</Dugme>
        <Dugme varijanta="tiho" className="text-kolo-danger" onClick={obrisi} disabled={radi}>{t("brisanje_dugme")}</Dugme>
      </div>
    </section>
  );
}
