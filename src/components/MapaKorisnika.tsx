"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import { grupisi } from "@/lib/mapa-pravila";
import { precnikKruga, zbirGrupe, type MestoNaMapi } from "@/lib/mapa-korisnika-pravila";

/** Centar Srbije — početni pogled kad nema tačaka. */
const SRBIJA: [number, number] = [44.2, 20.9];

/**
 * Mapa korisnika po mestu (kartica „Lokacije" na `/sistem`).
 *
 * Svako mesto je krug sa brojem korisnika; bliska mesta se pri manjem uvećanju
 * sabiraju u jedan krug sa ZBIROM (klik uvećava). Klik na mesto pokazuje naziv i
 * broj. 🔴 Samo zbir po mestu — nijedan podatak po licu. Tekst iz podataka ide kroz
 * `textContent`, nikad kao HTML. Leaflet se učitava tek u pretraživaču.
 */
export default function MapaKorisnika({
  mesta,
  tekstovi,
  visina = 420,
}: {
  mesta: MestoNaMapi[];
  tekstovi: { korisnika: (n: number) => string; uvecaj: string };
  visina?: number;
}) {
  const kontejner = useRef<HTMLDivElement>(null);
  const tMapa = useTranslations("common");
  const [zakljucana, setZakljucana] = useState(false);
  const mapa = useRef<LeafletMap | null>(null);
  const sloj = useRef<LayerGroup | null>(null);
  const crtajRef = useRef<() => void>(() => {});

  useEffect(() => {
    let otkazano = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      if (otkazano || !kontejner.current || mapa.current) return;
      // Na dodirnom ekranu mapa se ne pomera jednim prstom dok je čovek ne dodirne.
      const dodir = window.matchMedia("(pointer: coarse)").matches;
      const m = L.map(kontejner.current, { scrollWheelZoom: true, wheelPxPerZoomLevel: 80, dragging: !dodir }).setView(SRBIJA, 7);
      if (dodir) {
        setZakljucana(true);
        m.once("click", () => {
          m.dragging.enable();
          setZakljucana(false);
        });
      }
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      sloj.current = L.layerGroup().addTo(m);
      m.on("zoomend", () => crtajRef.current());
      mapa.current = m;
      kontejner.current.dispatchEvent(new Event("mapa-spremna"));
    })();
    return () => {
      otkazano = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    let prvoUklapanje = true;
    const krug = (broj: number, grupa: boolean) => {
      const d = precnikKruga(broj);
      const el = document.createElement("div");
      el.style.cssText = `width:${d}px;height:${d}px;border-radius:9999px;background:${grupa ? "#1f4f2a" : "#2f6b3a"};color:#fff;border:3px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;box-shadow:0 1px 4px rgba(0,0,0,.3)`;
      el.textContent = String(broj);
      return { el, d };
    };

    const crtaj = async () => {
      const L = (await import("leaflet")).default;
      const m = mapa.current;
      if (!m || !sloj.current) return;
      sloj.current.clearLayers();
      const zum = m.getZoom();
      const projektovane = mesta.map((t) => {
        const p = m.project([t.lat, t.lng], zum);
        return { x: p.x, y: p.y, t };
      });
      for (const g of grupisi(projektovane)) {
        const zbir = zbirGrupe(g.map((x) => x.t));
        const { el, d } = krug(zbir, g.length > 1);
        const ikona = L.divIcon({ className: "", html: el, iconSize: [d, d], iconAnchor: [d / 2, d / 2], popupAnchor: [0, -d / 2] });
        if (g.length > 1) {
          const granice = L.latLngBounds(g.map((x) => [x.t.lat, x.t.lng] as [number, number]));
          L.marker(granice.getCenter(), { icon: ikona, title: `${tekstovi.korisnika(zbir)} — ${tekstovi.uvecaj}`, keyboard: true })
            .on("click", () => m.fitBounds(granice, { padding: [40, 40], maxZoom: 13 }))
            .addTo(sloj.current);
          continue;
        }
        const t = g[0].t;
        const kartica = document.createElement("div");
        const naziv = document.createElement("strong");
        naziv.textContent = t.naziv;
        const broj = document.createElement("div");
        broj.textContent = tekstovi.korisnika(t.broj);
        kartica.append(naziv, broj);
        const marker = L.marker([t.lat, t.lng], { icon: ikona, title: t.naziv, keyboard: true }).bindPopup(kartica);
        marker.on("mouseover", () => marker.openPopup());
        marker.on("click", () => marker.openPopup());
        marker.addTo(sloj.current);
      }
      if (prvoUklapanje && mesta.length > 0) {
        prvoUklapanje = false;
        const granice = L.latLngBounds(mesta.map((t) => [t.lat, t.lng] as [number, number]));
        m.fitBounds(granice, { padding: [30, 30], maxZoom: 11 });
      }
    };
    crtajRef.current = () => void crtaj();
    void crtaj();
    const el = kontejner.current;
    const naSpremno = () => void crtaj();
    el?.addEventListener("mapa-spremna", naSpremno);
    return () => el?.removeEventListener("mapa-spremna", naSpremno);
  }, [mesta, tekstovi]);

  return (
    <div className="relative">
      <div ref={kontejner} className="w-full rounded-kartica border border-kolo-border overflow-hidden z-0" style={{ height: `min(${visina}px, 55vh)` }} />
      {zakljucana && (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] mx-auto w-max max-w-[90%] rounded-full bg-kolo-text/80 px-3 py-1.5 text-center text-xs font-medium text-white">
          {tMapa("mapa_dodirni")}
        </p>
      )}
    </div>
  );
}
