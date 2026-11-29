import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { ucitajStatus, jeDete, jeVerifikovan } from "@/lib/protokol/status";
import {
  jeOsnovSpiska,
  mojZahtev,
  osnoviZaSpisak,
  podaciZaSpisak,
  upisaoZrno,
  uslovRazgovoraRadiPotvrde,
  type OsnovSpiska,
} from "@/lib/protokol/zahtev-razgovor";
import KontaktObrazac from "./KontaktObrazac";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Stranica from "@/components/ui/Stranica";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("kontakt");
  return { title: t("naslov") };
}

/**
 * „Želim da me neko nazove" — ulazak na spisak za poziv (dokaz stvarnosti čl. 8
 * i 9; set 4.8.3). Ruta ostaje `/kontaktiraj-nas` (CLAUDE.md pravilo 12).
 *
 * KORISNIK dolazi na spisak radi upoznavanja. ČLAN BEZ POTVRDE koji ispunjava uslove
 * iz dokaza stvarnosti čl. 16 st. 1 dolazi na spisak radi potvrde (osnov POTVRDA; zove čuvar Kola); ako
 * ih ne ispunjava, vraća se na Potvrde, gde piše koji uslov nedostaje. Član Kola,
 * čuvar i osnivač idu na Potvrde; dete na svoju stranicu.
 * `?osnov=` bira osnov van zahteva (donacija, pokroviteljstvo, gazdinstvo iz RPG) —
 * važi samo ako ga je Fondacija utvrdila, inače je osnov zahtev za razgovor.
 */
export default async function KontaktirajNasPage({
  searchParams,
}: {
  searchParams: Promise<{ osnov?: string | string[]; izmena?: string | string[] }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const t = await getTranslations("kontakt");

  const status = await ucitajStatus(session.user.id);
  if (!status) redirect("/login");
  if (jeDete(status)) redirect("/prijatelji");
  const radiPotvrde = status === "CLAN_BEZ_POTVRDE";
  if (radiPotvrde) {
    const uslov = await uslovRazgovoraRadiPotvrde(session.user.id);
    if (!uslov.ok) redirect("/verifikacija#nazove");
  } else if (jeVerifikovan(status)) redirect("/verifikacija#zahtevi");

  const [moj, osnovi, profil, sp, upisnikZrna] = await Promise.all([
    mojZahtev(session.user.id),
    osnoviZaSpisak(session.user.id),
    podaciZaSpisak(session.user.id),
    searchParams,
    // Upisniku ZRNA koji traži potvrdu rok je kraći (čl. 11 st. 2) — kartica stanja
    // ga izvodi iz pravila (`rokPoziva`).
    radiPotvrde ? upisaoZrno(session.user.id) : Promise.resolve(false),
  ]);
  const izmena = (Array.isArray(sp.izmena) ? sp.izmena[0] : sp.izmena) === "1";
  const trazeni = Array.isArray(sp.osnov) ? sp.osnov[0] : sp.osnov;
  const osnov: OsnovSpiska = radiPotvrde
    ? "POTVRDA"
    : jeOsnovSpiska(trazeni) && osnovi.includes(trazeni)
      ? trazeni
      : moj && moj.osnov !== "ZAHTEV" && osnovi.includes(moj.osnov)
        ? moj.osnov
        : "ZAHTEV";

  return (
    <Stranica className="py-6">
      <div className="space-y-2">
        <NaslovStranice
          naslov={radiPotvrde ? t("naslov_potvrda") : t("naslov")}
          opis={
            radiPotvrde ? (
              t("uvod_potvrda")
            ) : osnov === "ZAHTEV" ? (
              t("uvod")
            ) : (
              <>
                {t(`osnov_${osnov.toLowerCase()}`)} {t("uvod_osnov")}
              </>
            )
          }
        />
      </div>
      {/* Ko je već na spisku prvo vidi karticu stanja (od kada je na spisku i do kada
          ga član Kola zove); obrazac se otvara tek na „Izmeni podatke". Obavezno
          obaveštenje pre ulaska (dokaz stvarnosti čl. 9 st. 1) stoji iznad obrasca
          kad god je obrazac otvoren — i pri izmeni, jer se pristanak daje ponovo. */}
      <KontaktObrazac
        osnov={osnov}
        pocetno={{
          imePrezime: profil.imePrezime,
          mesto: profil.mesto || moj?.mesto || "",
          opis: moj?.opis ?? "",
          dostupnost: moj?.dostupnost ?? "",
          telefon: profil.telefon || moj?.telefon || "",
        }}
        imeUpisano={profil.imeUpisano}
        poslat={!!moj}
        naSpiskuOd={moj?.createdAt ?? null}
        upisnikZrna={upisnikZrna}
        otvoriIzmenu={izmena}
        obavestenje={
          <div className="space-y-2">
            <p className="text-sm text-kolo-text">{radiPotvrde ? t("obavestenje_potvrda") : t("obavestenje")}</p>
            <p className="text-xs text-kolo-muted">{t("ne_potvrdjuje")}</p>
          </div>
        }
      />
    </Stranica>
  );
}
