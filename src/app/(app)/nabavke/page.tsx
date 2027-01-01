import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { sesija } from "@/lib/sesija";
import { pocetni } from "@/lib/pocetni";
import { mojPredlog } from "@/lib/protokol/nabavka";
import { pregledNabavki } from "@/lib/protokol/nabavka-pregled";
import NabavkeKlijent from "./NabavkeKlijent";

// Naslov kartice pregledača (iza „ — KOLO" iz korenskog šablona); tekst iz prevoda.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nabavke");
  return { title: t("naslov") };
}

/**
 * Registar predloga i kolektivne nabavke.
 *
 * Registar radi i pre ijedne nabavke: on je mapa rupa u zajednici — šta ljudi
 * traže, a niko iznutra ne nudi (Pravilnik o projektima i kolektivnim nabavkama
 * čl. 10, uz čl. 11 koji zabranjuje nabavku onoga što član već nudi na Pijaci).
 */
export default async function NabavkePage() {
  const session = await sesija();
  if (!session) redirect("/login");
  // Nabavke koristi ko je u Kolu (i gost Kola).
  const [podaci, predlog] = await Promise.all([
    pocetni("nabavke", pregledNabavki(session.user.id)),
    pocetni("nabavke", mojPredlog(session.user.id)),
  ]);
  return (
    <NabavkeKlijent
      zakljucano={!session.user.verified}
      pocetni={podaci}
      pocetniPredlog={predlog ? { naziv: predlog.naziv.naziv } : null}
    />
  );
}
