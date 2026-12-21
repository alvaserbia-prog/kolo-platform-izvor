"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { veziIzKolacica } from "@/lib/pozivnica-klijent";

/**
 * U delu za prijavljene: kad u kolačiću čeka kod pozivnice (nalog otvoren preko linka,
 * Google prijava ili prijava), veže ga za nalog i osveži stranicu. Ništa ne crta.
 */
export default function PozivnicaVezivanje() {
  const router = useRouter();
  useEffect(() => {
    void veziIzKolacica().then((vezana) => {
      if (vezana) router.refresh();
    });
  }, [router]);
  return null;
}
