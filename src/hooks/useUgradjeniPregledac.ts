"use client";

import { useSyncExternalStore } from "react";
import { jeUgradjeniPregledac } from "@/lib/prijava-pravila";

const bezPretplate = () => () => {};

/**
 * Da li je stranica otvorena u ugrađenom pregledaču Instagrama ili Facebook-a.
 * Na serveru (i pri prvom iscrtavanju) `false`, pa se obrazac ne razlikuje
 * između servera i pretraživača; oznaka se pojavi posle hidratacije.
 */
export function useUgradjeniPregledac(): boolean {
  return useSyncExternalStore(
    bezPretplate,
    () => jeUgradjeniPregledac(navigator.userAgent),
    () => false,
  );
}
