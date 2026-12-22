"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { SVA_NASELJA, PONUDA_BIH, PONUDA_SRBIJE, MAX_MESTO_VAN_SRBIJE, goloIme, jeBeogradBezOpstine, jeNejasno, normalizujNaselje as normalizuj, opstinaMesta, oznakaMesta, razresiMestoVanSrbije, razresiNaselje, razresiNaseljeUEntitetu, razresiNaseljeUSrbiji } from "@/lib/naselje";
import { GRAD_BEOGRAD, OPSTINE_BEOGRADA } from "@/lib/beograd-pravila";
import { DRZAVE_SVETA } from "@/lib/drzave-sveta";
import { bezOznakeDrzave, drzavaSaSpiska, entitetMesta, mestoVanSrbije, type Entitet } from "@/lib/drzava-pravila";

type Izbor = "SRB" | Entitet | "DRUGA";

/** Države za izbor, redom po srpskoj abecedi (naziv se čuva u nazivu mesta, na srpskom). */
const DRZAVE = [...DRZAVE_SVETA].sort((a, b) => a.localeCompare(b, "sr-Latn"));

interface Props {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  /** Prosleđuje se polju, da ga `<label htmlFor>` (komponenta `Polje`) veže. */
  id?: string;
  "aria-describedby"?: string;
  /**
   * Grešku polja ispisuje roditelj (npr. `Polje` u obrascu oglasa). Tada se
   * sopstvena rečenica ne ispisuje, da ista greška ne stoji dvaput.
   */
  "aria-invalid"?: boolean;
  /**
   * Samo naselja u Srbiji — za polja u delovima sistema koji van Srbije još nisu
   * otvoreni (pokrovitelj, mesto predaje vaučera). Isti uslov proverava server.
   */
  samoSrbija?: boolean;
  /**
   * Kućica „Živim van Srbije” (Pravilnik čl. 53, set 5.2.9): država sa spiska, mesto
   * slobodnim tekstom, čuva se kao „Minhen (Nemačka)”. Samo za polja koja kažu gde lice
   * živi ili gde je oglas — server ih razrešava kroz `razresiMesto`. Ostala polja
   * (gazdinstvo, pokrovitelj, zadruga) traže naselje iz šifarnika.
   */
  vanSrbije?: boolean;
  /** Tekst kućice; podrazumevano „Živim van Srbije”. */
  oznakaVanSrbije?: string;
  /** Izabran deo BiH: nude se i upisuju samo mesta iz njega. */
  entitet?: Entitet;
}

/** Ceo naziv mesta za prikaz u polju; slobodan i nejasan (zatečen) zapis ostaje kakav jeste. */
function uPolju(v: string): string {
  return v && POZNATA.has(v) && !jeNejasno(v) ? oznakaMesta(v) : v;
}
const POZNATA = new Set(SVA_NASELJA);

/**
 * Predlozi za uneti tekst: prvo SVA mesta baš tog imena (da se vidi svaka „Lukavica”),
 * pa do ukupno deset onih koja počinju unetim tekstom ili ga sadrže.
 */
function predlozi(unos: string, samoSrbija: boolean, entitet?: Entitet): string[] {
  const q = normalizuj(unos.trim());
  const izvor = entitet ? PONUDA_BIH.filter((n) => entitetMesta(n) === entitet) : samoSrbija ? PONUDA_SRBIJE : [...PONUDA_SRBIJE, ...PONUDA_BIH];
  // Beograd je krovno mesto (`beograd-pravila.ts`): ko kuca „Beograd” dobija opštine, a
  // ispod njih ostala mesta sa istim početkom („beo” → i Beočin).
  const opstine = !entitet && q.length >= 3 && normalizuj(GRAD_BEOGRAD).startsWith(q) ? OPSTINE_BEOGRADA : [];
  const isti: string[] = [];
  const pocinju: string[] = [];
  const sadrze: string[] = [];
  for (const n of izvor) {
    if (n === GRAD_BEOGRAD || opstine.includes(n)) continue;
    const k = normalizuj(n);
    if (normalizuj(goloIme(n)) === q) isti.push(n);
    else if (k.startsWith(q) || (q.includes("(") && normalizuj(oznakaMesta(n)).startsWith(q))) pocinju.push(n);
    else if (k.includes(q)) sadrze.push(n);
  }
  // Isti naziv dvaput (stari zapis bez opštine) nudi se jednom, i to sa opštinom.
  const videno = new Set<string>();
  const jednom = (n: string) => {
    const oznaka = normalizuj(oznakaMesta(n));
    if (videno.has(oznaka)) return false;
    videno.add(oznaka);
    return true;
  };
  const saOpstinom = isti.filter((n) => opstinaMesta(n));
  const istiZaPrikaz = (saOpstinom.length > 0 ? saOpstinom : isti).filter(jednom);
  if (opstine.length > 0) return [...opstine, ...[...istiZaPrikaz, ...pocinju.filter(jednom)]];
  const ostali = [...pocinju, ...sadrze].filter(jednom);
  return [...istiZaPrikaz, ...ostali.slice(0, Math.max(0, 10 - istiZaPrikaz.length))];
}

export default function LokacijaSearch(props: Props) {
  const { value, vanSrbije = false } = props;
  const tc = useTranslations("common");
  // Izbor države umesto kućice „Živim van Srbije" (131, 168; odluka vlasnika 20.12.2026):
  // Srbija je podrazumevana; Srbija i delovi BiH biraju mesto iz šifarnika (BiH po
  // entitetima, odluka vlasnika 22.12.2026), druga država ga upisuje.
  const pocetna = (v: string): Izbor => (drzavaSaSpiska(v) !== null ? "DRUGA" : entitetMesta(v) ?? "SRB");
  const [izbor, setIzbor] = useState<Izbor>(() => (vanSrbije ? pocetna(value) : "SRB"));
  // Mesto sa naloga ume da stigne posle prvog prikaza (profil ga učitava sa servera).
  // Ono što je poslalo samo polje ne menja državu: inače bi prvo otkucano slovo uz
  // izabranu BiH vratilo izbor na Srbiju.
  const izPolja = useRef(value);
  const javiIzPolja = (v: string) => {
    izPolja.current = v;
    props.onChange(v);
  };
  useEffect(() => {
    if (vanSrbije && value && value !== izPolja.current) setIzbor(pocetna(value));
  }, [vanSrbije, value]);
  if (!vanSrbije) return <IzborNaselja {...props} />;
  return (
    <div className={props.className}>
      <select
        aria-label={tc("drzava_zivim")}
        value={izbor}
        onChange={(e) => {
          setIzbor(e.target.value as Izbor);
          props.onChange("");
        }}
        className="mb-2 w-full min-h-11 px-3 py-2.5 rounded-kontrola border border-kolo-border bg-kolo-surface text-base text-kolo-text outline-none focus:border-kolo-green-600"
      >
        <option value="SRB">{tc("drzava_srbija")}</option>
        <option value="FBiH">{tc("drzava_fbih")}</option>
        <option value="RS">{tc("drzava_srpska")}</option>
        <option value="BD">{tc("drzava_brcko")}</option>
        <option value="DRUGA">{tc("drzava_druga")}</option>
      </select>
      {izbor === "DRUGA" ? (
        <MestoVanSrbije value={value} onChange={javiIzPolja} id={props.id} />
      ) : (
        <IzborNaselja key={izbor} {...props} onChange={javiIzPolja} entitet={izbor === "SRB" ? undefined : izbor} className="" />
      )}
      {izbor !== "SRB" && (
        <p className="mt-1 text-xs text-kolo-muted">{izbor === "DRUGA" ? tc("van_srbije_napomena") : tc("van_srbije_bih")}</p>
      )}
    </div>
  );
}

/** Država sa spiska i mesto slobodnim tekstom; roditelju se šalje gotov zapis ili „”. */
function MestoVanSrbije({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const tc = useTranslations("common");
  const pocetnaDrzava = drzavaSaSpiska(value) ?? "";
  const [drzava, setDrzava] = useState(pocetnaDrzava);
  const [mesto, setMesto] = useState(pocetnaDrzava ? bezOznakeDrzave(value) : "");
  const [greska, setGreska] = useState(false);

  function javi(noviMesto: string, novaDrzava: string) {
    const zapis = noviMesto.trim() && novaDrzava ? razresiMestoVanSrbije(mestoVanSrbije(noviMesto, novaDrzava)) : null;
    onChange(zapis ?? "");
    return zapis;
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <select
        aria-label={tc("drzava_label")}
        value={drzava}
        onChange={(e) => {
          setDrzava(e.target.value);
          if (javi(mesto, e.target.value) || !mesto.trim()) setGreska(false);
        }}
        className="w-full min-h-11 px-3 py-2.5 rounded-kontrola border border-kolo-border bg-kolo-surface text-base text-kolo-text outline-none focus:border-kolo-green-600"
      >
        <option value="">{tc("drzava_izaberi")}</option>
        {DRZAVE.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <input
        id={id}
        type="text"
        value={mesto}
        maxLength={MAX_MESTO_VAN_SRBIJE}
        aria-label={tc("mesto_van_srbije_label")}
        placeholder={tc("mesto_van_srbije_primer")}
        aria-invalid={greska}
        onChange={(e) => {
          setMesto(e.target.value);
          javi(e.target.value, drzava);
          setGreska(false);
        }}
        onBlur={() => setGreska(!!mesto.trim() && !javi(mesto, drzava))}
        className={`w-full min-h-11 px-4 py-2.5 rounded-kontrola border bg-kolo-surface text-base text-kolo-text outline-none placeholder:text-kolo-muted ${
          greska ? "border-kolo-danger focus:border-kolo-danger" : "border-kolo-border focus:border-kolo-green-600"
        }`}
      />
      {greska && (
        <p role="alert" className="sm:col-span-2 text-xs text-kolo-danger">
          {tc("mesto_van_srbije_greska")}
        </p>
      )}
    </div>
  );
}

/** Izbor jednog naselja iz šifarnika (Srbija, BiH). */
function IzborNaselja({ value, onChange, placeholder = "npr. Sombor", className = "", id, "aria-describedby": opisano, "aria-invalid": spoljnaGreska, samoSrbija = false, entitet }: Props) {
  const tc = useTranslations("common");
  const [query, setQuery] = useState(() => uPolju(value));
  const [sugestije, setSugestije] = useState<string[]>([]);
  const [showSugestije, setShowSugestije] = useState(false);
  const [aktivniIndex, setAktivniIndex] = useState(-1);
  // Zatečen goli naziv koji nose dva mesta: polje odmah traži izbor sa spiska.
  const [greska, setGreska] = useState(() => jeNejasno(value));
  // „Beograd” bez opštine: ista greška, ali sa sopstvenom rečenicom.
  const [beograd, setBeograd] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);

  // Vrednost poslata iz ovog polja ne prepisuje ono što korisnik kuca.
  const poslato = useRef(value);
  const javi = (v: string) => {
    poslato.current = v;
    onChange(v);
  };
  // Sync external value changes
  useEffect(() => {
    if (value === poslato.current) return;
    poslato.current = value;
    setQuery(uPolju(value));
    setGreska(jeNejasno(value));
  }, [value]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSugestije(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  /**
   * Unos se zaključuje na napuštanju polja: ono što pogađa naselje iz šifarnika
   * upisuje se u KANONSKOM obliku („stanisic" → „Stanišić", „Stanišić (Sombor)"
   * → „Stanišić"), a ono što ne pogađa nijedno naselje dobija vidljivu grešku.
   * Bez ovoga je polje bilo slobodan tekst — padajuća lista je samo predlagala.
   */
  function zakljuciUnos() {
    const s = query.trim();
    if (!s) {
      setGreska(false);
      if (value !== "") javi("");
      return;
    }
    // Polje koje već pokazuje sačuvano mesto ne razrešava se ponovo.
    if (POZNATA.has(value) && s === uPolju(value)) {
      setGreska(jeNejasno(value));
      return;
    }
    const naselje = entitet ? razresiNaseljeUEntitetu(s, entitet) : samoSrbija ? razresiNaseljeUSrbiji(s) : razresiNaselje(s);
    if (naselje && !jeNejasno(naselje)) {
      setGreska(false);
      setQuery(oznakaMesta(naselje));
      if (naselje !== value) javi(naselje);
    } else {
      // Vrednost se NE briše — čovek vidi šta je otkucao i može da ispravi;
      // isti uslov proverava i server, pa neispravno mesto ne može da se sačuva.
      setGreska(true);
      setBeograd(jeBeogradBezOpstine(s));
    }
  }

  function handleInput(val: string) {
    setQuery(val);
    // Enter šalje obrazac bez napuštanja polja: roditelj ne sme da dobije goli naziv
    // koji nose dva mesta, ni (uz izabranu BiH) mesto u Srbiji.
    const naselje = entitet ? razresiNaseljeUEntitetu(val, entitet) : razresiNaselje(val);
    javi(jeNejasno(naselje) ? "" : entitet ? (naselje ?? "") : val);
    setAktivniIndex(-1);
    setGreska(false);
    if (val.trim().length < 2) {
      setSugestije([]);
      setShowSugestije(false);
      return;
    }
    setSugestije(predlozi(val, samoSrbija, entitet));
    setShowSugestije(true);
  }

  function odaberi(naziv: string) {
    setQuery(oznakaMesta(naziv));
    javi(naziv);
    setSugestije([]);
    setShowSugestije(false);
    setAktivniIndex(-1);
    setGreska(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showSugestije || sugestije.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const novi = Math.min(aktivniIndex + 1, sugestije.length - 1);
      setAktivniIndex(novi);
      listaRef.current?.children[novi]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const novi = Math.max(aktivniIndex - 1, 0);
      setAktivniIndex(novi);
      listaRef.current?.children[novi]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      if (aktivniIndex >= 0 && aktivniIndex < sugestije.length) {
        e.preventDefault();
        odaberi(sugestije[aktivniIndex]);
      }
    } else if (e.key === "Escape") {
      setShowSugestije(false);
      setAktivniIndex(-1);
    }
  }

  return (
    <div className={`relative ${className}`} ref={wrapperRef}>
      <input
        id={id}
        aria-describedby={opisano}
        type="text"
        value={query}
        onChange={(e) => handleInput(e.target.value)}
        onFocus={() => {
          if (query.trim().length >= 2) {
            // Posle izbora fokus nudi sva mesta istog imena, da se lako zameni.
            setSugestije(predlozi(value && query === uPolju(value) ? goloIme(value) : query, samoSrbija, entitet));
            setShowSugestije(true);
          }
        }}
        onBlur={zakljuciUnos}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showSugestije && sugestije.length > 0}
        aria-invalid={greska || !!spoljnaGreska}
        // 16px (text-base): manji font tera iOS Safari da zumira ekran pri fokusu.
        className={`w-full min-h-11 px-4 py-2.5 rounded-kontrola border bg-kolo-surface text-base text-kolo-text outline-none transition-colors placeholder:text-kolo-muted ${
          spoljnaGreska ? "border-kolo-danger focus:border-kolo-danger"
            : greska ? "border-kolo-danger/30 focus:border-kolo-danger"
            : "border-kolo-border focus:border-kolo-green-600"
        }`}
      />
      {showSugestije && sugestije.length > 0 && (
        <ul ref={listaRef} className="absolute z-20 left-0 right-0 mt-1 bg-white border border-kolo-border rounded-xl shadow-lg overflow-y-auto max-h-60">
          {sugestije.map((naziv, i) => (
            <li key={naziv}>
              <button
                type="button"
                onMouseDown={() => odaberi(naziv)}
                onMouseEnter={() => setAktivniIndex(i)}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                  i === aktivniIndex
                    ? "bg-kolo-green-100 text-kolo-green-800"
                    : "text-kolo-muted hover:bg-kolo-green-50 hover:text-kolo-green-700"
                }`}
              >
                {oznakaMesta(naziv)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {greska && !spoljnaGreska && (
        <p role="alert" className="mt-1 text-xs text-kolo-danger">
          {beograd ? tc("beograd_opstina") : tc("mesto_iz_spiska")}
        </p>
      )}
      {/* Zatečeni „Beograd” sa naloga ili oglasa: poziv da se izabere opština. */}
      {!greska && value === GRAD_BEOGRAD && (
        <p className="mt-1 text-xs text-kolo-muted">{tc("beograd_opstina")}</p>
      )}
    </div>
  );
}
