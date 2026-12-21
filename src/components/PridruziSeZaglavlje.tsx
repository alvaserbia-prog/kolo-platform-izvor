"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { klaseDugmeta } from "@/components/ui/Dugme";

/** „Pridruži se" u zaglavlju na računaru; na strani registracije se ne prikazuje (130). */
export default function PridruziSeZaglavlje({ natpis }: { natpis: string }) {
  const pathname = usePathname();
  if (pathname === "/registracija") return null;
  return (
    <Link href="/registracija" className={klaseDugmeta({ varijanta: "zlatno" })}>
      {natpis}
    </Link>
  );
}
