import { redirect } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { davaociZaposlenog } from "@/lib/protokol/pokroviteljstvo-dobrima";
import { mojiUpisi } from "@/lib/protokol/upis-pokrovitelja";
import LogotipPokrovitelja from "@/components/LogotipPokrovitelja";
import ProveraVaucera from "@/components/pokroviteljstvo/ProveraVaucera";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import Stranica from "@/components/ui/Stranica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import PraznoStanje from "@/components/ui/PraznoStanje";
import { klaseDugmeta } from "@/components/ui/Dugme";

export async function generateMetadata() {
  const t = await getTranslations("vauceri");
  return { title: `${t("provera_naslov")} — KOLO` };
}

/**
 * Ulaz za proveru vaučera (nabavke čl. 34). Vaučeri, potpis i podaci firme su na njenoj strani
 * (`/postani-pokrovitelj/[id]`); ova adresa ostaje zbog starih linkova iz obaveštenja i mejlova.
 * Radnik koji očitava vaučere (donacije čl. 32 st. 3) ovde vidi samo proveru koda.
 */
export default async function DavalacPage() {
  const session = await sesija();
  if (!session) redirect("/login");
  const [t, tp] = await Promise.all([getTranslations("vauceri"), getTranslations("postaniPokrovitelj")]);
  const [upisi, davaoci] = await Promise.all([mojiUpisi(session.user.id), davaociZaposlenog(session.user.id)]);
  const moji = upisi.filter((u) => !u.obrisanAt);

  return (
    <Stranica>
      <NaslovStranice nazad={{ href: "/pijaca?tip=VAUCERI", oznaka: t("naslov") }} naslov={t("davalac_naslov")} opis={t("davalac_uvod")} />

      {moji.length > 0 && (
        <Kartica as="section" className="space-y-2">
          <NaslovSekcije>{tp("naslov")}</NaslovSekcije>
          <ul className="space-y-2">
            {moji.map((u) => (
              <li key={u.id}>
                <Link href={`/postani-pokrovitelj/${u.id}`} className="flex min-h-10 items-center gap-3 text-sm font-medium text-kolo-text hover:underline">
                  <LogotipPokrovitelja url={u.logoUrl} velicina={32} />
                  {u.naziv}
                </Link>
              </li>
            ))}
          </ul>
        </Kartica>
      )}

      {davaoci.length > 0 && (
        <Kartica as="section" className="space-y-2">
          <NaslovSekcije>{tp("ocitavam_naslov")}</NaslovSekcije>
          <ul className="space-y-2">
            {davaoci.map((d) => (
              <li key={d.upisId} className="flex min-h-10 items-center gap-3 text-sm font-medium text-kolo-text">
                <LogotipPokrovitelja url={d.logoUrl} velicina={32} />
                {d.naziv}
              </li>
            ))}
          </ul>
        </Kartica>
      )}

      {moji.length > 0 || davaoci.length > 0 ? (
        <ProveraVaucera />
      ) : (
        <Kartica padding="nema">
          <PraznoStanje
            naslov={t("ugovori_prazno")}
            radnja={<Link href="/postani-pokrovitelj" className={klaseDugmeta({ varijanta: "sekundarno", velicina: "sm" })}>{t("prijava_link")}</Link>}
          />
        </Kartica>
      )}
    </Stranica>
  );
}
