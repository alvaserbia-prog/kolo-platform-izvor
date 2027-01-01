import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { mojiUpisi } from "@/lib/protokol/upis-pokrovitelja";
import { davaociZaposlenog } from "@/lib/protokol/pokroviteljstvo-dobrima";
import { pripremeKorisnika } from "@/lib/protokol/priprema-pokroviteljstva";
import LogotipPokrovitelja from "@/components/LogotipPokrovitelja";
import ProveraVaucera from "@/components/pokroviteljstvo/ProveraVaucera";
import UkloniSaRangListe from "./UkloniSaRangListe";
import PotvrdePartnerstva from "./PotvrdePartnerstva";
import { izvrsenjaZaOvlascenog } from "@/lib/protokol/partnerstvo";
import Kartica from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import NaslovStranice from "@/components/ui/NaslovStranice";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import ZakljucanModul from "@/components/ui/ZakljucanModul";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("postaniPokrovitelj");
  return { title: `${t("naslov")} — KOLO` };
}

/**
 * „Moje firme i gazdinstva“ (Pravilnik o pokroviteljstvu i donacijama čl. 15–36): upisi koje
 * korisnik vodi i dugme za nov upis. Prijave se podnose na strani upisa.
 *
 * 🔴 Deo je zatvoren onome ko nije u Kolu (odluka vlasnika 24.12.2026, br. 13); pripadnost se
 * čita iz baze. Kandidat koji ima raniji upis i dalje vidi taj upis, da može da ga izmeni ili
 * obriše — nov upis, vaučere i prijave server mu odbija.
 *
 * Adresa `/postani-pokrovitelj` ostaje (stari linkovi iz obaveštenja i mejlova).
 */
export default async function PokroviteljstvoPage() {
  const session = await sesija();
  if (!session) redirect("/login");
  const t = await getTranslations("postaniPokrovitelj");

  const [ja, upisi, pripreme, izvrsenjaZaPotvrdu, davaoci] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { verified: true } }),
    mojiUpisi(session.user.id),
    pripremeKorisnika(session.user.id),
    // Set 5.1.2 — izvršenja partnerstva koja potvrđuje lice koje je direktor ovlastio (donacije čl. 40 st. 1).
    izvrsenjaZaOvlascenog(session.user.id),
    davaociZaposlenog(session.user.id),
  ]);
  const uKolu = !!ja?.verified;
  const zivi = upisi.filter((u) => !u.obrisanAt);
  const obrisani = upisi.filter((u) => u.obrisanAt);
  // Dugme „Očitaj vaučer“ (425, Z14) na vrhu vidi ko vodi odobren upis; radnik ga ima
  // uz svaku firmu za koju očitava (donacije čl. 32 st. 3). Ovlašćenje proverava server.
  const ocitava = zivi.some((u) => u.status === "ODOBREN");

  const STATUS: Record<string, string> = {
    NA_PROVERI: t("upis_status_na_proveri"),
    ODOBREN: t("upis_status_odobren"),
    ODBIJEN: t("upis_status_odbijen"),
  };

  return (
    <Stranica>
      <NaslovStranice naslov={t("naslov")} opis={uKolu ? t("opis") : undefined} />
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
      {uKolu ? (
        <Link href="/postani-pokrovitelj/upis" className={klaseDugmeta()}>
          {t("upis_dugme")}
        </Link>
      ) : (
        <ZakljucanModul poruka={t("samo_u_kolu")} />
      )}

      {davaoci.length > 0 && (
        <Kartica as="section" className="space-y-3">
          <NaslovSekcije>{t("ocitavam_naslov")}</NaslovSekcije>
          <ul className="space-y-4">
            {davaoci.map((d) => (
              <li key={d.upisId} className="space-y-2">
                <p className="flex items-center gap-3 text-sm font-medium text-kolo-text">
                  <LogotipPokrovitelja url={d.logoUrl} velicina={32} />
                  {d.naziv}
                </p>
                <ProveraVaucera samoDugme />
              </li>
            ))}
          </ul>
        </Kartica>
      )}

      <section className="space-y-3">
        {zivi.length === 0 ? (
          uKolu && (
            <Kartica>
              <p className="text-sm text-kolo-muted">{t("moje_firme_prazno")}</p>
            </Kartica>
          )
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

      <p className="text-sm">
        <Link href="/pokrovitelji" className="inline-flex min-h-10 items-center font-medium text-kolo-green-700 hover:underline">{t("ranglista_link")}</Link>
      </p>
    </Stranica>
  );
}
