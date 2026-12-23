import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { mojiUpisi } from "@/lib/protokol/upis-pokrovitelja";
import { davaociZaposlenog } from "@/lib/protokol/pokroviteljstvo-dobrima";
import { pripremeKorisnika } from "@/lib/protokol/priprema-pokroviteljstva";
import LogotipPokrovitelja from "@/components/LogotipPokrovitelja";
import ProveraVaucera from "@/components/pokroviteljstvo/ProveraVaucera";
import UkloniSaRangListe from "./UkloniSaRangListe";
import PotvrdePartnerstva from "./PotvrdePartnerstva";
import { razlogZatvorenogDela } from "@/lib/protokol/drzava";
import { izvrsenjaZaOvlascenog } from "@/lib/protokol/partnerstvo";
import Kartica from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import ZakljucanModul from "@/components/ui/ZakljucanModul";

export const metadata = { title: "Pokroviteljstvo — KOLO" };

/**
 * Pokroviteljstvo (Pravilnik o pokroviteljstvu i donacijama čl. 15–36).
 *
 * Kratko objašnjenje (novac; roba i usluge), „Moje firme i gazdinstva" — upisi u
 * evidenciju pokrovitelja koje korisnik vodi (čl. 16) — i dugme za nov upis. Iz
 * odobrenog upisa se, na stranici pokrovitelja, podnose prijave. Zaposleni koga je
 * pokrovitelj odredio ovde vidi „Firme za koje potvrđujem vaučere" i proveru koda.
 *
 * Adresa `/postani-pokrovitelj` ostaje (stari linkovi iz obaveštenja i mejlova).
 */
export default async function PokroviteljstvoPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const t = await getTranslations("postaniPokrovitelj");

  const [upisi, davaoci, pripreme, izvrsenjaZaPotvrdu, novacZatvoren] = await Promise.all([
    mojiUpisi(session.user.id), davaociZaposlenog(session.user.id), pripremeKorisnika(session.user.id),
    // Set 5.1.2 — izvršenja partnerstva koja potvrđuje lice koje je direktor ovlastio (donacije čl. 40 st. 1).
    izvrsenjaZaOvlascenog(session.user.id),
    razlogZatvorenogDela(session.user.id, "POKROVITELJSTVO"),
  ]);
  const novacOtvoren = !novacZatvoren;
  const zivi = upisi.filter((u) => !u.obrisanAt);
  const obrisani = upisi.filter((u) => u.obrisanAt);
  // Dugme „Očitaj vaučer“ (425, Z14) vide samo oni koji očitavaju: ko vodi odobren upis
  // i zaposleni koga je pokrovitelj odredio. Ovlašćenje i dalje proverava server.
  const ocitava = zivi.some((u) => u.status === "ODOBREN") || davaoci.length > 0;
  // Potvrda stvarnosti nije uslov za upis (set 4.8.0): novčano pokroviteljstvo i samo
  // potvrđuje podnosioca (dokaz stvarnosti čl. 8 st. 1 t. 3); prijavu dobara kandidat
  // Kola podnosi samo kao lice iz registra (čl. 28 st. 1, set 5.1.2).

  const STATUS: Record<string, string> = {
    NA_PROVERI: t("upis_status_na_proveri"),
    ODOBREN: t("upis_status_odobren"),
    ODBIJEN: t("upis_status_odbijen"),
  };

  return (
    <Stranica>
      <NaslovStranice naslov={t("naslov")} opis={t("opis")} />
      {ocitava && <ProveraVaucera samoDugme />}
      {/* Upis koji je pripremila Fondacija (donacije čl. 16 st. 6, set 5.1.2) čeka prihvatanje. */}
      {pripreme.length > 0 && (
        <Kartica as="section" className="space-y-2">
          <NaslovSekcije opis={t("priprema_spisak_opis")}>{t("priprema_spisak_naslov")}</NaslovSekcije>
          <ul className="space-y-2">
            {pripreme.map((p) => (
              <li key={p.id}>
                <Link href={`/postani-pokrovitelj/priprema/${p.id}`} className="flex min-h-10 items-center text-sm font-medium text-kolo-text hover:underline">
                  {p.naziv}
                </Link>
              </li>
            ))}
          </ul>
        </Kartica>
      )}
      {/* Prvo radnja (odluka vlasnika 02.11.2026): upis odmah ispod uvoda. */}
      <Link href="/postani-pokrovitelj/upis" className={klaseDugmeta()}>
        {t("upis_dugme")}
      </Link>

      <div className="grid gap-3 sm:grid-cols-2">
        {/* Licu van Srbije novčano pokroviteljstvo nije otvoreno, pa se i ne objašnjava. */}
        {novacOtvoren && (
          <Kartica padding="sm">
            <NaslovSekcije nivo={3}>{t("objasnjenje_novac_naslov")}</NaslovSekcije>
            <p className="mt-1 text-sm text-kolo-muted">{t("objasnjenje_novac")}</p>
          </Kartica>
        )}
        <Kartica padding="sm" className={novacOtvoren ? "" : "sm:col-span-2"}>
          <NaslovSekcije nivo={3}>{t("objasnjenje_dobra_naslov")}</NaslovSekcije>
          <p className="mt-1 text-sm text-kolo-muted">{t("objasnjenje_dobra")}</p>
        </Kartica>
        {/* Nalaz građana (24.10.2026): „Šta ja dobijam?“ — samo ono što je tačno (donacije čl. 26). */}
        <Kartica padding="sm" className="sm:col-span-2">
          <NaslovSekcije nivo={3}>{t("sta_dobija_naslov")}</NaslovSekcije>
          <p className="mt-1 text-sm text-kolo-muted">{t("sta_dobija_tekst")}</p>
        </Kartica>
      </div>

      {/* Novčano pokroviteljstvo nikad nije zaključano; prijavu dobara korisnik koji nije u
          Kolu podnosi samo kao lice iz registra (donacije čl. 28 st. 1, set 5.1.2). */}
      {!session.user.verified && (
        <ZakljucanModul poruka={t("dobra_zakljucano")} />
      )}

      <section className="space-y-3">
        <NaslovSekcije>{t("moje_firme_naslov")}</NaslovSekcije>
        {zivi.length === 0 ? (
          <Kartica>
            <p className="text-sm text-kolo-muted">{t("moje_firme_prazno")}</p>
          </Kartica>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {zivi.map((u) => (
              <li key={u.id}>
                <Kartica href={`/postani-pokrovitelj/${u.id}`} padding="sm" className="flex items-center gap-3">
                  <LogotipPokrovitelja url={u.logoUrl} velicina={48} />
                  <span className="min-w-0">
                    <span className="block font-semibold text-kolo-text truncate">{u.naziv}</span>
                    <span className="block text-xs text-kolo-muted">
                      {u.vrsta === "GAZDINSTVO" ? t("upis_vrsta_gazdinstvo") : t("upis_vrsta_firma")}
                    </span>
                    <span className={`block text-xs font-semibold mt-1 ${u.status === "ODOBREN" ? "text-kolo-green-700" : u.status === "ODBIJEN" ? "text-kolo-danger" : "text-kolo-gold-700"}`}>
                      {STATUS[u.status]}
                      {u.izmenaPodnetaAt && ` · ${t("upis_izmena_na_proveri")}`}
                    </span>
                  </span>
                </Kartica>
              </li>
            ))}
          </ul>
        )}
        {/* Obrisan upis: doprinosi ostaju na rang-listi; na zahtev korisnika koji je
            vodio upis pokrovitelj se uklanja i sa nje (čl. 18 st. 4). */}
        {obrisani.length > 0 && (
          <div className="rounded-kontrola bg-kolo-bg p-4 space-y-2">
            <NaslovSekcije nivo={3} opis={t("obrisani_opis")}>{t("obrisani_naslov")}</NaslovSekcije>
            <ul className="space-y-2">
              {obrisani.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-kolo-text">{u.naziv}</span>
                  <UkloniSaRangListe upisId={u.id} naziv={u.naziv} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {izvrsenjaZaPotvrdu.length > 0 && <PotvrdePartnerstva izvrsenja={izvrsenjaZaPotvrdu} />}

      {davaoci.length > 0 && (
        <section className="space-y-3">
          <Kartica className="space-y-2">
            <NaslovSekcije opis={t("potvrdjujem_opis")}>{t("potvrdjujem_naslov")}</NaslovSekcije>
            <ul className="space-y-2">
              {davaoci.map((d) => (
                <li key={d.upisId} className="flex items-center gap-3 text-sm text-kolo-text">
                  <LogotipPokrovitelja url={d.logoUrl} velicina={32} />
                  {d.naziv}
                </li>
              ))}
            </ul>
          </Kartica>
          <ProveraVaucera />
        </section>
      )}

      <p className="text-sm">
        <Link href="/pokrovitelji" className="inline-flex min-h-10 items-center font-medium text-kolo-green-700 hover:underline">{t("ranglista_link")}</Link>
      </p>

      {/* Nivoa pokrovitelja više nema (odluka vlasnika 18.12.2026): za svaki dinar jedan
          POEN, dobra 1,00, osim hrane (donacije čl. 22). To kaže „Šta dobija“ iznad. */}
    </Stranica>
  );
}
