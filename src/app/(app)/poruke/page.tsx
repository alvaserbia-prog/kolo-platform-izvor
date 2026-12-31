import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { spisakRazgovora, ucitajRazgovor } from "@/lib/poruke-citanje";
import { sesija } from "@/lib/sesija";
import PorukeKlijent from "./PorukeKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("poruke");
  return { title: t("naslov") };
}

/** Čitanje koje ne uspe ne ruši stranu: tada razgovore zatraži pregledač. */
function iliNull<T>(p: Promise<T>): Promise<T | null> {
  return p.catch((e) => {
    console.error("[poruke] nije pročitano uz stranu", e);
    return null;
  });
}

/**
 * Spisak razgovora i otvoren razgovor (`?k=`) stižu sa stranom (31.12.2026); ranije ih je
 * tražio tek pregledač, a dotle je pisalo „Nema razgovora" i onome ko ih ima.
 */
export default async function PorukePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await sesija();
  if (!session) redirect("/login");

  const { k } = await searchParams;
  const konvId = typeof k === "string" && k ? k : null;
  const ja = { id: session.user.id, pseudonim: session.user.pseudonim };
  const [konverzacije, razgovor] = await Promise.all([
    iliNull(spisakRazgovora(ja.id)),
    konvId ? iliNull(ucitajRazgovor(konvId, ja)) : null,
  ]);

  return (
    <PorukeKlijent
      verified={session.user.verified}
      pocetneKonverzacije={konverzacije}
      pocetniRazgovor={konvId && razgovor ? { ...razgovor, id: konvId } : null}
    />
  );
}
