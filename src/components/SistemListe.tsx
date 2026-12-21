"use client";

/**
 * Spiskovi koje dele /sistem i /pocetna — razmene i zapisi Protokola.
 *
 * 🔴 Jedna komponenta, ne dve kopije. Početna od 2026-09-22 otvara iste spiskove
 * ispod svojih kartica; prepisan spisak bi se razišao sa ovim pri prvoj sledećoj
 * izmeni (isto pravilo po kome se tabele nivoa ne prepisuju u ekrane), a razišao
 * bi se baš na pravilu vidljivosti: pseudonim u evidenciji doprinosa vidi samo
 * potvrđen član (Pravilnik čl. 56, Politika čl. 11 st. 4), i to pravilo nosi `Ucesnik`.
 */

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import Pseudonim from "@/components/Pseudonim";
import KorisnikAvatar from "@/components/KorisnikAvatar";
import { profilHref } from "@/lib/profil-link";
import Kartica, { klaseKartice } from "@/components/ui/Kartica";
import PraznoStanje from "@/components/ui/PraznoStanje";

export interface Transakcija {
  id: string;
  amount: number;
  type: string;
  description: string | null;
  createdAt: string;
  /**
   * `null` znači da strana NE SME da se prikaže posmatraču — spisak tada nosi
   * „—". `/api/pocetna/liste` i `/sistem` tako maskiraju strane korisniku van
   * Kola na serveru, pa pseudonimi uopšte ne stignu do pregledača.
   */
  fromPseudonim: string | null;
  fromId: string | null;
  toPseudonim: string | null;
  toId: string | null;
  /**
   * Samo u spisku razmena: red je uzet vaučer (odluka vlasnika 07.12.2026), pa druga
   * strana nije lice nego vaučer — vidi `DrugaStranaRazmene`.
   */
  vaucer?: boolean;
}

export interface Clan {
  id: string;
  pseudonim: string;
  verified: boolean;
  /** Maloletni nalog — nosi svoj pečat, ne „bez potvrde" (vidi ClanRed). */
  avatar: string | null;
  balance: number;
  krug: string | null;
  location: string | null;
  createdAt: string;
}

// ── Strana u zapisu ───────────────────────────────────────────────────────────

/**
 * Strana u zapisu — pseudonim, „—" ili naziv Protokola.
 *
 * Pseudonim u evidenciji doprinosa vidi SAMO potvrđen član (Pravilnik čl. 56,
 * Politika čl. 11 st. 4). Nov član vidi vreme, iznos i opis zapisa, a strane ne — i to
 * u sva tri spiska na Sistemu. Do 2026-09-02 su spisak razmena i spisak prepisa
 * to poštovali, a spisak zapisa Protokola nije: linka nije bilo, ali je pseudonim
 * stajao kao običan tekst, pa je pravilo važilo na dva mesta od tri. Otud jedna
 * komponenta za svih šest mesta — da se sledeći put ne razmimoiđu.
 *
 * Sam Protokol nije osoba (`id === null`) i njegovo ime se NE krije: bez njega bi
 * red glasio „— → —" i ne bi značio ništa.
 *
 * 🔴 `pseudonim === null` je treće stanje i znači da ime NIJE ni stiglo do
 * pregledača: ruta `/api/pocetna/liste` strane maskira na serveru, pa nov član
 * pseudonim ne dobija ni u mrežnom odgovoru. Prikaz je isti („—") kao kad
 * maskira `verified`, a razlika je u tome dokle podatak stiže.
 */
export function Ucesnik({
  id,
  pseudonim,
  verified,
  className = "",
}: {
  id: string | null;
  pseudonim: string | null;
  verified: boolean;
  className?: string;
}) {
  if (pseudonim === null) return <span className={`text-kolo-muted ${className}`}>—</span>;
  if (!id) {
    return (
      <span className={`text-kolo-muted truncate ${className}`}>
        <Pseudonim>{pseudonim}</Pseudonim>
      </span>
    );
  }
  if (!verified) return <span className={`text-kolo-muted ${className}`}>—</span>;
  return (
    <Link
      href={profilHref({ id, pseudonim })}
      className={`text-kolo-green-700 hover:underline truncate ${className}`}
    >
      <Pseudonim>{pseudonim}</Pseudonim>
    </Link>
  );
}

/**
 * Druga strana u spisku razmena. Kod prepisa je to primalac; kod uzetog vaučera
 * POEN se poništava u korist Protokola, ali je razmena sa davaocem dobra, pa red
 * kaže „uzet vaučer“ (opis i davalac stoje u opisu zapisa, dok ih pristanak drži).
 */
export function DrugaStranaRazmene({
  tx,
  verified,
  className = "",
}: {
  tx: Transakcija;
  verified: boolean;
  className?: string;
}) {
  const t = useTranslations("sistem");
  if (tx.vaucer) return <span className={`text-kolo-muted truncate ${className}`}>{t("razmena_vaucer")}</span>;
  return <Ucesnik id={tx.toId} pseudonim={tx.toPseudonim} verified={verified} className={className} />;
}

// ── Zapisi Protokola ──────────────────────────────────────────────────────────

/**
 * Spisak zapisa Protokola — sve što nije prepis između korisnika.
 *
 * Stoji ispod kartice „Ukupno POENA" i na /sistem i na /pocetna, pa je jedna
 * komponenta: dva prepisa bi se razišla na pravilu vidljivosti iz `Ucesnik`.
 */
export function ProtokolLista({
  protokolTx,
  verified,
}: {
  protokolTx: Transakcija[];
  verified: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");
  return (
    <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
      <div className="px-5 py-3 border-b border-kolo-border flex justify-between items-center">
        <p className="text-sm font-semibold text-kolo-text">{t("protokol_tx_naslov")}</p>
        <p className="text-xs text-kolo-muted">{protokolTx.length} {t("ukupno")}</p>
      </div>
      {protokolTx.length === 0 ? (
        <div className="p-6 text-center text-sm text-kolo-muted">{t("nema_tx")}</div>
      ) : (
        <>
          <div className="hidden sm:grid grid-cols-[9rem_1fr_1.5rem_1fr_7rem] gap-x-3 px-4 py-2 border-b border-kolo-border bg-kolo-bg">
            <span className="text-xs font-semibold text-kolo-muted">{t("vreme")}</span>
            <span className="text-xs font-semibold text-kolo-muted">{t("posalje")}</span>
            <span />
            <span className="text-xs font-semibold text-kolo-muted">{t("primalac")}</span>
            <span className="text-xs font-semibold text-kolo-muted text-right">{t("iznos")}</span>
          </div>
          {protokolTx.map((tx, i) => (
            <div
              key={tx.id}
              className={`px-4 py-2.5 ${i < protokolTx.length - 1 ? "border-b border-kolo-border/30" : ""}`}
            >
              {/* Desktop grid */}
              <div className="hidden sm:grid grid-cols-[9rem_1fr_1.5rem_1fr_7rem] gap-x-3 items-center">
                <p className="text-sm text-kolo-muted leading-tight">
                  {new Date(tx.createdAt).toLocaleString(intlTag(locale), {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit", minute: "2-digit",
                  })}
                </p>
                <div className="min-w-0">
                  <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} className="text-base block" />
                </div>
                <span className="text-base font-bold text-kolo-muted text-center leading-none">→</span>
                <div className="min-w-0">
                  <Ucesnik id={tx.toId} pseudonim={tx.toPseudonim} verified={verified} className="text-base block" />
                </div>
                <span className="text-base font-bold text-kolo-text text-right">
                  {tx.amount.toLocaleString(intlTag(locale))}
                </span>
              </div>
              {/* Mobilna kartica */}
              <div className="sm:hidden space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 flex items-center gap-1.5 text-sm">
                    <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} />
                    <span className="text-kolo-muted shrink-0">→</span>
                    <Ucesnik id={tx.toId} pseudonim={tx.toPseudonim} verified={verified} />
                  </div>
                  <span className="font-bold text-kolo-text shrink-0 text-sm">{tx.amount.toLocaleString(intlTag(locale))}</span>
                </div>
                <p className="text-xs text-kolo-muted">
                  {new Date(tx.createdAt).toLocaleString(intlTag(locale), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              {tx.description && (
                <p className="mt-0.5 text-xs text-kolo-muted/70 truncate sm:pl-[9.75rem]">{tx.description}</p>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ── Razmene (prepisi između korisnika i uzeti vaučeri) ────────────────────────

/**
 * Sekcija kartice „Razmene" — prepisi između korisnika i uzeti vaučeri (od
 * 07.12.2026), isto što kartica broji.
 *
 * Filter (sve | Protokol | između članova) je uklonjen: kartica iznad broji samo
 * prepise, pa je spisak koji uz nju ume da prikaže i zapise Protokola govorio
 * nešto drugo nego broj na koji je čovek kliknuo. Zapisi Protokola imaju svoje
 * mesto — karticu „Ukupno POENA" (opticaj).
 */
export function TransakcijeSekcija({
  razmene,
  verified,
}: {
  razmene: Transakcija[];
  verified: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("sistem");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <span className="ml-auto text-xs text-kolo-muted self-center">
          {t("transakcija_count", { count: razmene.length })}
        </span>
      </div>

      {razmene.length === 0 ? (
        <Kartica>
          <PraznoStanje naslov={t("nema_tx")} />
        </Kartica>
      ) : (
        <div className={`${klaseKartice({ padding: "nema" })} overflow-hidden`}>
          {/* Zaglavlje */}
          <div className="hidden sm:grid grid-cols-[9rem_1fr_1.5rem_1fr_7rem] gap-x-3 px-4 py-2 border-b border-kolo-border bg-kolo-bg">
            <span className="text-xs font-semibold text-kolo-muted">{t("vreme")}</span>
            <span className="text-xs font-semibold text-kolo-muted">{t("posalje")}</span>
            <span />
            <span className="text-xs font-semibold text-kolo-muted">{t("primalac")}</span>
            <span className="text-xs font-semibold text-kolo-muted text-right">{t("iznos")}</span>
          </div>
          {razmene.map((tx, i) => (
            <div
              key={tx.id}
              className={`px-4 py-2.5 ${i < razmene.length - 1 ? "border-b border-kolo-border/30" : ""}`}
            >
              {/* Desktop grid */}
              <div className="hidden sm:grid grid-cols-[9rem_1fr_1.5rem_1fr_7rem] gap-x-3 items-center">
                {/* Vreme */}
                <p className="text-sm text-kolo-muted leading-tight">
                  {new Date(tx.createdAt).toLocaleString(intlTag(locale), {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit", minute: "2-digit",
                  })}
                </p>
                {/* Pošiljalac */}
                <div className="min-w-0">
                  <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} className="text-base block" />
                </div>
                {/* Strelica */}
                <span className="text-base font-bold text-kolo-muted text-center leading-none">→</span>
                {/* Primalac */}
                <div className="min-w-0">
                  <DrugaStranaRazmene tx={tx} verified={verified} className="text-base block" />
                </div>
                {/* Iznos */}
                <span className="text-base font-bold text-kolo-text text-right">
                  {tx.amount.toLocaleString(intlTag(locale))}
                </span>
              </div>
              {/* Mobilna kartica */}
              <div className="sm:hidden space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 flex items-center gap-1.5 text-sm">
                    <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} />
                    <span className="text-kolo-muted shrink-0">→</span>
                    <DrugaStranaRazmene tx={tx} verified={verified} />
                  </div>
                  <span className="font-bold text-kolo-text shrink-0 text-sm">{tx.amount.toLocaleString(intlTag(locale))}</span>
                </div>
                <p className="text-xs text-kolo-muted">
                  {new Date(tx.createdAt).toLocaleString(intlTag(locale), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              {/* Opis transakcije */}
              {tx.description && (
                <p className="mt-0.5 text-xs text-kolo-muted/70 truncate sm:pl-[9.75rem]">{tx.description}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
