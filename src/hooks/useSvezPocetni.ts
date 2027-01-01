"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Uz `useQuery` sa `initialData` koji stiže sa stranom. Ekran otvoren ponovo u istoj poseti ima
 * u kešu pregledača podatke starije od onih koje je server upravo poslao, a `initialData` važi
 * samo za prazan keš; ovde se u keš upisuje noviji od ta dva.
 */
export function useSvezPocetni<T>(oblast: string, kljuc: string, pocetni: T | null, procitanAt: number) {
  const upiti = useQueryClient();
  useEffect(() => {
    const k = kljuc ? [oblast, kljuc] : [oblast];
    if (pocetni && (upiti.getQueryState(k)?.dataUpdatedAt ?? 0) < procitanAt)
      upiti.setQueryData(k, pocetni, { updatedAt: procitanAt });
  }, [upiti, oblast, kljuc, pocetni, procitanAt]);
}
