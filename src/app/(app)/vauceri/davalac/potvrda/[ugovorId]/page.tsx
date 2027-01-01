import { redirect, notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { drzavaDavaoca } from "@/lib/drzava-davaoca-pravila";
import { prisma } from "@/lib/prisma";
import { jeAdmin } from "@/lib/dozvole";
import { kljucMeseca, procitajMesec } from "@/lib/pokroviteljstvo-dobrima-pravila";
import UgovorAkcije from "@/app/(app)/donacije/[id]/ugovor/UgovorAkcije";
import PotvrdaPredaje from "@/components/pokroviteljstvo/PotvrdaPredaje";
import Kartica from "@/components/ui/Kartica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import Stranica from "@/components/ui/Stranica";

export async function generateMetadata() {
  const t = await getTranslations("vauceri");
  return { title: `${t("potvrda_naslov")} — KOLO` };
}

/**
 * Potvrda o predaji dobara odnosno pružanju usluga bez naknade (odluka vlasnika
 * 20.10.2026) — za jedan vaučer (`?vaucer=`) ili zbirno po ugovoru za mesec
 * (`?mesec=YYYY-MM`, po beogradskom vremenu). Davalac njome realizaciju zatvara u
 * svojim knjigama: predaja po vaučeru je promet bez naknade, pa se ne izdaje ni
 * fiskalni račun ni e-faktura.
 *
 * Sadrži podatke davaoca iz SNIMKA ugovora, datum i kontrolni broj ugovora, i za
 * svaki iskorišćen vaučer oznaku, opis, količinu, vreme potvrde, pseudonim imaoca
 * i onoga ko je potvrdio (Politika čl. 29 st. 2 i čl. 34 — davalac vidi pseudonim imaoca),
 * te vrednost po cenovniku iz ugovora. 🔴 Bez POEN-a i bez reči o kasi i plaćanju
 * (brana `potvrda-predaje-izvor.test.ts`).
 *
 * Preuzima je samo korisnik koji vodi upis (odnosno podnosilac ugovora) i
 * administratorski tim; zaposleni davaoca ne. Tuđ ugovor izgleda kao nepostojeći.
 */
export default async function PotvrdaPredajePage({
  params,
  searchParams,
}: {
  params: Promise<{ ugovorId: string }>;
  searchParams: Promise<{ mesec?: string; vaucer?: string }>;
}) {
  const { ugovorId } = await params;
  const sp = await searchParams;
  const session = await sesija();
  if (!session) redirect("/login");
  const t = await getTranslations("vauceri");

  const u = await prisma.ugovorDobra.findUnique({
    where: { id: ugovorId },
    select: {
      podnosilacId: true, upisId: true, upis: { select: { vlasnikUserId: true, drzava: true } },
      vrstaDavaoca: true, naziv: true, adresaSedista: true, maticniBroj: true, pib: true, bpg: true,
      opis: true, cenaPoJedinici: true, potpisanoAt: true, kontrolniBroj: true,
    },
  });
  const smeDaVidi =
    !!u && (u.podnosilacId === session.user.id || u.upis?.vlasnikUserId === session.user.id || jeAdmin(session.user));
  if (!u || !smeDaVidi || !u.potpisanoAt || !u.kontrolniBroj) notFound();

  const mesec = procitajMesec(sp.mesec);
  const vaucerId = typeof sp.vaucer === "string" ? sp.vaucer : null;
  if (!mesec && !vaucerId) notFound();

  const svi = await prisma.vaucer.findMany({
    where: { ugovorId, status: "ISKORISCEN", ...(vaucerId ? { id: vaucerId } : {}) },
    orderBy: { iskoriscenAt: "asc" },
    select: {
      kod: true, iskoriscenAt: true,
      imalac: { select: { pseudonim: true } },
      potvrdio: { select: { pseudonim: true } },
    },
  });
  const stavke = svi.filter((v) => v.iskoriscenAt && (!mesec || kljucMeseca(v.iskoriscenAt) === mesec));
  if (vaucerId && stavke.length === 0) notFound();

  return (
    <Stranica sirina="siroka" className="py-6">
      <NaslovStranice
        nazad={{ href: u.upisId ? `/postani-pokrovitelj/${u.upisId}?tab=vauceri` : "/postani-pokrovitelj", oznaka: t("primerak_nazad") }}
        naslov={t("potvrda_naslov")}
        radnja={<div className="print:hidden"><UgovorAkcije labela={t("primerak_stampaj")} /></div>}
      />

      <Kartica padding="lg" className="print:border-0 print:shadow-none print:rounded-none">
        <PotvrdaPredaje
          p={{
            ...u,
            drzava: drzavaDavaoca(u.upis?.drzava),
            cena: Number(u.cenaPoJedinici),
            zakljucenoAt: u.potpisanoAt,
            kontrolniBroj: u.kontrolniBroj,
            mesec: vaucerId ? null : mesec,
            stavke: stavke.map((v) => ({
              oznaka: v.kod, vreme: v.iskoriscenAt!, imalac: v.imalac?.pseudonim ?? null, potvrdio: v.potvrdio?.pseudonim ?? null,
            })),
            izdatoAt: new Date(),
          }}
        />
      </Kartica>
    </Stranica>
  );
}
