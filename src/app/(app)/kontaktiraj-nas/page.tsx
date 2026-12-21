import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import { ucitajStatus, jeVerifikovan } from "@/lib/protokol/status";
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
import { prisma } from "@/lib/prisma";
import { ROK_POZIVA_DANA } from "@/lib/potvrda-clana-pravila";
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
  searchParams: Promise<{ osnov?: string | string[]; izmena?: string | string[]; oglas?: string | string[] }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const t = await getTranslations("kontakt");

  const status = await ucitajStatus(session.user.id);
  if (!status) redirect("/login");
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
  // `?oglas=` sa ekrana posle objave prvog oglasa (29.11.2026): obrazac se popunjava
  // iz SOPSTVENOG oglasa (šta nudi, mesto, telefon), da čovek ne kuca isto dvaput.
  // Samo kad još nije na spisku i samo prazna polja; oglas mora biti njegov.
  const oglasId = Array.isArray(sp.oglas) ? sp.oglas[0] : sp.oglas;
  const izOglasa =
    !moj && typeof oglasId === "string" && oglasId
      ? await prisma.marketplaceListing.findFirst({
          where: { id: oglasId, sellerId: session.user.id },
          select: { title: true, location: true, phone: true },
        })
      : null;
  const trazeni = Array.isArray(sp.osnov) ? sp.osnov[0] : sp.osnov;
  const osnov: OsnovSpiska = radiPotvrde
    ? "POTVRDA"
    : jeOsnovSpiska(trazeni) && osnovi.includes(trazeni)
      ? trazeni
      : moj && moj.osnov !== "ZAHTEV" && osnovi.includes(moj.osnov)
        ? moj.osnov
        : "ZAHTEV";

  return (
    <Stranica className="py-4 sm:py-6">
      <NaslovStranice
        naslov={radiPotvrde ? t("naslov_potvrda") : t("naslov")}
        opis={
          radiPotvrde
            ? t("uvod_potvrda")
            : osnov === "ZAHTEV"
              ? t("uvod", { rok: ROK_POZIVA_DANA })
              : `${t(`osnov_${osnov.toLowerCase()}`)} ${t("uvod_osnov", { rok: ROK_POZIVA_DANA })}`
        }
      />
      {/* Zašto razgovor (odluka vlasnika 29.11.2026): poverenje i pravila, i šta se u
          Kolu dobija. Ranije je stranica tražila ime i broj pre nego što kaže zašto
          (simulirani korisnici: „šta dobijam, ne piše" → odustajanje). */}
      {/* 172 (20.12.2026): isti tekst u jednom pasusu, da obrazac počne na prvom ekranu
          telefona; šta se u Kolu dobija stoji odmah ispod, sitnije. */}
      {!moj && (
        <div className="mb-3 space-y-1.5 text-sm leading-relaxed text-kolo-text">
          <p>
            <span className="font-semibold">{t("zasto_naslov")}: </span>
            {t("zasto")} {radiPotvrde ? t("zasto_potvrda") : t("zasto_razgovor")}{" "}
            {/* Uvođenje, odnosno potvrda, može i tokom razgovora (dokaz stvarnosti čl. 12
                st. 2, set 5.2.2: „u razgovoru", trenutak se ne određuje). */}
            {radiPotvrde ? t("zasto_potvrda_kod") : t("zasto_kod")}
          </p>
          {!radiPotvrde && <p className="text-kolo-muted">{t("u_kolu")}</p>}
        </div>
      )}
      {/* Ko je već na spisku prvo vidi karticu stanja (od kada je na spisku i do kada
          ga zovu); obrazac se otvara tek na „Izmeni podatke". Obaveštenje pre ulaska
          (dokaz stvarnosti čl. 9 st. 1) obrazac nosi sam, uz kućicu pristanka. */}
      <KontaktObrazac
        osnov={osnov}
        pocetno={{
          imePrezime: profil.imePrezime,
          mesto: profil.mesto || moj?.mesto || izOglasa?.location || "",
          opis: moj?.opis ?? izOglasa?.title ?? "",
          dostupnost: moj?.dostupnost ?? "",
          telefon: profil.telefon || moj?.telefon || izOglasa?.phone || "",
        }}
        imeUpisano={profil.imeUpisano}
        poslat={!!moj}
        naSpiskuOd={moj?.createdAt ?? null}
        upisnikZrna={upisnikZrna}
        otvoriIzmenu={izmena}
      />
    </Stranica>
  );
}
