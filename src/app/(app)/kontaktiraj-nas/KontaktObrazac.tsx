"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import LokacijaSearch from "@/components/LokacijaSearch";
import SklopivaIzjava from "@/components/SklopivaIzjava";
import { StanjeNaSpisku } from "@/components/verifikacija/ZelimDaMeNekoNazove";
import { MAX_DOSTUPNOST, MAX_OPIS_ZAHTEVA, ispravanTelefon } from "@/lib/nov-clan-pravila";
import { procitajImePrezime } from "@/lib/identitet-pravila";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica, { klaseKartice } from "@/components/ui/Kartica";
import Polje, { KLASE_UNOSA } from "@/components/ui/Polje";

type Podaci = { imePrezime: string; mesto: string; opis: string; dostupnost: string; telefon: string };
type Greske = Partial<Record<keyof Podaci | "pristanak", string>>;

/**
 * Obrazac „Želim da me neko nazove" (dokaz stvarnosti čl. 8 i 9).
 * Pristanak se traži uz svako slanje, i uz izmenu: uz izmenjene podatke server
 * ponovo snima tekst pristanka (CLAUDE.md pravilo 11 — snimljeni tekst se ne
 * generiše pri čitanju), pa ekran kaže zašto se kućica ponovo označava.
 * Ime i prezime, mesto i broj telefona su obavezni za svaki osnov (set 4.8.4,
 * N4-M2) i ostaju uz nalog: ime u evidenciji identiteta (jednom upisano se ovde ne
 * menja), mesto i broj na profilu. Opis je obavezan samo za osnov ZAHTEV, a
 * dostupnost za ZAHTEV i POTVRDA.
 *
 * Ko je već na spisku prvo vidi karticu stanja (od kada je na spisku i do kada ga
 * zovu — `StanjeNaSpisku`, rok iz pravila); obrazac ostaje sklopljen dok ne klikne
 * „Izmeni podatke". 🔴 Podnosiocu se ne javlja da je neko otvorio ime i broj
 * (odluka vlasnika) — kartica to ne pokazuje ni posredno.
 *
 * Provera na ekranu ide za sva polja odjednom, uz poruku ispod svakog; server i
 * dalje proverava sve (`proveriZahtev`) i njegova poruka se ispisuje ako odbije.
 */
export default function KontaktObrazac({
  osnov,
  pocetno,
  poslat: poslatPocetno,
  imeUpisano = false,
  naSpiskuOd = null,
  upisnikZrna = false,
  otvoriIzmenu = false,
  obavestenje,
}: {
  osnov: string;
  pocetno: Podaci;
  poslat: boolean;
  imeUpisano?: boolean;
  /** Kada je upis nastao (`ZahtevZaRazgovor.createdAt`); izmena ga ne pomera. */
  naSpiskuOd?: string | null;
  /** Upisnik ZRNA koji traži potvrdu — kraći rok (čl. 11 st. 2). */
  upisnikZrna?: boolean;
  /** `?izmena=1` sa Potvrda: obrazac otvoren odmah. */
  otvoriIzmenu?: boolean;
  /** Obavezno obaveštenje pre ulaska (čl. 9 st. 1) — stoji iznad obrasca. */
  obavestenje?: ReactNode;
}) {
  const t = useTranslations("kontakt");
  const tc = useTranslations("common");
  const router = useRouter();
  const [p, setP] = useState<Podaci>(pocetno);
  const [pristanak, setPristanak] = useState(false);
  const [poslat, setPoslat] = useState(poslatPocetno);
  const [od, setOd] = useState<string | null>(naSpiskuOd);
  const [prikaziFormu, setPrikaziFormu] = useState(!poslatPocetno || otvoriIzmenu);
  const [radi, setRadi] = useState(false);
  const [greske, setGreske] = useState<Greske>({});
  const [greska, setGreska] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);

  const zahtev = osnov === "ZAHTEV";
  // Zahtev radi potvrde (dokaz čl. 8 st. 4, 16 st. 2): obavezno je i kada si dostupan.
  const radiPotvrde = osnov === "POTVRDA";
  const opisObavezan = zahtev;
  const dostupnostObavezna = zahtev || radiPotvrde;

  /** Sva polja odjednom — ista pravila kao `proveriZahtev`, ali bez zaustavljanja na prvom. */
  function proveri(): Greske {
    const g: Greske = {};
    if (!imeUpisano && !procitajImePrezime(p.imePrezime).ok) g.imePrezime = t("greska_ime");
    if (!p.mesto.trim()) g.mesto = t("greska_mesto");
    if (opisObavezan && !p.opis.trim()) g.opis = t("greska_opis");
    if (dostupnostObavezna && !p.dostupnost.trim()) g.dostupnost = t("greska_dostupnost");
    if (!ispravanTelefon(p.telefon)) g.telefon = t("greska_telefon");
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
      body: JSON.stringify({ ...p, osnov, pristanak }),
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

  const oznaka = (kljuc: string, obavezno: boolean) =>
    obavezno ? (
      <>
        {t(kljuc)} <span aria-hidden="true" className="text-kolo-danger">*</span>
      </>
    ) : (
      `${t(kljuc)} (${t("neobavezno")})`
    );
  const polje = KLASE_UNOSA;
  /** Izmena polja skida njegovu poruku o grešci; ostale ostaju do sledećeg slanja. */
  function postavi<K extends keyof Podaci>(kljuc: K, vrednost: Podaci[K]) {
    setP((pre) => ({ ...pre, [kljuc]: vrednost }));
    if (greske[kljuc]) setGreske((pre) => ({ ...pre, [kljuc]: undefined }));
  }

  return (
    <div className="space-y-4">
      {poslat && (
        <Kartica className="space-y-3">
          {od && <StanjeNaSpisku od={od} radiPotvrde={radiPotvrde} upisnikZrna={upisnikZrna} />}
          {poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}
          <div className="flex flex-wrap gap-2">
            {!prikaziFormu && (
              <Dugme varijanta="sekundarno" onClick={() => { setPoruka(null); setPrikaziFormu(true); }} disabled={radi}>
                {t("izmeni_podatke")}
              </Dugme>
            )}
            <Dugme varijanta="sekundarno" onClick={povuci} disabled={radi}>
              {t("dugme_povuci")}
            </Dugme>
          </div>
          {!prikaziFormu && greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
        </Kartica>
      )}

      {!poslat && poruka && <Obavestenje vrsta="uspeh">{poruka}</Obavestenje>}

      {prikaziFormu && obavestenje}

      {prikaziFormu && (
        <form onSubmit={posalji} noValidate className={`space-y-4 ${klaseKartice()}`}>
          <p className="text-xs text-kolo-muted">{t("profil_napomena")}</p>
          <p className="text-xs text-kolo-muted">{t("obavezna_polja")}</p>
          <Polje
            oznaka={oznaka("ime_prezime", !imeUpisano)}
            pomoc={imeUpisano ? t("ime_prezime_upisano") : t("ime_prezime_opis")}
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
              className={polje}
            />
          </Polje>
          <Polje oznaka={oznaka("mesto", true)} greska={greske.mesto}>
            <LokacijaSearch id="polje-kontaktirajn-1" value={p.mesto} onChange={(mesto) => postavi("mesto", mesto)} placeholder={t("mesto_placeholder")} />
          </Polje>
          <Polje oznaka={oznaka("opis", opisObavezan)} greska={greske.opis}>
            <textarea
              id="kontakt-opis"
              value={p.opis}
              onChange={(e) => postavi("opis", e.target.value)}
              maxLength={MAX_OPIS_ZAHTEVA}
              rows={3}
              placeholder={t("opis_placeholder")}
              aria-required={opisObavezan}
              className={polje}
            />
          </Polje>
          <Polje oznaka={oznaka("dostupnost", dostupnostObavezna)} greska={greske.dostupnost}>
            <input
              id="kontakt-dostupnost"
              value={p.dostupnost}
              onChange={(e) => postavi("dostupnost", e.target.value)}
              maxLength={MAX_DOSTUPNOST}
              placeholder={t("dostupnost_placeholder")}
              aria-required={dostupnostObavezna}
              className={polje}
            />
          </Polje>
          <Polje oznaka={oznaka("telefon", true)} pomoc={t("telefon_opis")} greska={greske.telefon}>
            <input
              id="kontakt-telefon"
              type="tel"
              inputMode="tel"
              value={p.telefon}
              onChange={(e) => postavi("telefon", e.target.value)}
              placeholder="06x xxx xxxx"
              aria-required
              className={polje}
            />
          </Polje>
          {/* Pun tekst pristanka je isti kao do sada — samo se sklapa (kao kod
              gazdinstva i vaučera); kućica je odmah vidljiva. */}
          <div className="space-y-1">
            <SklopivaIzjava
              naslov={radiPotvrde ? t("pristanak_potvrda_naslov") : t("pristanak_naslov")}
              tekst={radiPotvrde ? t("pristanak_potvrda") : t("pristanak")}
              oznaceno={pristanak}
              onOznaci={(v) => { setPristanak(v); if (v) setGreske((pre) => ({ ...pre, pristanak: undefined })); }}
              otvoriLabela={t("pristanak_prikazi")}
            />
            {poslat && <p className="text-xs text-kolo-muted">{t("pristanak_izmena")}</p>}
            {greske.pristanak && (
              <p role="alert" className="text-sm text-kolo-danger">{greske.pristanak}</p>
            )}
          </div>
          {Object.values(greske).some(Boolean) && <Obavestenje vrsta="greska">{t("greska_polja")}</Obavestenje>}
          {greska && <Obavestenje vrsta="greska">{greska}</Obavestenje>}
          <div className="flex flex-wrap gap-2">
            <Dugme type="submit" disabled={radi}>
              {radi ? "..." : poslat ? t("dugme_izmeni") : t("dugme_posalji")}
            </Dugme>
            {poslat && (
              <Dugme
                varijanta="sekundarno"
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
