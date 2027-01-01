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
import { ZnakUspeha } from "@/components/UspehKartica";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import GdeSeNalazi, { type Gde } from "@/components/dobrodosli/GdeSeNalazi";
import Dugme from "@/components/ui/Dugme";
import { IZNOS as IZNOS_PRVOG_OGLASA } from "@/lib/doprinos-pravila";
import Link from "next/link";
import PokaziKodDugme from "@/components/verifikacija/PokaziKodDugme";
import PozivnicaOdgovor from "@/components/pozivnica/PozivnicaOdgovor";
import { veziIzKolacica } from "@/lib/pozivnica-klijent";
import type { StanjePozvanog } from "@/lib/pozivnica-pravila";
import { usePoen } from "@/components/Mera";

/** Akciona veza ekrana: dugme + (opciono) crtež koji pokazuje gde ta stranica
 *  stoji u navigaciji (vidi GdeSeNalazi). Ekran može imati više akcija.
 *
 *  🔴 Dečji ekrani NEMAJU crtež: `GdeSeNalazi` crta meni punoletnog naloga, a
 *  navigacija maloletnog je kraća verzija (Sidebar) — crtež bi pokazivao stavke
 *  kojih dete nema. Zato je `gde` opciono, a ne izmišljen dečji crtež. */
type Akcija = { href: string; ctaKey: string; gde?: Gde; glavna?: boolean; pokaziKod?: boolean };

/** Ekran vodiča: pasusi i akcije. */
type Ekran = {
  key: string;
  pasusi: string[];
  akcije?: Akcija[];
};

/** Konfiguracija ekrana: ključevi pasusa u messages + akcione veze.
 *
 *  Pasusi se navode POIMENCE, ne brojem, da bi neki mogao da bude uslovan.
 *
 *  Redosled prati stvarni put novog člana: objava ponude (koju sme odmah,
 *  bez ijedne potvrde) pa tek onda potvrda. Raniji vodič je imao sedam ekrana
 *  i dva „puta" kroz koja je svako prolazio linearno, pa je isto pitanje
 *  postavljao dvaput — na prvom i na poslednjem ekranu. */
const EKRANI_ODRASLI: Ekran[] = [
  // Vodič uči čoveka šta da uradi, a ne šta je KOLO: dva koraka (odluka vlasnika 20.12.2026,
  // stavka 117). Raniji prvi ekran („Šta je KOLO i tri koraka") i veza za gazdinstvo su izašli;
  // poziv za gazdinstvo je na obrascu oglasa, kad čovek izabere kategoriju hrane.
  {
    key: "vodic1",
    pasusi: ["vodic1_p1", "vodic1_p2"],
    akcije: [
      { href: "/pijaca/novi-oglas", ctaKey: "vodic1_cta", gde: { vrsta: "meni", stavka: "pijaca" }, glavna: true },
    ],
  },
  // Ulazak u Kolo. Dugmad idu redom kao rečenice: „Pokaži svoj kod", pa „Želim da me neko
  // nazove", koje ostaje glavno. Obećanje da poziv završava ulaskom u Kolo stoji uvek;
  // rok poziva se ovde više ne pominje.
  {
    key: "vodic2",
    pasusi: ["vodic2_p1", "vodic2_p3", "vodic2_p4"],
    akcije: [
      // Kod se otvara na mestu, u prozoru (isto dugme kao u zaglavlju Potvrda).
      { href: "/verifikacija", ctaKey: "vodic2_cta_kod", pokaziKod: true },
      { href: "/kontaktiraj-nas", ctaKey: "vodic2_cta_nazove", gde: { vrsta: "meni", stavka: "kontaktiraj_nas" }, glavna: true },
    ],
  },
];

/** sessionStorage ključ za korak na koji se korisnik vraća posle CTA odlaska. */
const KLJUC_KORAK = "kolo-dobrodosli-korak";

export default function DobrodosliPage() {
  const t = useTranslations("dobrodosli");
  const tp = useTranslations("pozivnica");
  const router = useRouter();
  // Pozivnica (stavka 449): pozvanom vodič počinje pozivnicom, pa ide prvi oglas; korak
  // „Uđi u Kolo" se ne prikazuje dok pozivnica stoji. Kod iz kolačića se prvo veže za nalog.
  const [pozivnica, setPozivnica] = useState<StanjePozvanog | null>(null);
  useEffect(() => {
    let otkazano = false;
    void veziIzKolacica()
      .then(() => fetch("/api/pozivnica", { cache: "no-store" }))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: StanjePozvanog | null) => {
        if (!otkazano && d) setPozivnica(d);
      })
      .catch(() => {});
    return () => {
      otkazano = true;
    };
  }, []);
  const pozivnicaStoji = pozivnica?.stanje === "CEKA_ODGOVOR" || pozivnica?.stanje === "CEKA_POZIVAOCA";
  const EKRANI: Ekran[] = pozivnicaStoji
    ? [{ key: "pozivnica", pasusi: [] }, EKRANI_ODRASLI[0]]
    : EKRANI_ODRASLI;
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
  const { poen } = usePoen();
  const poslednji = korak === EKRANI.length - 1;
  // Iznosi se čitaju iz pravila (pravilo 10), ne upisuju u tekst.
  const iznosi = {
    oglas: poen(IZNOS_PRVOG_OGLASA),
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
              {/* Nalog je upravo otvoren (Z9): isti znak uspeha kao posle prvog oglasa. */}
              {i === 0 && aktivan && <ZnakUspeha className="mb-4" />}
              <p className="text-xs font-semibold uppercase tracking-wider text-kolo-green-700">
                {t("korak_indikator", {
                  broj: i + 1,
                  ukupno: EKRANI.length,
                  oznaka: ekran.key === "pozivnica" ? tp("vodic_oznaka") : t(`${ekran.key}_oznaka`),
                })}
              </p>
              {ekran.key === "pozivnica" && pozivnica && "pseudonim" in pozivnica ? (
                <div className="mt-2">
                  <PozivnicaOdgovor
                    pseudonim={pozivnica.pseudonim}
                    odgovoreno={pozivnica.stanje === "CEKA_POZIVAOCA"}
                    naslovKao="h1"
                    onOdgovor={(o) => {
                      // „Ne poznajem ovu osobu": vodič ide kao svima, od početka.
                      if (o === "NE_POZNAJEM") {
                        setPozivnica({ stanje: "NEMA" });
                        setKorak(0);
                      }
                    }}
                  />
                </div>
              ) : (
              <h1 className="kolo-naslov mt-2">{t(`${ekran.key}_naslov`)}</h1>
              )}
              <div className="mt-4 space-y-3">
                {pasusi.map((p, j) => (
                  <p key={j} className="text-sm leading-relaxed text-kolo-text text-body">
                    {p}
                  </p>
                ))}
              </div>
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
          // kartica „Tvoja tri koraka" nastavlja.
          <Dugme varijanta="tiho" onClick={() => router.push("/pocetna")}>
            {t("kraj_pocetna")}
          </Dugme>
        )}
      </div>
    </div>
  );
}
