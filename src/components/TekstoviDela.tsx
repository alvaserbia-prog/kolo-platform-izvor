import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { porukeZaDeo, type DeoSajta } from "@/lib/oblasti-klijenta";

/** Daje klijentskim komponentama tekstove svog dela sajta (`OBLASTI_KLIJENTA`). */
export default async function TekstoviDela({ deo, children }: { deo: DeoSajta; children: React.ReactNode }) {
  return (
    <NextIntlClientProvider messages={porukeZaDeo(await getMessages(), deo)}>{children}</NextIntlClientProvider>
  );
}
