"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { StanjeNaSpisku } from "@/components/verifikacija/ZelimDaMeNekoNazove";
import PokaziKodDugme from "@/components/verifikacija/PokaziKodDugme";

/**
 * „Tvoja tri koraka" — Početna kandidata Kola (29.11.2026, posle
 * simuliranih korisnika; docs/provera-teksta/simulirani-korisnici-2026-11-29.md).
 *
 * Isti put kao vodič: Nalog → Prvi oglas → Upoznavanje. Kartica nosi STANJE: posle
 * objave kaže da oglas čeka odobrenje, a posle zahteva za poziv kaže do kog dana
 * će korisnika nazvati član Kola (dokaz stvarnosti čl. 11 st. 3 traži da se rok
 * prikaže) i da mu tada treba kod — član Kola ga uvodi unosom koda koji mu
 * korisnik izdiktira (`izvrsiVerifikaciju`). Ranije je Početna i posle poslatog
 * zahteva pisala „Još nisi u Kolu." sa istim dugmetom.
 */
export default function TvojaTriKoraka({
  imaPonudu,
  prviOglas,
  zahtevOd,
  iznosOglasa,
  pozivnicaCeka = null,
}: {
  /** Pozivnica (463): nadimak pozivaoca dok pozvani čeka da on označi da se poznaju. */
  pozivnicaCeka?: string | null;
  /** Korisnik je objavio bar jedan oglas kojim nudi (u bilo kom stanju). */
  imaPonudu: boolean;
  /** Stanje doprinosa za prvi oglas (Pravilnik čl. 38), ako je zabeležen. */
  prviOglas: "CEKA" | "ODOBREN" | null;
  /** Kada je korisnik ušao na spisak za poziv; `null` ako nije na spisku. */
  zahtevOd: string | null;
  iznosOglasa: string;
}) {
  const t = useTranslations("pocetna");
  const tp = useTranslations("pozivnica");

  return (
    <Kartica padding="lg">
      <NaslovSekcije>{t("dva_koraka_naslov")}</NaslovSekcije>
      <ol className="mt-4 space-y-5">
        <Korak broj={1} gotovo={imaPonudu} naslov={t("korak_oglas")}>
          {!imaPonudu ? (
            <>
              <p className="text-sm text-kolo-text">{t("korak_oglas_opis", { iznos: iznosOglasa })}</p>
              <Link href="/pijaca/novi-oglas" className={klaseDugmeta() + " mt-3"}>
                {t("korak_oglas_dugme")}
              </Link>
            </>
          ) : (
            <p className="text-sm text-kolo-muted">
              {prviOglas === "CEKA" ? t("korak_oglas_ceka", { iznos: iznosOglasa }) : t("korak_oglas_objavljen")}
            </p>
          )}
        </Korak>

        <Korak broj={2} gotovo={false} naslov={t("korak_upoznavanje")}>
          {zahtevOd ? (
            <>
              <StanjeNaSpisku od={zahtevOd} />
              <p className="mt-1 text-sm text-kolo-text">{t("korak_upoznavanje_kod")}</p>
              {/* Kod se otvara na mestu, u prozoru (isto dugme kao u zaglavlju Potvrda). */}
              <PokaziKodDugme tekst={t("korak_upoznavanje_pokazi_kod")} className="mt-3" />
            </>
          ) : (
            <>
              <p className="text-sm text-kolo-text">
                {pozivnicaCeka ? tp("ceka_kratko", { pseudonim: pozivnicaCeka }) : t("korak_upoznavanje_opis")}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href="/kontaktiraj-nas"
                  className={klaseDugmeta({ varijanta: imaPonudu ? "primarno" : "sekundarno" })}
                >
                  {t("dugme_nazove")}
                </Link>
                <PokaziKodDugme tekst={t("korak_upoznavanje_poznajem")} />
              </div>
            </>
          )}
        </Korak>
      </ol>
    </Kartica>
  );
}

function Korak({
  broj,
  gotovo,
  naslov,
  children,
}: {
  broj: number;
  gotovo: boolean;
  naslov: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className={`flex size-7 flex-none items-center justify-center rounded-full text-sm font-bold ${
          gotovo ? "bg-kolo-green-700 text-white" : "border-2 border-kolo-border text-kolo-muted"
        }`}
      >
        {gotovo ? "✓" : broj}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-kolo-text">{naslov}</p>
        <div className="mt-1">{children}</div>
      </div>
    </li>
  );
}
