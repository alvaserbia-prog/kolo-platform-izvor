"use client";

/**
 * /dobrodosli — vodič kroz KOLO za nove korisnike.
 * Prikazuje se jednom, odmah posle registracije (umesto direktnog bacanja na QR),
 * a kasnije je uvek dostupan iz "?" u headeru (tada ceo vodič od početka).
 *
 * Ekrani su definisani u messages/ pod "dobrodosli" (ključevi ekranN_*),
 * pa se tekst menja bez diranja ove komponente. Dodavanje/uklanjanje ekrana =
 * izmena niza EKRANI ispod + odgovarajući ključevi u messages.
 */
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import GdeSeNalazi, { type Gde } from "@/components/dobrodosli/GdeSeNalazi";
import { useMe } from "@/hooks/useMe";
import Dugme from "@/components/ui/Dugme";
import { IZNOS as IZNOS_PRVOG_OGLASA } from "@/lib/doprinos-pravila";
import { POEN_VERIFIKOVANI } from "@/lib/protokol/dokaz-stvarnosti";
import { PRIJATELJSTVO_POEN } from "@/lib/deca-pravila";
import { ROK_POZIVA_DANA } from "@/lib/potvrda-clana-pravila";
import Link from "next/link";
import PokaziKodDugme from "@/components/verifikacija/PokaziKodDugme";

/** Akciona veza ekrana: dugme + (opciono) crtež koji pokazuje gde ta stranica
 *  stoji u navigaciji (vidi GdeSeNalazi). Ekran može imati više akcija.
 *
 *  🔴 Dečji ekrani NEMAJU crtež: `GdeSeNalazi` crta meni punoletnog naloga, a
 *  navigacija maloletnog je kraća verzija (Sidebar) — crtež bi pokazivao stavke
 *  kojih dete nema. Zato je `gde` opciono, a ne izmišljen dečji crtež. */
type Akcija = { href: string; ctaKey: string; gde?: Gde; glavna?: boolean; pokaziKod?: boolean };

/** Ekran vodiča. `koraci` je kratak numerisan spisak ispod pasusa; `posle` je
 *  sporedna veza ispod akcija (rečenica + link), da ne bude ravnopravna glavnoj radnji. */
type Ekran = {
  key: string;
  pasusi: string[];
  koraci?: string[];
  akcije?: Akcija[];
  posle?: { pasus: string; href: string; ctaKey: string };
};

/** Konfiguracija ekrana: ključevi pasusa u messages + akcione veze.
 *
 *  Pasusi se navode POIMENCE, ne brojem, da bi neki mogao da bude uslovan —
 *  pasus o deci na poslednjem ekranu postoji samo dok Modul Deca radi. Dok je
 *  ovde stajao broj pasusa, uslovan pasus bi tražio i menjanje brojeva ključeva.
 *
 *  Redosled prati stvarni put novog člana: objava ponude (koju sme odmah,
 *  bez ijedne potvrde) pa tek onda potvrda. Raniji vodič je imao sedam ekrana
 *  i dva „puta" kroz koja je svako prolazio linearno, pa je isto pitanje
 *  postavljao dvaput — na prvom i na poslednjem ekranu. */
const EKRANI_ODRASLI: Ekran[] = [
  // Šta je KOLO i tri koraka (prvi utisak, bez radnje). Posle simuliranih korisnika
  // (29.11.2026, docs/provera-teksta/simulirani-korisnici-2026-11-29.md) vodič ima
  // tri ekrana, isti put kao kartica „Tvoja tri koraka" na Početnoj: nalog → oglas →
  // upoznavanje. Četvrti ekran („Dok čekaš…") je ukinut — niko nije znao šta čeka.
  { key: "ekran1", pasusi: ["ekran1_p1", "ekran1_p2"], koraci: ["ekran1_k1", "ekran1_k2", "ekran1_k3"] },
  // Prvi potez: objava ponude (Uslovi čl. 14 st. 2, Pravilnik čl. 38). Objava je
  // glavno dugme ekrana, a gazdinstvo sporedna veza — ranije su bila dva ravnopravna
  // dugmeta sa crtežom, a „Dalje" je bilo najjače dugme na svakom ekranu.
  {
    key: "ekran2",
    pasusi: ["ekran2_p1", "ekran2_p2"],
    akcije: [
      { href: "/pijaca/novi-oglas", ctaKey: "ekran2_cta", gde: { vrsta: "meni", stavka: "pijaca", grupa: "grupa_razmena" }, glavna: true },
    ],
    posle: { pasus: "ekran2_p3", href: "/gazdinstva/prijava", ctaKey: "ekran2_cta_gazdinstvo" },
  },
  // Drugi potez: upoznavanje i ulazak u Kolo. 🔴 Glavno dugme je „Želim da me neko
  // nazove" — tekst ga je pominjao, a jedino dugme je vodilo na Potvrde, pa je
  // svaki simulirani korisnik do poziva morao sam kroz meni. Prva rečenica kaže da
  // nalog već radi, da „Uđi u Kolo" ne zvuči kao drugi upis.
  {
    key: "ekran3",
    pasusi: ["ekran3_p1", "ekran3_p2", "ekran3_p3", "ekran3_p4"],
    akcije: [
      { href: "/kontaktiraj-nas", ctaKey: "ekran3_cta_nazove", gde: { vrsta: "meni", stavka: "kontaktiraj_nas", grupa: "grupa_poverenje" }, glavna: true },
      // Kod se otvara na mestu, u prozoru (isto dugme kao u zaglavlju Potvrda).
      { href: "/verifikacija", ctaKey: "ekran3_cta", pokaziKod: true },
    ],
  },
];

/** Vodič za maloletni nalog — isti okvir, drugi tekst i druge rute.
 *
 *  Redosled prati ono što dete stvarno radi: šta je KOLO i šta roditelj treba
 *  da uradi, pa oglas, pa prijateljstva (odakle POENI i dolaze), pa profil i
 *  trošenje POENA. Ključevi su u `dobrodosli`, sa prefiksom `dete`.
 */
const EKRANI_DETE: Ekran[] = [
  { key: "dete1", pasusi: ["dete1_p1", "dete1_p2", "dete1_p3", "dete1_p4"] },
  {
    key: "dete2",
    pasusi: ["dete2_p1", "dete2_p2", "dete2_p3"],
    akcije: [{ href: "/pijaca/novi-oglas", ctaKey: "dete2_cta" }],
  },
  {
    key: "dete3",
    pasusi: ["dete3_p1", "dete3_p2", "dete3_p3", "dete3_p4"],
    akcije: [{ href: "/prijatelji", ctaKey: "dete3_cta" }],
  },
  {
    key: "dete4",
    pasusi: ["dete4_p1", "dete4_p2", "dete4_p3"],
    akcije: [
      { href: "/pijaca", ctaKey: "dete4_cta_pijaca" },
      { href: "/profil", ctaKey: "dete4_cta_profil" },
    ],
  },
];

/** sessionStorage ključ za korak na koji se korisnik vraća posle CTA odlaska. */
const KLJUC_KORAK = "kolo-dobrodosli-korak";

export default function DobrodosliPage() {
  const t = useTranslations("dobrodosli");
  const router = useRouter();
  // Dete i odrastao dobijaju različit vodič. Čita se iz `/api/me`, ne iz sesije:
  // `maloletan` se ne nalazi u tokenu, a dok odgovor ne stigne prikazuje se
  // vodič za odrasle — to je i podrazumevani slučaj i ne treperi na promeni.
  const { data: me } = useMe();
  const EKRANI = me?.maloletan ? EKRANI_DETE : EKRANI_ODRASLI;
  const [korak, setKorak] = useState(0);
  const [prviPut, setPrviPut] = useState(false);

  // Jednokratni flag iz registracije/OAuth-a/prijave: ako postoji, ovo je prvi
  // prolaz (gornje dugme = "Preskoči" → /pijaca). Inače je vodič otvoren iz "?"
  // (gornje dugme = "Zatvori" → /pocetna). Flag čistimo čim ga pročitamo.
  //
  // Uz to vraćamo korak na koji se čovek vratio: CTA dugmad vode van vodiča
  // (npr. na tablu jemstva), a povratak je do sada uvek počinjao od ekrana 1 —
  // ko izađe da pogleda pa se vrati, morao je ponovo da proklikta ceo vodič.
  // Korak upisuje `idiNa` pri odlasku, ovde ga trošimo (pročitaj pa obriši),
  // tako da vodič otvoren iz "?" i dalje kreće od početka.
  useEffect(() => {
    try {
      if (sessionStorage.getItem("kolo-welcome")) {
        setPrviPut(true);
        sessionStorage.removeItem("kolo-welcome");
      }
      const sacuvan = sessionStorage.getItem(KLJUC_KORAK);
      if (sacuvan !== null) {
        sessionStorage.removeItem(KLJUC_KORAK);
        const n = Number(sacuvan);
        if (Number.isInteger(n) && n >= 0 && n < EKRANI.length) setKorak(n);
      }
    } catch {
      /* nedostupan */
    }
    // Zabeleži da je vodič viđen — time prestaje automatsko vođenje ovamo pri
    // prijavi (`User.vodicVidjenAt`). Upis ide pri otvaranju, ne na izlasku: ko
    // zatvori prozor na trećem ekranu, vodič JE video, a i nijedan izlaz iz
    // vodiča ne bi mogao da promakne. Ruta piše samo kad je polje prazno, pa
    // otvaranje iz „?" ne pomera zabeleženi trenutak. Pad se ćutke prelazi —
    // najgore što se dešava jeste da se vodič ponudi i pri sledećoj prijavi.
    void fetch("/api/profil/vodic", { method: "POST" }).catch(() => {});
  }, []);

  /** Odlazak sa vodiča preko CTA dugmeta — zapamti korak radi povratka. */
  function idiNa(href: string) {
    try {
      sessionStorage.setItem(KLJUC_KORAK, String(korak));
    } catch {
      /* nedostupan — u najgorem slučaju vodič kreće od početka, kao ranije */
    }
    router.push(href);
  }

  const prvi = korak === 0;
  const poslednji = korak === EKRANI.length - 1;
  // Iznosi se čitaju iz pravila (pravilo 10), ne upisuju u tekst.
  const iznosi = {
    oglas: IZNOS_PRVOG_OGLASA.toLocaleString("sr-RS"),
    potvrda: POEN_VERIFIKOVANI.toLocaleString("sr-RS"),
    prijateljstvo: PRIJATELJSTVO_POEN.toLocaleString("sr-RS"),
    rok: ROK_POZIVA_DANA,
  };

  // Na kom ekranu vodiča ljudi izlaze (procena 29.11.2026: to se nije znalo).
  // Ide u isti dnevnik aktivnosti kao posete stranica; ruta sama odbacuje ponovljen
  // upis iste putanje u kratkom roku.
  useEffect(() => {
    void fetch("/api/aktivnost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ putanja: `/dobrodosli/korak-${korak + 1}` }),
    }).catch(() => {});
  }, [korak]);

  /**
   * Izlaz iz vodiča.
   *
   * Uvek vodi na **Početnu**, gde kartica „Tvoja tri koraka" nosi stanje (oglas,
   * upoznavanje). Na prvom prolazu je ranije vodio na Pijacu, gde je pola oglasa od
   * ljudi koji ne dolaze (procena 29.11.2026).
   * „Zatvori" vodi na Početnu, a ne „nazad": iza vodiča u istoriji ume da stoji
   * obrazac za registraciju ili prijavu (zapisi aktivnosti 26–28.11.2026).
   * Vodič je već zabeležen kao viđen pri otvaranju (efekat iznad), pa nijedan
   * izlaz ne mora da ga beleži posebno.
   */
  function zatvori() {
    router.push("/pocetna");
  }

  return (
    <div className="max-w-xl mx-auto py-4 md:py-6 space-y-4">
      {/* Preskoči (prvi prolaz) / Zatvori (otvoreno iz "?") i indikator koraka u istom redu */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2" aria-hidden>
          {EKRANI.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === korak ? "w-8 bg-kolo-green-500" : "w-2 bg-kolo-border"
              }`}
            />
          ))}
        </div>
        <Dugme varijanta="tiho" velicina="sm" onClick={zatvori}>
          {prviPut ? t("preskoči") : t("zatvori")}
        </Dugme>
      </div>

      {/* Ekrani. 🔴 Na računaru su SVI u istoj ćeliji mreže, a vidljiv je samo tekući:
          kartica je visoka koliko najviši ekran, pa red sa „Dalje" ne skače (bio je
          na 511, 984, 574 px — na drugom ekranu ispod ivice). Na telefonu se crta samo
          tekući ekran, a red sa dugmadima je zalepljen za dno. */}
      <div className="md:grid">
        {EKRANI.map((ekran, i) => {
          const aktivan = i === korak;
          const pasusi = ekran.pasusi.map((k) => t(k, iznosi));
          return (
            <section
              key={ekran.key}
              aria-hidden={!aktivan}
              className={`md:[grid-area:1/1] bg-kolo-surface rounded-kartica shadow-kartica border border-kolo-border p-7 md:p-9 ${
                aktivan ? "block" : "hidden md:block md:invisible"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-kolo-green-700">
                {t("korak_indikator", { broj: i + 1, ukupno: EKRANI.length, oznaka: t(`${ekran.key}_oznaka`) })}
              </p>
              <h1 className="kolo-naslov mt-2">{t(`${ekran.key}_naslov`)}</h1>
              <div className="mt-4 space-y-3">
                {pasusi.map((p, j) => (
                  <p key={j} className="text-sm leading-relaxed text-kolo-text text-body">
                    {p}
                  </p>
                ))}
              </div>
              {ekran.koraci && (
                <div className="mt-4">
                  <p className="text-sm font-semibold text-kolo-text">{t(`${ekran.key}_koraci`)}</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-kolo-text">
                    {ekran.koraci.map((k) => (
                      <li key={k}>{t(k)}</li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Akcije: glavna (zeleno dugme, uz crtež gde stoji u meniju) i sporedne */}
              {ekran.akcije && (
                <div className="mt-5 flex flex-col items-start gap-3">
                  {ekran.akcije.map((akcija) => (
                    <div key={akcija.href} className="flex flex-col items-start">
                      {akcija.pokaziKod ? (
                        <PokaziKodDugme tekst={t(akcija.ctaKey)} />
                      ) : (
                        <Dugme varijanta={akcija.glavna ? "primarno" : "sekundarno"} onClick={() => idiNa(akcija.href)}>
                          {t(akcija.ctaKey)} →
                        </Dugme>
                      )}
                      {akcija.gde && <GdeSeNalazi gde={akcija.gde} />}
                    </div>
                  ))}
                </div>
              )}
              {ekran.posle && (
                <p className="mt-4 text-sm text-kolo-text">
                  {t(ekran.posle.pasus)}{" "}
                  <Link
                    href={ekran.posle.href}
                    onClick={() => {
                      try {
                        sessionStorage.setItem(KLJUC_KORAK, String(korak));
                      } catch {
                        /* nedostupan */
                      }
                    }}
                    className="font-semibold text-kolo-green-700 hover:underline"
                  >
                    {t(ekran.posle.ctaKey)} →
                  </Link>
                </p>
              )}
            </section>
          );
        })}
      </div>

      {/* Navigacija — zalepljena za dno i na telefonu i na računaru, da „Dalje" uvek
          stoji na istom mestu i ne ode ispod ivice (na ekranu od 800 px bila je tik ispod). */}
      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between bg-kolo-bg px-4 py-3 md:mx-0 md:px-0">
        <Dugme
          varijanta="tiho"
          onClick={() => setKorak((k) => Math.max(0, k - 1))}
          disabled={prvi}
          className="disabled:opacity-0"
        >
          {t("nazad")}
        </Dugme>
        {!poslednji ? (
          <Dugme onClick={() => setKorak((k) => Math.min(EKRANI.length - 1, k + 1))}>
            {t("dalje")}
          </Dugme>
        ) : (
          // Kraj vodiča: odraslom su glavne radnje u samoj kartici („Želim da me neko
          // nazove", „Pokaži svoj kod"), pa je ovde samo tiho dugme na Početnu, gde
          // kartica „Tvoja tri koraka" nastavlja. Detetu je Početna glavno dugme.
          <Dugme varijanta={me?.maloletan ? "primarno" : "tiho"} onClick={() => router.push("/pocetna")}>
            {t("kraj_pocetna")}
          </Dugme>
        )}
      </div>
    </div>
  );
}
