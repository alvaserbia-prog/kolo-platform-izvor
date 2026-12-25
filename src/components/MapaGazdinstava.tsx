"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import "leaflet/dist/leaflet.css";
import { dodajPodlogu } from "@/lib/mapa-podloga";
import type { Map as LeafletMap, Marker } from "leaflet";

/** Centar Srbije — početni pogled kad nema tačaka. */
const SRBIJA: [number, number] = [44.2, 20.9];

/**
 * Mapa na kojoj korisnik bira JEDNU tačku: adresu pokrovitelja, mesto predaje ili mesto
 * proizvođača domaće hrane. Leaflet se učitava tek u pretraživaču (pristupa `window`).
 */
export default function MapaGazdinstava({
  izbor,
  onIzbor,
  centar,
  zumCentra = 14,
  visina = 420,
}: {
  /** Trenutno izabrana tačka (ili null). */
  izbor?: { lat: number; lng: number } | null;
  onIzbor?: (t: { lat: number; lng: number }) => void;
  /** Gde da se mapa centrira (npr. izabrano naselje). */
  centar?: [number, number] | null;
  /** Zum pri centriranju — za naselje šire, za pronađenu adresu bliže. */
  zumCentra?: number;
  visina?: number;
}) {
  const kontejner = useRef<HTMLDivElement>(null);
  const tMapa = useTranslations("common");
  const [zakljucana, setZakljucana] = useState(false);
  const mapa = useRef<LeafletMap | null>(null);
  const izabrana = useRef<Marker | null>(null);
  const onIzborRef = useRef(onIzbor);
  useEffect(() => {
    onIzborRef.current = onIzbor;
  }, [onIzbor]);

  // Inicijalizacija — jednom.
  useEffect(() => {
    let otkazano = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      if (otkazano || !kontejner.current || mapa.current) return;
      // Točkić zumira kad je kursor nad mapom (odluka vlasnika, 18.10.2026) — bez
      // klikanja na plus i minus. Van mape točkić i dalje pomera stranicu.
      // Na dodirnom ekranu mapa se ne pomera jednim prstom dok je čovek ne
      // dodirne — inače hvata prevlačenje i stranica se preko nje ne skroluje.
      const dodir = window.matchMedia("(pointer: coarse)").matches;
      const m = L.map(kontejner.current, { scrollWheelZoom: true, wheelPxPerZoomLevel: 80, dragging: !dodir }).setView(SRBIJA, 7);
      if (dodir) {
        setZakljucana(true);
        m.once("click", () => {
          m.dragging.enable();
          setZakljucana(false);
        });
      }
      dodajPodlogu(L, m);
      m.on("click", (e) => {
        onIzborRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
      mapa.current = m;
      // Prvo iscrtavanje tačaka posle učitavanja.
      kontejner.current.dispatchEvent(new Event("mapa-spremna"));
    })();
    return () => {
      otkazano = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Izabrana tačka (režim izbora).
  useEffect(() => {
    const crtaj = async () => {
      const L = (await import("leaflet")).default;
      const m = mapa.current;
      if (!m) return;
      izabrana.current?.remove();
      izabrana.current = null;
      if (izbor) {
        // Tačka se pomera prevlačenjem ili klikom na mapu.
        const oznaka = L.marker([izbor.lat, izbor.lng], {
          draggable: true,
          icon: L.divIcon({
            className: "",
            iconSize: [26, 26],
            html: '<span style="display:block;width:26px;height:26px;border-radius:9999px;border:3px solid #ffffff;background:#b8862b;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>',
          }),
        }).addTo(m);
        oznaka.on("dragend", () => {
          const { lat, lng } = oznaka.getLatLng();
          onIzborRef.current?.({ lat, lng });
        });
        izabrana.current = oznaka;
      }
    };
    void crtaj();
    const el = kontejner.current;
    const naSpremno = () => void crtaj();
    el?.addEventListener("mapa-spremna", naSpremno);
    return () => el?.removeEventListener("mapa-spremna", naSpremno);
  }, [izbor]);

  // Centriranje na izabrano naselje.
  useEffect(() => {
    if (!centar) return;
    const m = mapa.current;
    if (m) m.setView(centar, zumCentra);
    const el = kontejner.current;
    const naSpremno = () => mapa.current?.setView(centar, zumCentra);
    el?.addEventListener("mapa-spremna", naSpremno);
    return () => el?.removeEventListener("mapa-spremna", naSpremno);
  }, [centar, zumCentra]);

  return (
    <div className="relative">
      <div
        ref={kontejner}
        className="w-full rounded-kartica border border-kolo-border overflow-hidden z-0"
        style={{ height: `min(${visina}px, 55vh)` }}
      />
      {zakljucana && (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] mx-auto w-max max-w-[90%] rounded-full bg-kolo-text/80 px-3 py-1.5 text-center text-xs font-medium text-white">
          {tMapa("mapa_dodirni")}
        </p>
      )}
    </div>
  );
}
