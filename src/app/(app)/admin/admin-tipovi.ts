// Tipovi i male pomoćne vrednosti panela, zajedničke za kartice (podela AdminKlijent.tsx, 20.12.2026).
import { useTranslations } from "next-intl";
import type { NadzorNalaz } from "./NadzorTab";
import type { BrojeviClanova, BrojeviStatusa } from "@/lib/admin-clanovi";
import { type Tab } from "./tabovi";
import { type CiniociLimita } from "@/lib/dnevni-limit-pravila";
import OznakaStatusa from "@/components/OznakaStatusa";
import type { StatusUcesnika } from "@/lib/status-ucesnika-pravila";
import type { CekanjeAdmina } from "@/lib/admin-cekanje";

export interface KorisnikInfo {
  id: string;
  pseudonim: string;
  email: string | null;
  /** Broj telefona (`User.telefon`). Vidi ga samo UO u admin panelu — vidljivost
      na javnom profilu uređuje zasebno `UserPodaci.prikaziTelefon` i ovaj prikaz
      je ne dira. */
  telefon: string | null;
  location: string | null;
  tipKorisnika: string;
  admin: string;
  verified: boolean;
  /** Status učesnika (set 4.8.2) — izvodi ga server, crta `OznakaStatusa`. */
  statusUcesnika: StatusUcesnika;
  status: string;
  suspendedReason: string | null;
  balance: number;
  createdAt: string;
}

/** Živo stanje oglasa i razmena; stiže sa merenjem, pa ga ima samo superadmin. */
export interface ZivoStanje {
  /** Aktivni nalozi, sa osnivačima. */
  nalozi: number;
  razmeneMedjuClanovima: number;
  ponude: number;
  ponudjaci: number;
  razmene: number;
  razmeneVaucerom: number;
}

export interface DashboardData {
  korisnici: BrojeviClanova;
  /** Brojevi po statusu; dok ih server ne šalje, red se ne crta. */
  statusi?: BrojeviStatusa;
  krugovi: { ukupno: number; krugra: number };
  finansije: { opticaj: number; protokolBalance: number };
  zrno: { kodKorisnika: number; uProtokolu: number; ukupno: number };
  ukupnoTransakcija: number;
}

export interface AuditLogEntry {
  id: string;
  adminPseudonim: string;
  akcija: string;
  targetId: string | null;
  detalji: string | null;
  createdAt: string;
}

export interface ProgramInfo {
  type: string;
  label: string;
  isActive: boolean;
  activatedAt: string | null;
}

export interface PendingEnrollment {
  id: string;
  pseudonim: string;
  type: string;
  label: string;
  metadata: Record<string, unknown> | null;
  /**
   * Osnov po kome je pravo ostvareno u Posebnoj podršci (programi čl. 14).
   *
   * 🔴 Ide ISKLJUČIVO superadminu, uz `metadata`: osnov se ne prikazuje nijednom
   * korisniku (programi čl. 20 st. 3), a „razlaganje po osnovu dostupno je samom korisniku
   * i licu koje u Fondaciji obrađuje prijavu". Bez njega bi superadmin odlučivao
   * ne videvši ono od čega zavisi rok — odlučivanje na slepo, isti razlog zbog
   * kog su mu i uneti podaci otvoreni.
   */
  osnov: string | null;
  /**
   * Nijedan zahtev članu Kola nije upućen (nema ko podnosioca lično zna) —
   * ispunjenost uslova potvrđuje Fondacija uz obrazloženje (programi čl. 5 st. 1).
   */
  cekaFondaciju?: boolean;
  createdAt: string;
}

export interface EmisionaSumarija {
  date: string;
  opticaj: number;
  limit: number;
  totalRequested: number;
  totalEmitted: number;
  koeficijent: number;
}

export interface AdminProgramiData {
  zrnoKanalAktivan: boolean;
  programi: ProgramInfo[];
  pendingEnrollments: PendingEnrollment[];
  poslednjeEmisije: EmisionaSumarija[];
  /** Današnji dnevni limit i brojevi iz kojih je izračunat (operativni čl. 20, set 5.2.0). */
  dnevniLimit: { limit: number; cinioci: CiniociLimita | null };
}

export interface AdminOglasItem {
  id: string;
  title: string;
  description: string;
  obrazlozenje: string | null;
  source: string;
  predlozeniPoen: number;
  brojCelina: number | null;
  opisCeline: string | null;
  procenaObima: string | null;
  saOdobravanjem: boolean;
  positions: number;
  deadline: string | null;
  rokIzvrsenja?: string | null;
  kvalifikacioniUslov?: string | null;
  kvalifikacioniObrazlozenje?: string | null;
  zadruzni?: boolean;
  status: string;
  createdByPseudonim: string;
  krugName: string | null;
  ukupnoPrijava: number;
  pendingEvidencija: number;
  createdAt: string;
}

export interface AdminPendingPrijava {
  id: string;
  pseudonim: string;
  oglasTitle: string;
  predlozeniPoen: number;
  positions: number;
  planIzvrsenja: string | null;
  izjavaTekst?: string | null;
  createdAt: string;
}

export interface AdminPendingOglasEvidencija {
  id: string;
  pseudonim: string;
  oglasTitle: string;
  date: string;
  predlozeniPoen: number;
  celina: number | null;
  description: string;
  dokaz: string | null;
  createdAt: string;
}

export interface AdminPedData {
  oglasi: AdminOglasItem[];
  pendingPrijave: AdminPendingPrijava[];
  pendingEvidencije: AdminPendingOglasEvidencija[];
}

export interface PokroviteljItem {
  id: string;
  naziv: string;
  /** Firma po PIB-u, registrovano gazdinstvo po BPG-u (donacije čl. 22, set 4.7.9). */
  pib: string | null;
  bpg: string | null;
  vlasnikPseudonim: string;
  logoUrl: string | null;
  rsdKumulativ: number;
  status: string;
  brDoprinosa: number;
  createdAt: string;
}

export interface BlogObjavaAdmin {
  id: string;
  title: string;
  content: string;
  authorPseudonim: string;
  publishedAt: string;
  createdAt: string;
}

export interface DonacijaItem {
  id: string;
  pseudonim: string;
  amountRSD: number;
  cumulativeRSD: number;
  poenEmitted: number;
  nacinUplate: string;
  referenceNumber: string | null;
  createdAt: string;
  /** PENDING = najavljena uplata; NAPLACENO = kartica naplaćena, POEN čeka potvrdu (M-4a). */
  status: string;
  /** Ime sa naloga — stoji uz polje za uplatioca da bi se to dvoje uporedilo (M-4a). */
  donatorIme: string | null;
  /** Donator je poslao potvrdu o uplati (set 5.0.9) — admin je vidi uz red. */
  potvrdaPoslata?: boolean;
  /** Trenutak prihvatanja potvrde o uplati (ISO). */
  potvrdaPoslataAt?: string | null;
  /** Od kada Fondacija sme da utvrdi da donacija nije primljena — tri radna dana (set 5.3.0). */
}

export interface PrigovorItem {
  id: string;
  pseudonim: string;
  opis: string;
  tipOdluke: string;
  predmetId?: string | null;
  status: string;
  createdAt: string;
}

export interface AdminKlijentProps {
  users: KorisnikInfo[];
  opticaj: number;
  adminProgrami: AdminProgramiData;
  adminPed: AdminPedData;
  adminPokrovitelji: PokroviteljItem[];
  dashboard: DashboardData;
  auditLogs: AuditLogEntry[];
  verifikovaniKorisnici: { id: string; pseudonim: string }[];
  blogObjave: BlogObjavaAdmin[];
  nadzorNalazi: NadzorNalaz[];
  /** Šta čeka radnju, po tabu i po pod-tabu Pokrovitelja — isti račun kao zbir u sidebaru. */
  cekanje: CekanjeAdmina;
  /** Pozivi sa spiska kojima je rok prošao — crveni krug na tabu Potvrde (isto što i u sidebaru). */
  zakasnelihPoziva: number;
  pendingDonacije: DonacijaItem[];
  otvoreniPrigovori: PrigovorItem[];
  viewerJeSuperadmin: boolean;
  viewerId: string;
  pocetniTab: Tab;
}

export const adminNivoLabel = (t: ReturnType<typeof useTranslations<"admin">>): Record<string, string> => ({
  NONE: t("admin_nivo_clan"),
  ADMIN: t("admin_nivo_admin"),
  SUPERADMIN: t("admin_nivo_superadmin"),
  ZADRUGA: t("admin_nivo_zadruga"),
});
export const ADMIN_NIVOI = ["NONE", "ADMIN", "SUPERADMIN", "ZADRUGA"] as const;

// ACTIVE se namerno NE prikazuje na kartici — to je podrazumevano stanje skoro
// svakog naloga, pa badge samo pravi šum. Vide se samo odstupanja.
export const statusBoja: Record<string, string> = {
  SUSPENDED: "bg-kolo-gold-100 text-kolo-gold-700",
  EXCLUDED:  "bg-kolo-danger-light text-kolo-danger",
};

export const statusLabel = (t: (k: string) => string): Record<string, string> => ({
  SUSPENDED: t("korisnici_status_suspendovan"),
  EXCLUDED:  t("korisnici_status_iskljucen"),
});
