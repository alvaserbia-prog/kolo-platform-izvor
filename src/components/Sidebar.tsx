"use client";

import Link from "next/link";
import Image from "next/image";
import Logo from "@/components/ui/Logo";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import JezikSvitcer from "@/components/JezikSvitcer";
import { useMe } from "@/hooks/useMe";
import { usePozovi } from "@/hooks/usePozovi";
import { STRANICE_DELA } from "@/lib/drzava-pravila";

/** „Korisnici" u Zajednici (123): sopstvena strana sa spiskom (odluka vlasnika 21.12.2026). */
const HREF_KORISNICI = "/korisnici";

/** „Pozovi u Kolo" nije strana: dodir otvara deljenje (odluka vlasnika 22.12.2026). */
const HREF_POZOVI = "#pozovi";

interface DnevniBrojevi {
  pocetna: number;
  novcanik: number;
  pijaca: number;
  adminCekanje: number;
  hitnoPozivi?: number;
  hitnoAdmin?: number;
}

interface SidebarProps {
  /**
   * Verifikovan (set 4.8.2): gost Kola, član Kola, čuvar Kola, osnivač —
   * `session.user.verified`. Punoletan nalog koji nije verifikovan je KORISNIK.
   */
  verified: boolean;
  isAdmin: boolean;
  jeNadzornik?: boolean; // čuvar Kola ili osnivač (`mozeNadzor`) — vidi link „Nadzor"
  brojZaNadzor?: number; // badge na sidebar-u
  /** Ima upisano ZRNO (i zamrznuto): korisniku se ZRNO tada ne sklanja iz menija. */
  imaZrno?: boolean;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  dnevniBrojevi?: DnevniBrojevi | null;
}

function jeAktivan(pathname: string, href: string) {
  return pathname === href || (href !== "/sistem" && pathname.startsWith(href + "/"));
}

function BadgePill({ broj, hitno = false }: { broj: number; hitno?: boolean }) {
  // Žuto = novo; crveno = rok je prošao (odluka vlasnika, 24.10.2026). Crveno se ne
  // koristi ni za šta drugo, inače prestaje da se primećuje.
  return (
    <span
      className={`ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold ${
        hitno ? "bg-kolo-danger text-white" : "bg-kolo-gold-400 text-black"
      }`}
    >
      {broj}
    </span>
  );
}

// Ikonice navigacije — inline SVG (isti stil kao u Header-u: 24x24, stroke currentColor).
// Mapiranje ruta → ikonica drži izgled doslednim i bez dodatne zavisnosti.
function NavIkona({ href, mali }: { href: string; mali?: boolean }) {
  const s = mali ? 17 : 20;
  const p = { width: s, height: s, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (href) {
    case "/pocetna":
      return <svg {...p}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></svg>;
    case "/sistem":
      return <svg {...p}><path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 17 9 5 9-5" /></svg>;
    // Knjiga zapisa, ne novčanik: POEN je zapis u Protokolu, a ne sredstvo koje
    // se drži (Pravilnik čl. 16 st. 3). Ikonica novčanika je vraćala asocijaciju na
    // novac jaču od same reči u labeli.
    // Zadruga — kuća sa ambarom: lokalno mesto razmene, ne zgrada ustanove.
    case "/zadruge":
      return <svg {...p}><path d="M3 21V10l9-6 9 6v11" /><path d="M9 21v-6h6v6" /><path d="M3 21h18" /><path d="M10 10h4" /></svg>;
    // Mapa — čioda na presavijenoj karti: mesto, ne putanja.
    case "/mapa":
      return <svg {...p}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14" /><path d="M15 6v14" /></svg>;
    // Domaća hrana — klas: hrana sa njive, a ne zgrada ni ograda.
    case "/domaca-hrana":
      return <svg {...p}><path d="M12 22V8" /><path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5Z" /><path d="M12 13c3 0 5-2 5-5-3 0-5 2-5 5Z" /><path d="M12 18c-3 0-5-2-5-5 3 0 5 2 5 5Z" /><path d="M12 18c3 0 5-2 5-5-3 0-5 2-5 5Z" /><path d="M12 8c-1.5-1-2-2.5-1.5-5 1.5.5 2 2 1.5 5Z" /></svg>;
    case "/novcanik":
      return <svg {...p}><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v15" /><path d="M4 4.5v15A2.5 2.5 0 0 0 6.5 22H20" /><path d="M20 18H6.5a2.5 2.5 0 0 0 0 4" /><path d="M9 7h7" /><path d="M9 11h7" /></svg>;
    case "/pijaca":
      return <svg {...p}><path d="m2 7 2-4h16l2 4" /><path d="M4 7v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7" /><path d="M2 7h20" /><path d="M9 21v-6h6v6" /></svg>;
    // Kolektivna nabavka — kamion, ne korpa ni paket: korpa/tezga je Pijaca
    // (razmena između članova), a paket je ikonica grupe „Zajedničko dobro".
    // Nabavka je dovoz na veliko od dobavljača, pa je vozilo jedini oblik koji
    // se ne meša ni sa jednim od ta dva.
    case "/nabavke":
      return <svg {...p}><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></svg>;
    // Kontaktiraj nas — slušalica: zahtev da te neko od članova pozove.
    case "/kontaktiraj-nas":
      return <svg {...p}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" /></svg>;
    case HREF_KORISNICI:
      return <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    // Pozovi u Kolo — čovek sa plusom.
    case HREF_POZOVI:
      return <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6" /><path d="M22 11h-6" /></svg>;
    case "/verifikacija":
      return <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></svg>;
    case "/zrno":
      return <svg {...p}><path d="M7 20h10" /><path d="M12 20V11" /><path d="M12 11C9 11 7 9 7 6c3 0 5 2 5 5Z" /><path d="M12 11c0-3 2-5 5-5 0 3-2 5-5 5Z" /></svg>;
    case "/doprinos-oglasi":
      return <svg {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8" /><path d="M16.5 8a2.5 2.5 0 0 0 0-5C13 3 12 8 12 8" /></svg>;
    case "/programi":
      return <svg {...p}><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="M9 12h6" /><path d="M9 16h6" /></svg>;
    case "/nadzor":
      return <svg {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>;
    case "/doniraj":
    case "/donacije":
    case "/podrzi-kolo":
      return <svg {...p}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.5 4.04 3 5.5l7 7Z" /></svg>;
    // Vaučer — kupon sa zarezom, ne novčanica: vaučer glasi na dobro, ne na iznos.
    case "/vauceri":
      return <svg {...p}><path d="M2 9a3 3 0 0 0 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" /><path d="M13 5v2" /><path d="M13 17v2" /><path d="M13 11v2" /></svg>;
    // Firma — poslovna tašna: radnja ili preduzeće, a ne tezga (to je Pijaca).
    case "/firme":
      return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M3 13h18" /></svg>;
    case "/postani-pokrovitelj":
      return <svg {...p}><circle cx="12" cy="8" r="6" /><path d="M15.5 13.5 17 22l-5-3-5 3 1.5-8.5" /></svg>;
    // Tim Kola — tri spojene ruke u krugu: zajednica koja radi zajedno, ne radno mesto.
    case "/tim-kola":
      return <svg {...p}><circle cx="12" cy="5" r="2" /><circle cx="5" cy="17" r="2" /><circle cx="19" cy="17" r="2" /><path d="M10.3 6.3 6.5 15.3" /><path d="m13.7 6.3 3.8 9" /><path d="M7 17h10" /></svg>;
    case "/admin":
      return <svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="9" /></svg>;
  }
}

function NavLink({ href, label, broj, hitno = 0, aktivan, uvuceno, onClick }: {
  href: string; label: string; broj: number; hitno?: number; aktivan: boolean; uvuceno?: boolean; onClick?: () => void;
}) {
  const uvlaka = uvuceno ? "pl-6" : "px-3";
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={aktivan ? "page" : undefined}
      className={`group relative flex items-center gap-2.5 ${uvlaka} pr-3 py-2 rounded-kontrola text-base font-medium transition-all duration-150 ${
        aktivan ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
      }`}
    >
      {aktivan && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-kolo-gold-400" aria-hidden="true" />
      )}
      <span className={`shrink-0 transition-opacity ${aktivan ? "opacity-100" : "opacity-70 group-hover:opacity-100"}`}>
        <NavIkona href={href} mali={uvuceno} />
      </span>
      {/* Duga stavka se prelama u dva reda umesto „…" (npr. „Želim da me neko nazove"). */}
      <span className="min-w-0 flex-1 leading-snug">{label}</span>
      {hitno > 0 && <BadgePill broj={hitno} hitno />}
      {broj > 0 && <BadgePill broj={broj} />}
    </Link>
  );
}

// Ikonica padajuće grupe: Zajednica — ljudi, Zajedničko dobro — paket zajedničkih resursa.
function IkonaGrupe({ vrsta }: { vrsta: "zajednica" | "zajednicko_dobro" }) {
  const p = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return vrsta === "zajednica"
    ? <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
    : <svg {...p}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>;
}

type Stavka = { href: string; label: string };

/** Stavka menija koja radi na mestu, u istom izgledu kao `NavLink`. */
function NavRadnja({ href, label, onClick }: { href: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-2.5 px-3 py-2 rounded-kontrola text-left text-base font-medium text-white/75 transition-all duration-150 hover:bg-white/10 hover:text-white"
    >
      <span className="shrink-0 opacity-70 transition-opacity group-hover:opacity-100">
        <NavIkona href={href} />
      </span>
      <span className="min-w-0 flex-1 leading-snug">{label}</span>
    </button>
  );
}

// Padajuća grupa — red sa strelicom otvara i zatvara stavke. Sama je otvorena
// kad je tekuća ruta jedna od njenih stavki; zatvorena nosi zbirni badge.
function PadajucaGrupa({ label, vrsta, links, badge, pathname, onLinkClick }: {
  label: string;
  vrsta: "zajednica" | "zajednicko_dobro";
  links: Stavka[];
  badge: Record<string, number>;
  pathname: string;
  onLinkClick?: () => void;
}) {
  const nekiAktivan = links.some((l) => jeAktivan(pathname, l.href));
  const [otvoreno, setOtvoreno] = useState(nekiAktivan);
  useEffect(() => {
    if (nekiAktivan) setOtvoreno(true);
  }, [nekiAktivan]);
  const zbirBadge = links.reduce((s, l) => s + (badge[l.href] ?? 0), 0);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOtvoreno((o) => !o)}
        aria-expanded={otvoreno}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-kontrola text-base font-medium transition-all duration-150 ${
          nekiAktivan ? "text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
        }`}
      >
        <span className={`shrink-0 transition-opacity ${nekiAktivan ? "opacity-100" : "opacity-70"}`}>
          <IkonaGrupe vrsta={vrsta} />
        </span>
        <span className="flex-1 text-left truncate">{label}</span>
        {!otvoreno && zbirBadge > 0 && <BadgePill broj={zbirBadge} />}
        <svg
          className={`shrink-0 w-4 h-4 transition-transform duration-200 ${otvoreno ? "rotate-90" : ""}`}
          viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"
        >
          <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z" clipRule="evenodd" />
        </svg>
      </button>
      {/* Glatka animacija visine preko grid-rows 0fr→1fr (bez JS merenja) */}
      <div
        inert={!otvoreno}
        className={`grid transition-all duration-200 ease-out ${otvoreno ? "grid-rows-[1fr] opacity-100 mt-0.5" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <div className="space-y-0.5">
            {links.map(({ href, label: l }) => (
              <NavLink
                key={href}
                href={href}
                label={l}
                broj={badge[href] ?? 0}
                aktivan={jeAktivan(pathname, href)}
                uvuceno
                onClick={onLinkClick}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarContent({
  verified,
  isAdmin,
  jeNadzornik,
  brojZaNadzor,
  onLinkClick,
  dnevniBrojevi,
}: {
  verified: boolean;
  isAdmin: boolean;
  jeNadzornik?: boolean;
  brojZaNadzor?: number;
  imaZrno?: boolean;
  onLinkClick?: () => void;
  dnevniBrojevi?: DnevniBrojevi | null;
}) {
  const pathname = usePathname();
  // Aktivna stavka se dovodi u vidno polje menija: na ekranu 1280×800 sa otvorenom
  // grupom „Zajedničko dobro" ZRNO i Nadzor su stajali ispod donje ivice (pregled 05.12.2026).
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [pathname]);
  const t = useTranslations("nav");
  const { data: me } = useMe();
  const tPozivnica = useTranslations("pozivnica");
  const { kod: kodPozivnice, pozovi, obavestenje } = usePozovi();

  const badge: Record<string, number> = dnevniBrojevi ? {
    "/pocetna": dnevniBrojevi.pocetna,
    "/novcanik": dnevniBrojevi.novcanik,
    "/pijaca": dnevniBrojevi.pijaca,
    "/admin": dnevniBrojevi.adminCekanje,
  } : {};
  // Nadzor je blok na strani Poznanstva (136), pa broj predmeta stoji uz tu stavku.
  if (jeNadzornik && brojZaNadzor && brojZaNadzor > 0) {
    badge["/verifikacija"] = (badge["/verifikacija"] ?? 0) + brojZaNadzor;
  }
  // Stigli preko pozivnice čekaju na Poznanstvima, pa broj stoji uz tu stavku.
  if (me?.stigloPozivnicom) {
    badge["/verifikacija"] = (badge["/verifikacija"] ?? 0) + me.stigloPozivnicom;
  }
  // Crveni krug — zakasneli pozivi sa spiska (Potvrde za člana Kola, Admin za admina).
  const hitno: Record<string, number> = {
    "/verifikacija": dnevniBrojevi?.hitnoPozivi ?? 0,
    "/admin": dnevniBrojevi?.hitnoAdmin ?? 0,
  };

  type Grupa = { label?: string; padajuca?: "zajednica" | "zajednicko_dobro"; links: Stavka[] };

  // Meni po odlukama vlasnika od 20.12.2026 (stavke 118–125 i 133–136; ista pravila za sve):
  //  - Početna nije u meniju: na nju vodi logo (118).
  //  - Raspored (odluka vlasnika 22.12.2026): Pijaca, POEN │ Zajednica │ Poznanstva,
  //    Pozovi u Kolo │ Uđi u Tim, Admin.
  //  - Prva grupa bez naslova: Pijaca pa POEN (125); vaučeri su treća kartica Pijace (119).
  //  - Zajednica (padajuća): Korisnici (samo onome ko je u Kolu, 123), Mapa, Domaća hrana,
  //    Firme i „Brojke" na kraju (122, 133). Grupe „Razmena" i „Poverenje" nemaju naslov (120).
  //  - Kandidat: „Uđi u Kolo" i „Želim da me neko nazove"; ko je u Kolu: Poznanstva i
  //    „Uđi u Tim" / „Tim Kola" (135).
  //  - „Podrži KOLO" i delovi koji nisu počeli nisu u meniju (124, Z1; `pocetak-delova-pravila.ts`).
  //  - Nadzor nije stavka nego blok na strani Poznanstva (136); broj predmeta stoji uz Poznanstva.
  // Pravo pristupa sprovodi server; meni je samo putokaz.
  const korisnik = !verified;

  // Zadružni admin (U2) dobija isti link; `/admin` ga vodi na ekran njegove zadruge.
  const adminLink: Stavka[] = isAdmin ? [{ href: "/admin", label: t("admin") }] : [];

  const grupe: Grupa[] = [
        { links: [
          { href: "/pijaca", label: t("pijaca") },
          { href: "/novcanik", label: t("novcanik") },
        ] },
        { label: t("grupa_zajednica"), padajuca: "zajednica", links: [
          ...(korisnik ? [] : [{ href: HREF_KORISNICI, label: t("korisnici") }]),
          { href: "/mapa", label: t("mapa") },
          { href: "/domaca-hrana", label: t("gazdinstva") },
          { href: "/firme", label: t("firme") },
          { href: "/sistem", label: t("sistem") },
        ] },
        ...(korisnik
          ? [
              { links: [
                // Korisniku ista stranica nosi ime „Uđi u Kolo" (121); ruta se ne menja (pravilo 12).
                { href: "/verifikacija", label: t("verifikacija_korisnik") },
                { href: "/kontaktiraj-nas", label: t("kontaktiraj_nas") },
              ] },
              ...(adminLink.length > 0 ? [{ links: adminLink }] : []),
            ]
          : [
              { links: [
                { href: "/verifikacija", label: t("verifikacija") },
                // „Pozovi u Kolo" ima samo ko je u Kolu (tada postoji kod).
                ...(kodPozivnice ? [{ href: HREF_POZOVI, label: tPozivnica("dugme_posalji") }] : []),
              ] },
              { links: [
                { href: "/tim-kola", label: me?.uTimu ? t("tim_kola") : t("tim_udji") },
                ...adminLink,
              ] },
            ]),
      ];

  // Lice koje živi u državi kojoj je sistem otvoren samo delom (Pravilnik čl. 53 st. 4)
  // ne dobija stavke delova koji mu nisu otvoreni. Meni je putokaz: radnju odbija
  // server (`proveriDeoSistema`), a ko stranicu otvori starim linkom vidi napomenu.
  const skrivene = new Set((me?.zatvoreniDelovi ?? []).flatMap((d) => STRANICE_DELA[d]));
  const prikazaneGrupe = skrivene.size === 0
    ? grupe
    : grupe
        .map((g) => ({ ...g, links: g.links.filter((l) => !skrivene.has(l.href)) }))
        .filter((g) => g.links.length > 0);

  return (
    <>
      {/* Brending i jezik switcher su u headeru (gore-levo); sidebar je samo navigacija */}
      <nav ref={navRef} className="flex-1 pl-1 pr-2.5 pt-4 pb-3 space-y-1 overflow-y-auto">
        {prikazaneGrupe.map((grupa, gi) => (
          // Svaka grupa (osim prve) odvojena je tankom horizontalnom linijom — celine ostaju
          // jasno razdvojene bez obzira na nejednak broj stavki. Imenovane grupe nose i naslov.
          <div key={grupa.label ?? `grupa-${gi}`} className={gi > 0 ? "mt-2 pt-2 border-t border-white/10" : ""}>
            {grupa.padajuca ? (
              <PadajucaGrupa
                label={grupa.label!}
                vrsta={grupa.padajuca}
                links={grupa.links}
                badge={badge}
                pathname={pathname}
                onLinkClick={onLinkClick}
              />
            ) : (<>
            {grupa.label && (
              <p className="px-3 pt-0.5 pb-1.5 text-xs font-semibold uppercase tracking-wider text-white/50">
                {grupa.label}
              </p>
            )}
            <div className="space-y-0.5">
              {grupa.links.map(({ href, label }) =>
                href === HREF_POZOVI ? (
                  <NavRadnja
                    key={href}
                    href={href}
                    label={label}
                    // Meni na telefonu se zatvara samo kad je poruka stvarno podeljena;
                    // posle kopiranja ostaje otvoren, da se obaveštenje vidi.
                    onClick={() => void pozovi().then((i) => i === "podeljeno" && onLinkClick?.())}
                  />
                ) : (
                  <NavLink
                    key={href}
                    href={href}
                    label={label}
                    broj={badge[href] ?? 0}
                    hitno={hitno[href] ?? 0}
                    aktivan={jeAktivan(pathname, href)}
                    onClick={onLinkClick}
                  />
                ),
              )}
              {obavestenje && grupa.links.some((l) => l.href === HREF_POZOVI) && (
                <p role="status" className="max-w-[14rem] px-3 py-1 text-sm leading-snug text-kolo-gold-400">
                  {obavestenje.tekst}
                </p>
              )}
            </div>
            </>)}
          </div>
        ))}
      </nav>
      <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2">
        {/* Dugme „Pridruži se Kolu →" na dnu menija je uklonjeno (29.11.2026): posle
            „Pridruži se" na registraciji zvučalo je kao drugi upis, a ista stranica već
            stoji pod „Poverenje" („Ulazak u Kolo" i „Želim da me neko nazove"). */}
        {/* Pomoć — jedan ulaz: vodič, česta pitanja, prijava greške (/pomoc). */}
        <Link
          href="/pomoc"
          onClick={onLinkClick}
          className="flex items-center gap-2.5 px-3 py-2 rounded-kontrola text-base font-medium text-white/75 hover:bg-white/10 hover:text-white transition-all"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          {t("pomoc")}
        </Link>
      </div>
    </>
  );
}

export default function Sidebar({ verified, isAdmin, jeNadzornik, brojZaNadzor, imaZrno, mobileOpen, onMobileClose, dnevniBrojevi }: SidebarProps) {
  // Zatvori drawer pri promeni rute
  const pathname = usePathname();
  useEffect(() => {
    onMobileClose?.();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape zatvara otvoren meni na telefonu.
  useEffect(() => {
    if (!mobileOpen) return;
    const naTaster = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose?.();
    };
    window.addEventListener("keydown", naTaster);
    return () => window.removeEventListener("keydown", naTaster);
  }, [mobileOpen, onMobileClose]);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 bg-kolo-green-900 flex-col relative self-start sticky top-0 h-[calc(100dvh-4rem)] before:absolute before:top-0 before:bottom-0 before:right-full before:w-screen before:bg-kolo-green-900 before:content-['']">
        <SidebarContent verified={verified} isAdmin={isAdmin} jeNadzornik={jeNadzornik} brojZaNadzor={brojZaNadzor} imaZrno={imaZrno} dnevniBrojevi={dnevniBrojevi} />
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* Mobile drawer */}
      {/* Zatvoren meni je van ekrana, ali bez `inert` njegovi linkovi i dalje
          primaju fokus tastature i čita ih čitač ekrana (10+ nevidljivih koraka). */}
      <aside
        inert={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 w-max min-w-[13rem] max-w-[85vw] bg-kolo-green-900 flex flex-col md:hidden transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Drawer je širok koliko mu sadržaj traži (`w-max`): najduža stavka, mali
            razmak i strelica podmenija — ranijih fiksnih 256px ostavljalo je prazan
            pojas bez razloga. Jezik stoji odmah uz „KOLO" (odluka vlasnika
            20.10.2026), a spisak se širi udesno da ne pređe preko naziva. */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
          <Logo tema="tamna" velicina="md" />
          <JezikSvitcer poravnaj="levo" />
        </div>
        <SidebarContent verified={verified} isAdmin={isAdmin} jeNadzornik={jeNadzornik} brojZaNadzor={brojZaNadzor} imaZrno={imaZrno} onLinkClick={onMobileClose} dnevniBrojevi={dnevniBrojevi} />
      </aside>
    </>
  );
}
