import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { jeAdmin, jeZadruzniAdmin } from "@/lib/dozvole";
import Stranica from "@/components/ui/Stranica";
import NaslovStranice from "@/components/ui/NaslovStranice";
import ZadrugeTab from "../ZadrugeTab";

/**
 * `/admin/zadruga` — ekran zadružnog admina (Pravilnik o zadrugama čl. 15; registar
 * 2026-10, U2). Lice koje predloži zadruga vidi samo ovo: zapis, zadrugare i radnje
 * svoje zadruge. Ostatak admin panela (`/admin`) mu je zatvoren jer `jeAdmin` za
 * nivo ZADRUGA vraća `false`. Admin koji ovde dođe ide na pun tab „Zadruge".
 */
export default async function ZadruzniAdminPage() {
  const session = await sesija();
  if (!session) redirect("/login");
  if (jeAdmin(session.user)) redirect("/admin?tab=zadruge");
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { admin: true, adminZadrugaId: true } });
  if (!jeZadruzniAdmin(me) || !me?.adminZadrugaId) redirect("/dashboard");
  const t = await getTranslations("admin");
  return (
    <Stranica sirina="siroka">
      <NaslovStranice naslov={t("zad_admin_naslov")} />
      <ZadrugeTab />
    </Stranica>
  );
}
