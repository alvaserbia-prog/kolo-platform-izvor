"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import LokacijaSearch from "@/components/LokacijaSearch";
import SklopivaIzjava from "@/components/SklopivaIzjava";
import { StanjeNaSpisku } from "@/components/verifikacija/ZelimDaMeNekoNazove";
import { DANI, TERMINI, UVEK_DOSTUPAN, procitajDostupnost, zapisiDostupnost, type Dostupnost } from "@/lib/dostupnost-pravila";
import { MAX_OPIS_ZAHTEVA, ispravanTelefon } from "@/lib/nov-clan-pravila";
import { procitajImePrezime } from "@/lib/identitet-pravila";
import { drzavaMesta } from "@/lib/drzava-pravila";
import Dugme from "@/components/ui/Dugme";
import Filter from "@/components/ui/Filter";
import PokaziKodDugme from "@/components/verifikacija/PokaziKodDugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica, { klaseKartice } from "@/components/ui/Kartica";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";

type Podaci = { imePrezime: string; mesto: string; opis: string; dostupnost: string; telefon: string };
type Greske = Partial<Record<keyof Podaci | "pristanak", string>>;

/**
 * Obrazac „Želim da me neko nazove" (dokaz stvarnosti čl. 8 i 9), sveden na
 * najosnovnije (odluke vlasnika 29.11.2026): polja sa kratkom pomoći (zašto ime, ko
 * vidi broj i mesto), kućica pristanka i dugme. Sklopljeno „Šta treba da znaš" je
 * ukinuto — ponavljalo je pristanak i plašilo; njegove tri stavke stoje uz polja i
 * kućicu, gde se pitanje javlja. Obavezna polja nose zvezdicu.
 *
 * 🔴 Obaveštenje pre ulaska (čl. 9 st. 1): ko zove i da vidi ime i broj kaže naslov
 * kućice; oznaka iz čl. 13 st. 2 i rečenica protiv prevare stoje u punom tekstu
 * pristanka, koji se otvara uz kućicu (odluka vlasnika 29.11.2026: vidljiva poruka je
 * sklonjena). Server beleži šta je prihvaćeno i verziju Politike, ne prikazan tekst
 * (set 5.3.2, O6; `zapisPristankaZahteva`). Pristanak se traži uz svako
 * slanje, i uz izmenu.
 *
 * Ime i prezime, mesto i broj telefona su obavezni za svaki osnov (set 4.8.4,
 * N4-M2), a vreme za poziv bira se dugmićima — ista pravila kao `proveriZahtev`,
 * koje i dalje proverava server.
 *
 * Ko je već na spisku prvo vidi karticu stanja (od kada je na spisku i do kada ga
 * zovu); obrazac ostaje sklopljen dok ne klikne „Izmeni podatke". 🔴 Podnosiocu se
 * ne javlja da je neko otvorio ime i broj (odluka vlasnika).
 */
export default function KontaktObrazac({
  osnov,
  pocetno,
  poslat: poslatPocetno,
  imeUpisano = false,
  naSpiskuOd = null,
  upisnikZrna = false,
  bezKoda: bezKodaPocetno = false,
  otvoriIzmenu = false,
}: {
  osnov: string;
  pocetno: Podaci;
  poslat: boolean;
  imeUpisano?: boolean;
  /** Kada je upis nastao (`ZahtevZaRazgovor.createdAt`); izmena ga ne pomera. */
  naSpiskuOd?: string | null;
  /** Upisnik ZRNA koji traži potvrdu — kraći rok (čl. 11 st. 2). */
  upisnikZrna?: boolean;
  /** Već je pristao na uvođenje posle razgovora, pa mu kod za poziv ne treba (čl. 15 st. 4). */
  bezKoda?: boolean;
  /** `?izmena=1` sa Potvrda: obrazac otvoren odmah. */
  otvoriIzmenu?: boolean;
}) {
  const t = useTranslations("kontakt");
  const tc = useTranslations("common");
  const router = useRouter();
  const [p, setP] = useState<Podaci>(pocetno);
  // Dugmići su unapred svi uključeni (odluka vlasnika 29.12.2026); zatečen slobodan
  // tekst se pri izmeni zamenjuje izborom.
  const [kada, setKada] = useState<Dostupnost>(() => procitajDostupnost(pocetno.dostupnost) ?? UVEK_DOSTUPAN);
  const [pristanak, setPristanak] = useState(false);
  const [bezKoda, setBezKoda] = useState(bezKodaPocetno);
  const [poslat, setPoslat] = useState(poslatPocetno);
  const [od, setOd] = useState<string | null>(naSpiskuOd);
  const [prikaziFormu, setPrikaziFormu] = useState(!poslatPocetno || otvoriIzmenu);
  const [radi, setRadi] = useState(false);
  const [greske, setGreske] = useState<Greske>({});
  const [greska, setGreska] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);

  // Zahtev radi potvrde (dokaz čl. 8 st. 4, 16 st. 2): zove čuvar Kola.
  const radiPotvrde = osnov === "POTVRDA";
  // Polje „Reci nešto o sebi" je neobavezno (165, 167; odluka vlasnika 20.12.2026).
  const opisObavezan = false;

  /** Sva polja odjednom — ista pravila kao `proveriZahtev`, ali bez zaustavljanja na prvom. */
  function proveri(): Greske {
    const g: Greske = {};
    if (!imeUpisano && !procitajImePrezime(p.imePrezime).ok) g.imePrezime = t("greska_ime");
    if (!p.mesto.trim()) g.mesto = t("greska_mesto");
    if (!ispravanTelefon(p.telefon)) g.telefon = t("greska_telefon");
    if (!zapisiDostupnost(kada)) g.dostupnost = t("greska_dostupnost");
    if (opisObavezan && !p.opis.trim()) g.opis = t("greska_opis");
    if (!pristanak) g.pristanak = t("fali_pristanak");
    return g;
  }

  async function posalji(e: React.FormEvent) {
    e.preventDefault();
    setGreska(null);
    setPoruka(null);
    // Dugme se ne gasi dok obrazac nije potpun — klik kaže šta fali, za sva polja.
    const g = proveri();
    setGreske(g);
    if (Object.keys(g).length > 0) return;
    setRadi(true);
    const r = await fetch("/api/zahtev-razgovor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...p, dostupnost: zapisiDostupnost(kada), osnov, pristanak }),
    }).catch(() => null);
    setRadi(false);
    if (!r || !r.ok) {
      setGreska((r ? (await r.json().catch(() => ({}))).error : null) ?? t("greska"));
      return;
    }
    const bioNaSpisku = poslat;
    setPoslat(true);
    if (!bioNaSpisku) setOd(new Date().toISOString());
    setPristanak(false);
    setBezKoda(!radiPotvrde);
    setPrikaziFormu(false);
    setPoruka(bioNaSpisku ? t("izmenjen") : radiPotvrde ? t("poslat_potvrda") : t("poslat"));
    router.refresh();
  }

  async function povuci() {
    setRadi(true);
    setGreska(null);
    const r = await fetch("/api/zahtev-razgovor", { method: "DELETE" }).catch(() => null);
    setRadi(false);
    if (!r || !r.ok) {
      setGreska(t("greska"));
      return;
    }
    setPoslat(false);
    setOd(null);
    setPrikaziFormu(true);
    setPoruka(t("povucen"));
    router.refresh();
  }

  /** Izmena polja skida njegovu poruku o grešci; ostale ostaju do sledećeg slanja. */
  function postavi<K extends keyof Podaci>(kljuc: K, vrednost: Podaci[K]) {
    setP((pre) => ({ ...pre, [kljuc]: vrednost }));
    if (greske[kljuc]) setGreske((pre) => ({ ...pre, [kljuc]: undefined }));
  }
  /** Uključuje ili isključuje jedan dugmić i skida poruku o grešci. */
  function prebaci<K extends keyof Dostupnost>(kljuc: K, v: Dostupnost[K][number]) {
    setKada((pre) => {
      const lista = pre[kljuc] as string[];
      return { ...pre, [kljuc]: lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v] };
    });
    if (greske.dostupnost) setGreske((pre) => ({ ...pre, dostupnost: undefined }));
  }
  const neobavezno = (obavezno: boolean) => (obavezno ? undefined : `(${t("neobavezno")})`);
  /** Oznaka obaveznog polja: zvezdica (ranije je greška stizala tek posle slanja). */
  const obavezno = (oznaka: string, jeste: boolean) => (jeste ? `${oznaka} *` : oznaka);

  return (
    <div className="space-y-4">
      {poslat && (
        <Kartica ton="zelena" className="space-y-3">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-kolo-green-700 text-white">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            <div className="min-w-0 space-y-1">
              {od && <StanjeNaSpisku od={od} radiPotvrde={radiPotvrde} upisnikZrna={upisnikZrna} />}
              {poruka && <p className="text-sm text-kolo-muted">{poruka}</p>}
              {/* Kod treba za potvrdu gosta Kola i onome ko je na spisak došao pre pristanka
                  na uvođenje posle razgovora (dokaz stvarnosti čl. 15 st. 4). */}
              {!bezKoda && (
                <>
                  <p className="text-sm text-kolo-text">{radiPotvrde ? t("kod_potvrda") : t("kod")}</p>
                  <PokaziKodDugme tekst={t("kod_dugme")} zaClanaBezPotvrde={radiPotvrde} className="mt-1" />
                </>
              )}
            </div>
          </div>
          {!prikaziFormu && (
            <div className="flex flex-wrap gap-2">
              <Dugme varijanta="sekundarno" velicina="sm" onClick={() => { setPoruka(null); setPrikaziFormu(true); }} disabled={radi}>
                {t("izmeni_podatke")}
              </Dugme>
              <Dugme varijanta="tiho" velicina="sm" onClick={povuci} disabled={radi}>
                {t("dugme_povuci")}
              </Dugme>
            </div>
          )}
          {!prikaziFormu && greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
        </Kartica>
      )}

      {!poslat && poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}

      {prikaziFormu && (
        <form onSubmit={posalji} noValidate className={`space-y-4 ${klaseKartice()}`}>
          <p className="text-xs text-kolo-muted">{t("obavezno_osim_poslednjeg")}</p>
          <Polje
            oznaka={obavezno(t("ime_prezime"), !imeUpisano)}
            // Jedna napomena za ime i broj stoji uz broj telefona (166).
            pomoc={imeUpisano ? t("ime_prezime_upisano") : undefined}
            greska={greske.imePrezime}
          >
            <input
              id="kontakt-ime"
              value={p.imePrezime}
              onChange={(e) => postavi("imePrezime", e.target.value)}
              readOnly={imeUpisano}
              maxLength={100}
              autoComplete="name"
              aria-required={!imeUpisano}
              className={`${KLASE_UNOSA} ${imeUpisano ? "bg-kolo-bg text-kolo-muted" : ""}`}
            />
          </Polje>
          <div className="grid gap-4 sm:grid-cols-2">
            <Polje oznaka={obavezno(t("mesto"), true)} greska={greske.mesto}>
              <LokacijaSearch vanSrbije id="polje-kontaktirajn-1" value={p.mesto} onChange={(mesto) => postavi("mesto", mesto)} placeholder={t("mesto_placeholder")} />
            </Polje>
            <Polje
              oznaka={obavezno(t("telefon"), true)}
              pomoc={
                drzavaMesta(p.mesto) === "RS" ? (
                  t("ime_i_broj_napomena")
                ) : (
                  // Van Srbije se zove Viberom ili WhatsAppom (odluka vlasnika 22.12.2026).
                  <>
                    <span className="block font-semibold text-kolo-text">{t("broj_inostranstvo")}</span>
                    <span className="block">{t("ime_i_broj_napomena")}</span>
                  </>
                )
              }
              greska={greske.telefon}
            >
              <input
                id="kontakt-telefon"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={p.telefon}
                onChange={(e) => postavi("telefon", e.target.value)}
                placeholder="06x xxx xxxx"
                aria-required
                className={KLASE_UNOSA}
              />
            </Polje>
          </div>
          <fieldset aria-describedby="kontakt-dostupnost-pomoc">
            <legend className="block text-sm font-medium text-kolo-text">{obavezno(t("dostupnost"), true)}</legend>
            <p id="kontakt-dostupnost-pomoc" className="mb-2 mt-0.5 text-sm text-kolo-muted">{t("dostupnost_pomoc")}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TERMINI.map((v) => (
                <Filter key={v} ukljucen={kada.termini.includes(v)} onClick={() => prebaci("termini", v)} className="justify-center">
                  <Kvacica vidljiva={kada.termini.includes(v)} />
                  {v} h
                </Filter>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {DANI.map((v) => (
                <Filter key={v} ukljucen={kada.dani.includes(v)} onClick={() => prebaci("dani", v)} className="justify-center">
                  <Kvacica vidljiva={kada.dani.includes(v)} />
                  {t(v === "vikendom" ? "vikendom" : "radnim_danima")}
                </Filter>
              ))}
            </div>
            {greske.dostupnost && <p role="alert" className="mt-1 text-sm text-kolo-danger">{greske.dostupnost}</p>}
          </fieldset>
          <Polje oznaka={obavezno(t("opis"), opisObavezan)} opciono={neobavezno(opisObavezan)} greska={greske.opis}>
            <textarea
              id="kontakt-opis"
              value={p.opis}
              onChange={(e) => postavi("opis", e.target.value)}
              maxLength={MAX_OPIS_ZAHTEVA}
              rows={4}
              placeholder={t("opis_placeholder")}
              aria-required={opisObavezan}
              className={KLASE_UNOSA}
            />
          </Polje>

          <div className="border-t border-kolo-border pt-4">
            <div className="space-y-1">
              <SklopivaIzjava
                naslov={radiPotvrde ? t("pristanak_potvrda_naslov") : t("pristanak_naslov")}
                tekst={radiPotvrde ? t("pristanak_potvrda") : t("pristanak")}
                oznaceno={pristanak}
                onOznaci={(v) => { setPristanak(v); if (v) setGreske((pre) => ({ ...pre, pristanak: undefined })); }}
                otvoriLabela={t("pristanak_prikazi")}
              />
              {greske.pristanak && (
                <p role="alert" className="ml-7 text-sm text-kolo-danger">{greske.pristanak}</p>
              )}
            </div>
          </div>

          {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Dugme type="submit" velicina="lg" disabled={radi} className="sm:flex-1">
              {radi ? "..." : poslat ? t("dugme_izmeni") : radiPotvrde ? t("naslov_potvrda") : t("dugme_posalji")}
            </Dugme>
            {poslat && (
              <Dugme
                varijanta="sekundarno"
                velicina="lg"
                onClick={() => { setGreske({}); setGreska(null); setPrikaziFormu(false); }}
                disabled={radi}
              >
                {tc("otkazi")}
              </Dugme>
            )}
          </div>
        </form>
      )}

    </div>
  );
}

/** Kvačica na uključenom dugmiću; mesto joj ostaje i kad je isključen, da se red ne pomera. */
function Kvacica({ vidljiva }: { vidljiva: boolean }) {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={vidljiva ? "" : "invisible"}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
