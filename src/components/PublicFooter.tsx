import { Link } from "@/i18n/navigation";
import Logo from "@/components/ui/Logo";
import { getTranslations } from "next-intl/server";
import DrustveneMreze from "@/components/DrustveneMreze";
import { KolaciciPodesavanja } from "@/components/CookieConsent";

export default async function PublicFooter() {
  const t = await getTranslations("javneKomponente");

  return (
    <footer className="border-t border-kolo-border bg-white mt-8">
      <div className="max-w-[68rem] mx-auto px-4 md:px-8 py-8">
        {/* Novi koncept sajta (17–18.12.2026): brend preko cele širine, ispod četiri
            kolone veza (na telefonu dve); „Licence i zajedničko dobro" je u
            kolonu „Pravila" prešlo po A5. */}
        <div className="mb-8">
          <div className="flex items-center gap-2 h-7 mb-5">
            <Logo tema="svetla" velicina="sm" />
          </div>
          <p className="text-sm text-kolo-muted leading-relaxed mb-2 max-w-[34rem]">{t("footer_brand_opis")}</p>
          <div className="-ml-2.5 mt-4">
            <DrustveneMreze />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-8 mb-8">
          <div>
            <p className="text-sm font-bold tracking-widest text-kolo-muted uppercase h-7 flex items-center mb-3">{t("footer_upoznaj")}</p>
            <ul className="space-y-1 text-sm text-kolo-muted">
              <li><Link href="/kako-funkcionise" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_kako")}</Link></li>
              <li><Link href="/kako-sistem-radi" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_poen_zrno")}</Link></li>
              <li><Link href="/o-nama" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_o_nama")}</Link></li>
              <li><Link href="/cesto-postavljena-pitanja" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_faq")}</Link></li>
              <li><Link href="/vesti" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_vesti")}</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold tracking-widest text-kolo-muted uppercase h-7 flex items-center mb-3">{t("footer_u_kolu")}</p>
            <ul className="space-y-1 text-sm text-kolo-muted">
              <li><Link href="/pijaca" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_pijaca")}</Link></li>
              <li><Link href="/mapa" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_mapa")}</Link></li>
              <li><Link href="/sistem" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_sistem")}</Link></li>
              <li><Link href="/zadruge" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_zadruge")}</Link></li>
              <li><Link href="/pijaca?domace=1" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_gazdinstva")}</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold tracking-widest text-kolo-muted uppercase h-7 flex items-center mb-3">{t("footer_podrzi")}</p>
            <ul className="space-y-1 text-sm text-kolo-muted">
              <li><Link href="/podrzi-kolo" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_podrzi")}</Link></li>
              <li><Link href="/pokrovitelji" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_pokrovitelji")}</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold tracking-widest text-kolo-muted uppercase h-7 flex items-center mb-3">{t("footer_pravila")}</p>
            <ul className="space-y-1 text-sm text-kolo-muted">
              <li><Link href="/pravna-pozicija" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_pravna")}</Link></li>
              <li><Link href="/pravilnik" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_akti")}</Link></li>
              <li><Link href="/zajednicko-dobro" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_licence")}</Link></li>
              <li><Link href="/uslovi" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_uslovi")}</Link></li>
              <li><Link href="/privatnost" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">{t("footer_link_privatnost")}</Link></li>
              <li><KolaciciPodesavanja natpis={t("footer_link_kolacici")} className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors text-left" /></li>
            </ul>
          </div>
        </div>

        {/* Donja traka — pravni identitet, copyright i licence (na svakoj
            strani). Registracioni podaci stoje ovde, a ne u koloni brenda:
            javni su podaci iz Registra zadužbina i fondacija APR i pripadaju
            uz copyright, a kolonu brenda su izdužili preko ostalih triju.
            Broj rešenja se NE objavljuje. */}
        <div className="border-t border-kolo-border pt-5 text-xs text-kolo-muted leading-relaxed text-center space-y-1.5">
          <p>
            {t("footer_fondacija_adresa")}
            <span className="hidden sm:inline"> · </span>
            <span className="block sm:inline">{t("footer_fondacija_brojevi")}</span>
          </p>
          <p>{t("footer_fondacija_registar")}</p>
          <p>
            {t("footer_copyright")}
            {" · "}
            <a href="mailto:kontakt@ekolo.rs" className="inline-flex min-h-9 items-center hover:text-kolo-green-700 transition-colors">kontakt@ekolo.rs</a>
          </p>
          <p>
            {t("footer_softver_label")}: <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener noreferrer" className="hover:underline">AGPL-3.0</a>
            {" · "}
            {t("footer_sadrzaj_label")}: <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.sr" target="_blank" rel="noopener noreferrer" className="hover:underline">CC BY-SA 4.0</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
