import type { Metadata } from "next";
/**
 * /nadzor — stranica za nadzor.
 * Vidljiva samo čuvarima Kola (dokaz stvarnosti čl. 23: nadzornik je svaki
 * čuvar Kola). Predmet je verifikacija, potvrda gosta Kola ili potvrda
 * postojanja deteta (čl. 22 st. 1, set 4.8.2).
 */
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listajZaNadzorSaSignalima } from "@/lib/protokol/nadzor-service";
import { mozeNadzor } from "@/lib/dozvole";
import VerifikacijaCard from "@/components/nadzor/VerifikacijaCard";
import { getTranslations } from "next-intl/server";
import Kartica from "@/components/ui/Kartica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import PraznoStanje from "@/components/ui/PraznoStanje";
import Stranica from "@/components/ui/Stranica";
import ZakljucanModul from "@/components/ui/ZakljucanModul";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("nadzor") };
}

export default async function NadzorPage() {
  const t = await getTranslations("nadzor");
  const tNav = await getTranslations("nav");
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { tipKorisnika: true, maloletan: true, jeOsnivac: true, verified: true, indeksStvarnosti: true, potvrdjenAt: true },
  });
  if (!user || !mozeNadzor(user)) {
    return (
      <Stranica>
        <NaslovStranice naslov={t("page_naslov")} />
        <ZakljucanModul poruka={t("nema_ovlascenja_opis")} href="/zrno" dugme={tNav("zrno")} />
      </Stranica>
    );
  }

  // Svaki zapis ostaje u nadzoru (čl. 22). Redosled (čl. 25): prvo verifikacije koje
  // je obavio gost Kola, zatim one sa više signala, a među jednakima
  // najstariji — isti redosled vraća i `/api/nadzor`.
  const { lista, signali } = await listajZaNadzorSaSignalima(session.user.id);

  return (
    <Stranica>
      {/* Kratak opis, ostatak iza „Saznaj više" (odluka vlasnika 05.12.2026). */}
      <NaslovStranice naslov={t("page_naslov")} opis={t("page_opis_kratko")} />
      <details className="group -mt-2 text-sm text-kolo-muted">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium text-kolo-green-700 underline [&::-webkit-details-marker]:hidden">
          {t("saznaj_vise")}
          <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
        </summary>
        <p className="mt-1">{t("page_opis")}</p>
      </details>

      {lista.length === 0 ? (
        <Kartica padding="nema">
          <PraznoStanje naslov={t("prazna_lista")} />
        </Kartica>
      ) : (
        <div className="space-y-3">
          {lista.map((v) => (
            <VerifikacijaCard
              key={`${v.vrstaPredmeta}-${v.id}`}
              id={v.id}
              vrstaPredmeta={v.vrstaPredmeta}
              vrstaVerifikacije={v.vrstaVerifikacije}
              izvor={v.izvor}
              uveo={v.uveo}
              verifikator={v.davalac}
              verifikovani={v.primalac}
              datum={v.datum.toISOString()}
              signali={signali.get(v.id) ?? []}
              ranijiZapisi={v.ranijiZapisi.map((z) => ({
                id: z.id,
                ishod: z.ishod,
                razlog: z.razlog,
                createdAt: z.createdAt.toISOString(),
              }))}
            />
          ))}
        </div>
      )}
    </Stranica>
  );
}
