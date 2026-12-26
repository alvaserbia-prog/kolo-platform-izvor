"use client";

import { zabeleziPosetu } from "@/components/AktivnostTracker";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { jeSuperadmin } from "@/lib/dozvole";
import { ADMIN_TABOVI, type Tab } from "./tabovi";
import { klaseKartice } from "@/components/ui/Kartica";
import { pocetnoIzAdrese } from "@/hooks/useStanjeUAdresi";
import { KLASE_UNOSA } from "@/components/ui/Polje";
import Obavestenje from "@/components/ui/Obavestenje";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Lampica from "@/components/ui/Lampica";
import DonacijeBezNalogaRed from "./DonacijeBezNalogaRed";
import dynamic from "next/dynamic";
import type { AdminKlijentProps } from "./admin-tipovi";
import AdminPedTab from "./AdminPedTab";
import AdminProgramiTab from "./AdminProgramiTab";
import DonacijeTab from "./DonacijeTab";
import PrigovoriTab from "./PrigovoriTab";
import DashboardTab from "./DashboardTab";
import KorisniciTab from "./KorisniciTab";
import AdminPokroviteljiTab from "./AdminPokroviteljiTab";
import AuditLogTab from "./AuditLogTab";
import VestiTab from "./VestiTab";

// Teški tabovi iz zasebnih fajlova — lazy-load (smanjuje početni admin bundle).
// Svi su `export default`, pa dynamic koristi default export direktno.
const OsnivaciTab = dynamic(() => import("./OsnivaciTab"), { ssr: false });
const NadzorTab = dynamic(() => import("./NadzorTab"), { ssr: false });
const AktivnostTab = dynamic(() => import("./AktivnostTab"), { ssr: false });
const LevakTab = dynamic(() => import("./LevakTab"), { ssr: false });
const ObavestenjaTab = dynamic(() => import("./ObavestenjaTab"), { ssr: false });
const PolitikaTab = dynamic(() => import("./PolitikaTab"), { ssr: false });
const PijacaTab = dynamic(() => import("./PijacaTab"), { ssr: false });
const PrviOglasiTab = dynamic(() => import("./PrviOglasiTab"), { ssr: false });
const PotvrdeTab = dynamic(() => import("./PotvrdeTab"), { ssr: false });
const RazmeneTab = dynamic(() => import("./RazmeneTab"), { ssr: false });
const NabavkeTab = dynamic(() => import("./NabavkeTab"), { ssr: false });
const LanciTab = dynamic(() => import("./LanciTab"), { ssr: false });
const ZadrugeTab = dynamic(() => import("./ZadrugeTab"), { ssr: false });
const DomacaHranaTab = dynamic(() => import("./DomacaHranaTab"), { ssr: false });
const OdlukeTab = dynamic(() => import("./OdlukeTab"), { ssr: false });
const TimKolaTab = dynamic(() => import("./TimKolaTab"), { ssr: false });

export default function AdminKlijent({ users, opticaj, adminProgrami, adminPed, adminPokrovitelji, dashboard, auditLogs, verifikovaniKorisnici, blogObjave, nadzorNalazi, cekanje, zakasnelihPoziva, pendingDonacije, otvoreniPrigovori, viewerJeSuperadmin, viewerId, pocetniTab }: AdminKlijentProps) {
  const router = useRouter();
  const t = useTranslations("admin");
  // Pri povratku (back) sa oglasa ili profila `pocetniTab` stiže iz stabla koje je
  // nastalo pre promene taba, pa bi vraćao na Dashboard — merodavna je adresa.
  // Ista zabrana kao na serveru: tabovi samo za superadmina se drugima ne otvaraju.
  const [tab, postaviTab] = useState<Tab>(() =>
    pocetnoIzAdrese(
      "tab",
      ADMIN_TABOVI.filter(
        (t) => viewerJeSuperadmin || (t !== "audit" && t !== "nadzor" && t !== "odluke" && t !== "aktivnost" && t !== "politika"),
      ),
      pocetniTab,
    ),
  );

  // Aktivan tab u URL-u (?tab=...) bez nove navigacije — povratak (back) sa
  // profila i sl. vraća na isti tab. replaceState: promena taba ne pravi novi
  // unos u istoriji.
  const setTab = (novi: Tab) => {
    postaviTab(novi);
    window.history.replaceState(null, "", novi === "danas" ? "/admin" : `/admin?tab=${novi}`);
  };

  // Dnevnik aktivnosti beleži i karticu panela (20.12.2026), da se vidi šta se u
  // panelu gleda; „Danas" je sama putanja /admin, koju beleži `AktivnostTracker`.
  useEffect(() => {
    if (tab !== "danas") zabeleziPosetu(`/admin?tab=${tab}`);
  }, [tab]);

  // Broj stvari na čekanju po tabu — žuti krug sa brojem (`admin-cekanje.ts`). 🔴 Potvrde
  // namerno bez broja: zabeležena potvrda ne traži radnju administratora — sama se
  // razrešava kad potvrđeni ostvari doprinos. Broj koji nikad ne padne na nulu uči
  // ljude da ignorišu i one koji nešto znače.
  const broj: Partial<Record<Tab, number>> = {
    donacije: cekanje.donacije,
    programi: cekanje.programi,
    ped: cekanje.ped,
    pokrovitelji: cekanje.pokrovitelji,
    prigovori: cekanje.prigovori,
    pijaca: cekanje.pijaca,
    "prvi-oglasi": cekanje["prvi-oglasi"],
    "domaca-hrana": cekanje["domaca-hrana"],
    razmene: cekanje.razmene,
    nabavke: cekanje.nabavke,
    nadzor: cekanje.nadzor,
    odluke: cekanje.odluke,
  };
  // Crveni krug = rok je prošao (ne „novo"): zakasneli pozivi sa spiska. Sam spisak je
  // na stranici Potvrde (`/verifikacija#zahtevi`); tab Potvrde do njega vodi.
  const hitno: Partial<Record<Tab, number>> = { potvrde: zakasnelihPoziva };
  // Pregled „Na čekanju": svaki tab sa žutim ili crvenim krugom.
  const naCekanju = ADMIN_TABOVI.filter((k) => (broj[k] ?? 0) + (hitno[k] ?? 0) > 0);
  const naziv: Record<Tab, string> = {
    danas: t("tab_danas"),
    dashboard: t("tab_dashboard"),
    korisnici: t("tab_korisnici"),
    vesti: t("tab_vesti"),
    donacije: t("tab_donacije"),
    programi: t("tab_programi"),
    ped: t("tab_ped"),
    pokrovitelji: t("tab_pokrovitelji"),
    prigovori: t("tab_prigovori"),
    pijaca: t("tab_pijaca"),
    "prvi-oglasi": t("tab_prvi_oglasi"),
    "domaca-hrana": t("tab_domaca_hrana"),
    potvrde: t("tab_potvrde"),
    razmene: t("tab_razmene"),
    nabavke: t("tab_nabavke"),
    lanci: t("tab_lanci"),
    zadruge: t("tab_zadruge"),
    emisija: t("tab_emisija"),
    osnivaci: t("tab_osnivaci"),
    obavestenja: t("tab_obavestenja"),
    politika: t("tab_politika"),
    audit: t("tab_audit"),
    aktivnost: t("tab_aktivnost"),
    levak: t("tab_levak"),
    nadzor: t("tab_nadzor"),
    odluke: t("tab_odluke"),
    "tim-kola": t("tab_tim_kola"),
  };
  // Tabovi samo za superadmina: cirkularna pošta (obaveštenja), pristanak na
  // nove akte (politika — odluka vlasnika, Uslovi čl. 43), audit, aktivnost,
  // levak, provere i odluke.
  const SAMO_SUPERADMIN: Tab[] = ["obavestenja", "politika", "audit", "aktivnost", "levak", "nadzor", "odluke"];
  const vidljiv = (k: Tab) => viewerJeSuperadmin || !SAMO_SUPERADMIN.includes(k);

  // 24 taba u šest odeljaka (pregled izgleda 22.10.2026): u jednoj traci se na
  // 1280 px videlo 9, a aktivan tab van vidnog dela nije bio označen.
  // Identifikatori u `?tab=` ostaju isti (stari linkovi rade).
  type Grupa = { kljuc: string; oznaka: string; tabovi: Tab[] };
  // Pet celina (krug 12, odluka vlasnika 20.12.2026): redom po tome šta se najviše koristi;
  // delovi koji nisu počeli su poslednja celina, sklopljena dok se ne izabere. Ništa se ne briše.
  const GRUPE: Grupa[] = ([
    { kljuc: "danas", oznaka: t("grupa_danas"), tabovi: ["danas", "dashboard"] },
    { kljuc: "ljudi", oznaka: t("grupa_ljudi"), tabovi: ["korisnici", "potvrde", "pijaca", "prvi-oglasi", "domaca-hrana", "pokrovitelji"] },
    { kljuc: "prijave", oznaka: t("grupa_prijave"), tabovi: ["nadzor", "razmene", "prigovori", "odluke"] },
    { kljuc: "zapisi", oznaka: t("grupa_zapisi"), tabovi: ["vesti", "obavestenja", "politika", "audit", "osnivaci", "tim-kola"] },
    { kljuc: "jos", oznaka: t("grupa_jos"), tabovi: ["donacije", "programi", "ped", "nabavke", "lanci", "zadruge"] },
  ] as Grupa[])
    .map((g) => ({ ...g, tabovi: g.tabovi.filter(vidljiv) }))
    .filter((g) => g.tabovi.length > 0);
  // `emisija` nema svoj podtab (spojena sa Donacijama), ali stara adresa radi.
  // Aktivnost je deo prvog ekrana („Danas"); stara adresa `?tab=aktivnost` vodi tamo.
  // Levak je deo Pregleda (25.12.2026); stara adresa `?tab=levak` vodi tamo.
  const aktivniTab: Tab =
    tab === "emisija" ? "donacije" : tab === "aktivnost" ? "danas" : tab === "levak" ? "dashboard" : tab;
  const aktivnaGrupa = GRUPE.find((g) => g.tabovi.includes(aktivniTab)) ?? GRUPE[0];
  const brojGrupe = (g: Grupa) => g.tabovi.reduce((z, k) => z + (broj[k] ?? 0), 0);
  const hitnoGrupe = (g: Grupa) => g.tabovi.reduce((z, k) => z + (hitno[k] ?? 0), 0);
  // Padajući izbor na telefonu ne može da nacrta krug, pa tamo stoji „●" i broj.
  const sBrojem = (oznaka: string, n: number, h = 0) =>
    [oznaka, n > 0 ? `● ${n}` : "", h > 0 ? `❗ ${h}` : ""].filter(Boolean).join("  ");

  return (
    <div className="space-y-6">
      <NaslovStranice naslov={t("panel_naslov")} />

      {/* Tabovi: telefon — jedan padajući izbor sa grupama; računar — odeljci
          pa podtabovi odeljka (prelamaju se, nema skrola, aktivni se uvek vidi). */}
      <div className="md:hidden">
        <label htmlFor="admin-tab" className="sr-only">{t("panel_naslov")}</label>
        <select
          id="admin-tab"
          value={aktivniTab}
          onChange={(e) => setTab(e.target.value as Tab)}
          className={KLASE_UNOSA + " font-medium"}
        >
          {GRUPE.map((g) => (
            <optgroup key={g.kljuc} label={sBrojem(g.oznaka, brojGrupe(g), hitnoGrupe(g))}>
              {g.tabovi.map((k) => (
                <option key={k} value={k}>{sBrojem(naziv[k], broj[k] ?? 0, hitno[k] ?? 0)}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="hidden md:block space-y-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("panel_naslov")}>
          {GRUPE.map((g) => {
            const aktivna = g.kljuc === aktivnaGrupa.kljuc;
            const n = brojGrupe(g);
            return (
              <button
                key={g.kljuc}
                type="button"
                role="tab"
                aria-selected={aktivna}
                onClick={() => setTab(g.tabovi[0])}
                className={`min-h-10 rounded-kontrola px-4 text-sm font-semibold transition-colors ${
                  aktivna
                    ? "bg-kolo-green-700 text-white"
                    : g.kljuc === "jos"
                      // „Još nije počelo" je tiše i stoji poslednje (krug 12).
                      ? "border border-dashed border-kolo-border text-kolo-muted hover:border-kolo-green-500"
                      : "bg-kolo-surface border border-kolo-border text-kolo-text hover:border-kolo-green-500"
                }`}
              >
                {g.oznaka}
                <Lampica broj={n} />
                <Lampica broj={hitnoGrupe(g)} hitno />
              </button>
            );
          })}
        </div>
        {aktivnaGrupa.tabovi.length > 1 && (
          <div className="flex flex-wrap gap-x-1 border-b border-kolo-border">
            {aktivnaGrupa.tabovi.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                aria-current={aktivniTab === k ? "page" : undefined}
                className={`whitespace-nowrap px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                  aktivniTab === k ? "border-kolo-green-700 text-kolo-green-700" : "border-transparent text-kolo-muted hover:text-kolo-text"
                }`}
              >
                {naziv[k]}
                <Lampica broj={broj[k] ?? 0} />
                <Lampica broj={hitno[k] ?? 0} hitno />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dashboard — na vrhu ono što traži radnju (ranije samo u brojevima na
          tabovima, od kojih je pola bilo van vidnog dela trake). */}
      {aktivniTab === "danas" && (
        <section className={klaseKartice()}>
          <NaslovSekcije nivo={3}>{t("na_cekanju_naslov")}</NaslovSekcije>
          {naCekanju.filter(vidljiv).length === 0 ? (
            <p className="mt-2 text-sm text-kolo-muted">{t("na_cekanju_nista")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-kolo-border">
              {naCekanju.filter(vidljiv)
                .map((k) => (
                  <li key={k}>
                    <button
                      type="button"
                      onClick={() => setTab(k)}
                      className="flex w-full min-h-11 items-center justify-between gap-3 text-left text-sm text-kolo-text hover:text-kolo-green-700"
                    >
                      <span>{naziv[k]}</span>
                      <span className="flex items-center gap-2">
                        <Lampica broj={broj[k] ?? 0} />
                        <Lampica broj={hitno[k] ?? 0} hitno />
                        <span aria-hidden="true">→</span>
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}
      {/* Pregled: merenje vidi samo superadmin (isto proverava i ruta), stanje sistema svaki admin. */}
      {aktivniTab === "dashboard" && (viewerJeSuperadmin ? (
        <LevakTab
          idiNa={setTab}
          stanje={(zivo, osvezi) => (
            <DashboardTab data={dashboard} zivo={zivo} onRefresh={() => { router.refresh(); osvezi(); }} />
          )}
        />
      ) : (
        <DashboardTab data={dashboard} onRefresh={() => router.refresh()} />
      ))}

      {/* Programi */}
      {tab === "programi" && <AdminProgramiTab data={adminProgrami} opticaj={opticaj} sme={viewerJeSuperadmin} onDone={() => router.refresh()} />}

      {/* Evidencija doprinosa */}
      {tab === "ped" && <AdminPedTab data={adminPed} onDone={() => router.refresh()} />}

      {/* Pokrovitelji */}
      {tab === "pokrovitelji" && (
        <AdminPokroviteljiTab
          pokrovitelji={adminPokrovitelji}
          cekanje={cekanje.pokroviteljiPo}
          verifikovaniKorisnici={verifikovaniKorisnici}
          superadmin={viewerJeSuperadmin}
          onDone={() => router.refresh()}
        />
      )}

      {/* Donacije */}
      {tab === "donacije" && <DonacijeTab donacije={pendingDonacije} onDone={() => router.refresh()} />}
      {/* Donacije pravnih lica bez naloga — bez POEN-a, na rang-listi (donacije čl. 17 st. 4, set 5.1.2). */}
      {tab === "donacije" && <DonacijeBezNalogaRed />}

      {/* Prigovori */}
      {tab === "prigovori" && <PrigovoriTab prigovori={otvoreniPrigovori} onDone={() => router.refresh()} />}

      {/* Korisnici */}
      {tab === "korisnici" && <KorisniciTab users={users} onDone={() => router.refresh()} viewerJeSuperadmin={viewerJeSuperadmin} viewerId={viewerId} />}

      {/* Pijaca — moderacija oglasa (Uslovi čl. 23, 29) */}
      {tab === "pijaca" && <PijacaTab />}

      {/* Prvi oglasi — odobravanje doprinosa iz Pravilnika čl. 38 (nalozi bez potvrde). */}
      {tab === "prvi-oglasi" && <PrviOglasiTab onDone={() => router.refresh()} />}

      {/* Potvrde — POEN po potvrdi koji čeka trag učešća (dokaz stvarnosti čl. 19):
          ručni upis kao ventil + jednokratno usklađivanje zatečenih. */}
      {tab === "potvrde" && zakasnelihPoziva > 0 && (
        <Obavestenje vrsta="greska" naslov={t("zakasneli_pozivi_naslov", { broj: zakasnelihPoziva })}>
          <p>{t("zakasneli_pozivi_opis")}</p>
          <a href="/verifikacija#zahtevi" className="mt-1 inline-block font-semibold underline">{t("zakasneli_pozivi_link")}</a>
        </Obavestenje>
      )}
      {tab === "potvrde" && (
        <PotvrdeTab jeSuperadmin={viewerJeSuperadmin} onDone={() => router.refresh()} />
      )}

      {/* Razmene — prijave neispunjene razmene; odlučuje se o prepisu POEN-a. */}
      {tab === "razmene" && <RazmeneTab onDone={() => router.refresh()} />}

      {/* Nabavke — sprovođenje kolektivne nabavke (Pravilnik čl. 47). */}
      {tab === "nabavke" && <NabavkeTab onDone={() => router.refresh()} />}
      {/* Program raspodele hrane i lanac (nabavke Glave X i XI). */}
      {tab === "lanci" && <LanciTab jeSuperadmin={viewerJeSuperadmin} />}
      {tab === "zadruge" && <ZadrugeTab />}
      {tab === "domaca-hrana" && <DomacaHranaTab jeSuperadmin={viewerJeSuperadmin} onDone={() => router.refresh()} />}


      {/* Finansije */}
      {tab === "emisija" && <DonacijeTab donacije={pendingDonacije} onDone={() => router.refresh()} pocetniNacin="pseudonim" />}

      {/* Nadzor integriteta — automat (samo superadmin) */}
      {tab === "nadzor" && viewerJeSuperadmin && <NadzorTab nalazi={nadzorNalazi} />}

      {/* Odluke — nadzorni predmeti koje su otvorili nadzornici (samo superadmin) */}
      {tab === "odluke" && viewerJeSuperadmin && <OdlukeTab />}
      {tab === "tim-kola" && <TimKolaTab onDone={() => router.refresh()} />}

      {/* Osnivači */}
      {tab === "osnivaci" && <OsnivaciTab verifikovaniKorisnici={verifikovaniKorisnici} onDone={() => router.refresh()} />}

      {/* Vesti */}
      {tab === "vesti" && <VestiTab objave={blogObjave} onDone={() => router.refresh()} />}

      {/* Audit log */}
      {tab === "obavestenja" && viewerJeSuperadmin && <ObavestenjaTab />}
      {tab === "politika" && viewerJeSuperadmin && <PolitikaTab />}

      {tab === "audit" && <AuditLogTab logs={auditLogs} onRefresh={() => router.refresh()} />}

      {/* Dnevnik aktivnosti korisnika (samo superadmin) */}
      {/* Aktivnost na prvom ekranu (krug 12); vidi je samo superadmin, kao i server. */}
      {aktivniTab === "danas" && viewerJeSuperadmin && <AktivnostTab />}
    </div>
  );
}
