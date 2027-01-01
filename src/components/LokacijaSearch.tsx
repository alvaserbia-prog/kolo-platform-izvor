"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { SVA_NASELJA, PONUDA_SRBIJE, PONUDA_SVA, MAX_MESTO_VAN_SRBIJE, NEIZABRANO, goloIme, jeBeogradBezOpstine, jeNejasno, normalizujNaselje, opstinaMesta, oznakaMesta, razredMesta, razresiMestoVanSrbije } from "@/lib/naselje";
import { GRAD_BEOGRAD, OPSTINE_BEOGRADA } from "@/lib/beograd-pravila";
import { DRZAVE_SVETA } from "@/lib/drzave-sveta";
import { bezOznakeDrzave, drzavaSaSpiska, mestoVanSrbije } from "@/lib/drzava-pravila";

/**
 * Države za izbor, redom po srpskoj abecedi (naziv se čuva u nazivu mesta, na srpskom).
 * Crne Gore, Hrvatske i Slovenije nema: njihova mesta se biraju u glavnom polju, kao i mesta BiH.
 */
const SA_SIFARNIKOM = ["Crna Gora", "Hrvatska", "Slovenija"];
const DRZAVE = DRZAVE_SVETA.filter((d) => !SA_SIFARNIKOM.includes(d)).sort((a, b) => a.localeCompare(b, "sr-Latn"));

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
   * „Živim u drugoj državi” na dnu spiska (Pravilnik čl. 53, set 5.2.9): država sa spiska, mesto
   * slobodnim tekstom, čuva se kao „Minhen (Nemačka)”. Samo za polja koja kažu gde lice
   * živi ili gde je oglas — server ih razrešava kroz `razresiMesto`. Ostala polja
   * (gazdinstvo, pokrovitelj, zadruga) traže naselje iz šifarnika.
   */
  vanSrbije?: boolean;
  /** Tekst te stavke; podrazumevano „Živim u drugoj državi”. */
  oznakaVanSrbije?: string;
  /** Prelazak na upis druge države, sa već otkucanim mestom; postavlja ga omotač. */
  naDrugu?: (otkucano: string) => void;
}

/** Ceo naziv mesta za prikaz u polju; slobodan i nejasan (zatečen) zapis ostaje kakav jeste. */
function uPolju(v: string): string {
  if (v.startsWith(NEIZABRANO)) return v.slice(NEIZABRANO.length);
  return v && POZNATA.has(v) && !jeNejasno(v) ? oznakaMesta(v) : v;
}
const POZNATA = new Set(SVA_NASELJA);

/** Mesto upisano slobodnim tekstom uz državu sa spiska. Crna Gora, Hrvatska i Slovenija nisu: imaju šifarnik. */
function slobodanUnos(v: string): boolean {
  if (v.startsWith(NEIZABRANO)) return false;
  const drzava = drzavaSaSpiska(v);
  return drzava !== null && !SA_SIFARNIKOM.includes(drzava);
}

/** Za pretragu su crtica i razmak isto: „Herceg-Novi” nalazi „Herceg Novi”. */
const normalizuj = (s: string) => normalizujNaselje(s).replace(/-/g, " ");

/** Veća mesta gore (razred po broju stanovnika), a u istom razredu po abecedi. */
const poVelicini = (a: string, b: string) => razredMesta(b) - razredMesta(a) || a.localeCompare(b, "sr-Latn");

/**
 * Predlozi za uneti tekst: prvo SVA mesta baš tog imena (da se vidi svaka „Lukavica”),
 * pa do ukupno deset onih koja počinju unetim tekstom ili ga sadrže. U svakoj od tih
 * grupa veća mesta stoje iznad manjih (odluka vlasnika 22.12.2026).
 */
function predlozi(unos: string, samoSrbija: boolean): string[] {
  const q = normalizuj(unos.trim());
  const izvor = samoSrbija ? PONUDA_SRBIJE : PONUDA_SVA;
  // Beograd je krovno mesto (`beograd-pravila.ts`): ko kuca „Beograd” dobija opštine, a
  // ispod njih ostala mesta sa istim početkom („beo” → i Beočin).
  const opstine = q.length >= 3 && normalizuj(GRAD_BEOGRAD).startsWith(q) ? OPSTINE_BEOGRADA : [];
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
  const istiZaPrikaz = (saOpstinom.length > 0 ? saOpstinom : isti).sort(poVelicini).filter(jednom);
  pocinju.sort(poVelicini);
  sadrze.sort(poVelicini);
  if (opstine.length > 0) return [...opstine, ...[...istiZaPrikaz, ...pocinju.filter(jednom)]];
  const ostali = [...pocinju, ...sadrze].filter(jednom);
  return [...istiZaPrikaz, ...ostali.slice(0, Math.max(0, 10 - istiZaPrikaz.length))];
}

export default function LokacijaSearch(props: Props) {
  const { value, vanSrbije = false } = props;
  const tc = useTranslations("common");
  // Jedno polje (odluka vlasnika 22.12.2026): država se određuje iz izabranog mesta. Samo
  // ko živi van Srbije, BiH, Crne Gore, Hrvatske i Slovenije bira „Živim u drugoj državi” i upisuje mesto i državu.
  const [druga, setDruga] = useState(() => vanSrbije && slobodanUnos(value));
  const [otkucano, setOtkucano] = useState("");
  // Mesto sa naloga ume da stigne posle prvog prikaza (profil ga učitava sa servera).
  // Ono što je poslalo samo polje ne menja prikaz.
  const izPolja = useRef(value);
  const javiIzPolja = (v: string) => {
    izPolja.current = v;
    props.onChange(v);
  };
  useEffect(() => {
    if (vanSrbije && value && value !== izPolja.current) setDruga(slobodanUnos(value));
  }, [vanSrbije, value]);
  if (!vanSrbije) return <IzborNaselja {...props} />;
  const prebaci = (naDrugu: boolean, otkucano = "") => {
    setOtkucano(otkucano);
    setDruga(naDrugu);
    javiIzPolja("");
  };
  if (!druga) return <IzborNaselja {...props} onChange={javiIzPolja} naDrugu={(t) => prebaci(true, t)} />;
  return (
    <div className={props.className}>
      <MestoVanSrbije value={value} otkucano={otkucano} onChange={javiIzPolja} id={props.id} />
      <p className="mt-1 text-xs text-kolo-muted">{tc("van_srbije_napomena")}</p>
      <button type="button" onClick={() => prebaci(false)} className="mt-1 min-h-10 text-sm font-medium text-kolo-green-700 hover:underline">
        {tc("nazad_na_mesta")}
      </button>
    </div>
  );
}

/** Država sa spiska i mesto slobodnim tekstom; roditelju se šalje gotov zapis ili „”. */
function MestoVanSrbije({ value, otkucano, onChange, id }: { value: string; otkucano: string; onChange: (v: string) => void; id?: string }) {
  const tc = useTranslations("common");
  const pocetnaDrzava = drzavaSaSpiska(value) ?? "";
  const [drzava, setDrzava] = useState(pocetnaDrzava);
  const [mesto, setMesto] = useState(pocetnaDrzava ? bezOznakeDrzave(value) : otkucano);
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

/**
 * Izbor jednog naselja iz šifarnika (Srbija, BiH, Crna Gora, Hrvatska, Slovenija). Mesto se bira KLIKOM na
 * spisak (odluka vlasnika 22.12.2026): otkucan tekst se ne razrešava sam, ni na Enter ni
 * na napuštanje polja.
 */
function IzborNaselja({ value, onChange, placeholder = "npr. Sombor", className = "", id, "aria-describedby": opisano, "aria-invalid": spoljnaGreska, samoSrbija = false, naDrugu, oznakaVanSrbije }: Props) {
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
  // Na dnu spiska stoji „Živim u drugoj državi”, i kad nema nijednog predloga.
  const brojStavki = sugestije.length + (naDrugu ? 1 : 0);
  const otvoreno = showSugestije && brojStavki > 0;
  const tekstDruge = oznakaVanSrbije ?? tc("zivim_u_drugoj_drzavi");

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

  /** Polje pokazuje mesto kliknuto na spisku ili ono koje već stoji uz nalog ili oglas. */
  const izabrano = (s: string) => !!value && !value.startsWith(NEIZABRANO) && s === uPolju(value);

  function traziIzbor(s: string) {
    setGreska(true);
    setBeograd(jeBeogradBezOpstine(s));
  }

  /** Na napuštanju polja: otkucano, a neizabrano dobija vidljivu grešku. */
  function zakljuciUnos() {
    const s = query.trim();
    if (!s) {
      setGreska(false);
      if (value !== "") javi("");
    } else if (izabrano(s)) {
      setGreska(jeNejasno(value));
    } else {
      // Tekst se NE briše — čovek vidi šta je otkucao i bira iz spiska.
      traziIzbor(s);
    }
  }

  function handleInput(val: string) {
    setQuery(val);
    // Dok se mesto ne klikne, obrazac dobija tekst koji se ne razrešava (`NEIZABRANO`).
    javi(val.trim() ? NEIZABRANO + val : "");
    setAktivniIndex(-1);
    setGreska(false);
    if (val.trim().length < 2) {
      setSugestije([]);
      setShowSugestije(false);
      return;
    }
    setSugestije(predlozi(val, samoSrbija));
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
    // Enter bez izabrane stavke ne šalje obrazac: mesto se bira sa spiska.
    if (e.key === "Enter" && !(otvoreno && aktivniIndex >= 0 && aktivniIndex < brojStavki)) {
      const s = query.trim();
      if (s && !izabrano(s)) {
        e.preventDefault();
        traziIzbor(s);
      }
      return;
    }
    if (!otvoreno) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const novi = Math.min(aktivniIndex + 1, brojStavki - 1);
      setAktivniIndex(novi);
      listaRef.current?.children[novi]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const novi = Math.max(aktivniIndex - 1, 0);
      setAktivniIndex(novi);
      listaRef.current?.children[novi]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      // stavka izabrana strelicama na spisku
      e.preventDefault();
      if (aktivniIndex < sugestije.length) odaberi(sugestije[aktivniIndex]);
      else naDrugu?.(query.trim());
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
            setSugestije(predlozi(izabrano(query.trim()) ? goloIme(value) : query, samoSrbija));
            setShowSugestije(true);
          }
        }}
        onBlur={() => {
          setShowSugestije(false);
          zakljuciUnos();
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={otvoreno}
        aria-invalid={greska || !!spoljnaGreska}
        // 16px (text-base): manji font tera iOS Safari da zumira ekran pri fokusu.
        className={`w-full min-h-11 px-4 py-2.5 rounded-kontrola border bg-kolo-surface text-base text-kolo-text outline-none transition-colors placeholder:text-kolo-muted ${
          spoljnaGreska ? "border-kolo-danger focus:border-kolo-danger"
            : greska ? "border-kolo-danger/30 focus:border-kolo-danger"
            : "border-kolo-border focus:border-kolo-green-600"
        }`}
      />
      {greska && !spoljnaGreska && (
        <p role="alert" className="mt-1 text-xs text-kolo-danger">
          {beograd ? tc("beograd_opstina") : tc("mesto_iz_spiska")}
        </p>
      )}
      {otvoreno && (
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
          {naDrugu && (
            <li className="border-t border-kolo-border">
              <button
                type="button"
                // Polje se ne napušta pre prelaska, da se otkucano ne oceni kao pogrešno.
                onMouseDown={(e) => {
                  e.preventDefault();
                  naDrugu(query.trim());
                }}
                onMouseEnter={() => setAktivniIndex(sugestije.length)}
                className={`w-full text-left px-4 py-2.5 text-sm font-medium text-kolo-green-700 transition-colors ${
                  aktivniIndex === sugestije.length ? "bg-kolo-green-100" : "hover:bg-kolo-green-50"
                }`}
              >
                {tekstDruge}
              </button>
            </li>
          )}
        </ul>
      )}
      {/* Ko kuca mesto kog nema na spisku možda živi drugde. */}
      {(greska || !!spoljnaGreska) && naDrugu && (
        <button type="button" onClick={() => naDrugu(query.trim())} className="min-h-10 text-sm font-medium text-kolo-green-700 hover:underline">
          {tekstDruge}
        </button>
      )}
      {/* Zatečeni „Beograd” sa naloga ili oglasa: poziv da se izabere opština. */}
      {!greska && value === GRAD_BEOGRAD && (
        <p className="mt-1 text-xs text-kolo-muted">{tc("beograd_opstina")}</p>
      )}
    </div>
  );
}
