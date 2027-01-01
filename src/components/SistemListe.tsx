"use client";

/**
 * Spisak zapisa ispod kartica na /sistem — razmene, zapisi Protokola i svi zapisi.
 *
 * 🔴 Jedna komponenta, ne tri kopije: prepisan spisak bi se razišao pri prvoj sledećoj
 * izmeni, i to baš na pravilu vidljivosti: pseudonim u evidenciji doprinosa vidi samo
 * potvrđen član (Pravilnik čl. 56, Politika čl. 11 st. 4), i to pravilo nosi `Ucesnik`.
 */

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { intlTag } from "@/lib/format";
import Pseudonim from "@/components/Pseudonim";
import { profilHref } from "@/lib/profil-link";
import { IznosZapisa } from "@/components/Mera";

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

// ── Spisak zapisa ─────────────────────────────────────────────────────────────

/**
 * Redovi spiska zapisa: ko → kome, iznos, vreme i opis. Isti red nose razmene, zapisi
 * Protokola i „Svi zapisi", da se pravilo vidljivosti iz `Ucesnik` ne raziđe.
 */
export function SpisakZapisa({ zapisi, verified }: { zapisi: Transakcija[]; verified: boolean }) {
  const locale = useLocale();
  return (
    <ul>
      {zapisi.map((tx) => (
        <li key={tx.id} className="border-b border-kolo-border/40 py-2.5 last:border-b-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
              <Ucesnik id={tx.fromId} pseudonim={tx.fromPseudonim} verified={verified} />
              <span className="shrink-0 text-kolo-muted">→</span>
              <DrugaStranaRazmene tx={tx} verified={verified} />
            </div>
            <span className="shrink-0 text-sm font-bold tabular-nums text-kolo-text">
              <IznosZapisa n={tx.amount} />
            </span>
          </div>
          <p className="mt-0.5 text-xs text-kolo-muted">
            {new Date(tx.createdAt).toLocaleString(intlTag(locale), {
              day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
            })}
            {tx.description && ` · ${tx.description}`}
          </p>
        </li>
      ))}
    </ul>
  );
}
