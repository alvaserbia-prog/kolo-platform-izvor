"use client";

import { useEffect, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { klaseDugmeta } from "@/components/ui/Dugme";

/**
 * Zlatno „Pridruži se" u zaglavlju na telefonu (gost). Na naslovnoj se pojavljuje tek
 * kad prvi ekran izađe iz vidnog polja, jer prvi ekran već nosi isto dugme (novi
 * koncept sajta, 17.12.2026). Na ostalim javnim stranicama stoji uvek.
 */
export default function ZlatnoUZaglavlju({ natpis }: { natpis: string }) {
  const pathname = usePathname() || "/";
  const naNaslovnoj = pathname === "/";
  const [vidljivo, setVidljivo] = useState(!naNaslovnoj);

  useEffect(() => {
    if (!naNaslovnoj) {
      setVidljivo(true);
      return;
    }
    const prviEkran = document.getElementById("pocetna-prvi-ekran");
    if (!prviEkran) {
      setVidljivo(true);
      return;
    }
    setVidljivo(false);
    const posmatrac = new IntersectionObserver(([u]) => setVidljivo(!u.isIntersecting), { threshold: 0 });
    posmatrac.observe(prviEkran);
    return () => posmatrac.disconnect();
  }, [naNaslovnoj]);

  // Na strani registracije nema dugmeta „Pridruži se" (130): čovek je već tu.
  if (!vidljivo || pathname === "/registracija") return null;
  return (
    <Link href="/registracija" className={klaseDugmeta({ varijanta: "zlatno" }) + " md:hidden ml-auto mr-1 px-3"}>
      {natpis}
    </Link>
  );
}
