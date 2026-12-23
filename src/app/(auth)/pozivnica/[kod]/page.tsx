/**
 * /pozivnica/[kod] — link pozivnice (stavke 444–468; dokaz stvarnosti čl. 15 st. 4).
 *
 * Ko nije prijavljen ide na otvaranje naloga, a kod čeka u kolačiću (preživi i Google
 * prijavu i „Već imaš nalog? Uloguj se"). Strana sama nosi naslov i opis za pregled
 * linka u aplikaciji za poruke (455), zato se ne preusmerava na serveru.
 *
 * Ko je prijavljen (464): kandidat Kola dobija pitanje iz 462; ko je u Kolu vidi „Već si u
 * Kolu."; ko otvori svoj link vidi „Ovo je tvoja pozivnica…"; nevažeća pozivnica kaže da
 * ne važi.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { getTranslations } from "next-intl/server";
import { authOptions } from "@/lib/auth";
import Kartica from "@/components/ui/Kartica";
import { klaseDugmeta } from "@/components/ui/Dugme";
import { pozivalacPoKodu, stanjePozvanog, veziPozivnicu } from "@/lib/protokol/pozivnica";
import PozivnicaUlaz from "@/components/pozivnica/PozivnicaUlaz";
import PozivnicaLinkPrijavljen from "@/components/pozivnica/PozivnicaLinkPrijavljen";

type Props = { params: Promise<{ kod: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kod } = await params;
  const t = await getTranslations("pozivnica");
  const pozivalac = await pozivalacPoKodu(kod);
  const naslov = pozivalac ? t("pregled_poziv", { pseudonim: pozivalac.pseudonim }) : t("pregled_naslov");
  const opis = pozivalac ? t("pregled_opis") : t("ulaz_ne_vazi");
  // Sopstveni `openGraph` poništava sliku iz korena, pa se navodi i ovde — bez nje
  // link u Viberu stiže bez slike.
  const slike = [{ url: "/opengraph-image", width: 1200, height: 630 }];
  return {
    title: naslov,
    description: opis,
    openGraph: { title: naslov, description: opis, images: slike },
    twitter: { card: "summary_large_image", title: naslov, description: opis, images: slike },
  };
}

export default async function PozivnicaPage({ params }: Props) {
  const { kod } = await params;
  const t = await getTranslations("pozivnica");
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || session.user.oauthPending) {
    return <PozivnicaUlaz kod={kod} />;
  }

  const { ishod } = await veziPozivnicu(session.user.id, kod);
  if (ishod === "VEZANA") {
    const stanje = await stanjePozvanog(session.user.id);
    if (stanje.stanje === "CEKA_ODGOVOR" || stanje.stanje === "CEKA_POZIVAOCA") {
      return (
        <div className="w-full max-w-xl">
          <Kartica padding="lg">
            <PozivnicaLinkPrijavljen kod={kod} pseudonim={stanje.pseudonim} odgovoreno={stanje.stanje === "CEKA_POZIVAOCA"} />
          </Kartica>
        </div>
      );
    }
  }
  const tekst = ishod === "SOPSTVENA" ? t("sopstvena") : ishod === "VEC_U_KOLU" ? t("vec_u_kolu") : t("ulaz_ne_vazi");
  return (
    <div className="w-full max-w-xl">
      <Kartica padding="lg">
        <p className="text-sm text-kolo-text">{tekst}</p>
        {/* I onome ko otvori svoj link: na Početnoj je dugme „Pozovi u Kolo". */}
        <Link href="/pocetna" className={`${klaseDugmeta()} mt-4`}>{t("na_pocetnu")}</Link>
      </Kartica>
    </div>
  );
}
