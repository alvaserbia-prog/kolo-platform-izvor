import type * as Leaflet from "leaflet";

/**
 * Podloga mape sa nazivima na latinici (odluka vlasnika 05.12.2026).
 *
 * Globalni OpenStreetMap ispisuje nazive u Srbiji ćirilicom, a sajt je na latinici.
 * Latinične pločice za region daje zajednica OpenStreetMap Srbija
 * (`tiles.openstreetmap.rs/lat/`); one pokrivaju samo pravougaonik regiona, pa se
 * van njega (i na sitnoj razmeri) pločica uzima sa globalnog OpenStreetMap-a —
 * isti obrazac koristi i njihov sloj „OSMSrbija".
 *
 * Njihov server crta pločicu na zahtev i nova ume da ne stigne (greška ili 404, viđeno
 * 05.12.2026 nad Zagrebom). Tada se ista pločica jednom uzima sa globalnog
 * OpenStreetMap-a, da na mapi ne ostane rupa.
 *
 * Jedno mesto za sve tri mape (`MapaDomacih`, `MapaGazdinstava`, `MapaKorisnika`).
 */
const SEVER = 47.14;
const JUG = 40.88;
const ZAPAD = 11.15;
const ISTOK = 25.41;

const globalna = (c: Leaflet.Coords) => `https://tile.openstreetmap.org/${c.z}/${c.x}/${c.y}.png`;

export function dodajPodlogu(L: typeof Leaflet, mapa: Leaflet.Map): Leaflet.TileLayer {
  const oblast = L.latLngBounds(L.latLng(SEVER, ZAPAD), L.latLng(JUG, ISTOK));
  const Podloga = L.TileLayer.extend({
    getTileUrl(this: Leaflet.TileLayer & { _tileCoordsToBounds(c: Leaflet.Coords): Leaflet.LatLngBounds }, c: Leaflet.Coords) {
      if (c.z >= 6 && oblast.contains(this._tileCoordsToBounds(c))) {
        return `https://tiles.openstreetmap.rs/lat/${c.z}/${c.x}/${c.y}.png`;
      }
      return globalna(c);
    },
  });
  const sloj = new (Podloga as unknown as new (url: string, o: Leaflet.TileLayerOptions) => Leaflet.TileLayer)("", {
    maxZoom: 18,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openstreetmap.rs">OpenStreetMap Srbija</a>',
  });
  sloj.on("tileerror", (e: Leaflet.TileErrorEvent) => {
    const slika = e.tile as HTMLImageElement;
    if (slika.dataset.rezerva) return;
    slika.dataset.rezerva = "1";
    slika.src = globalna(e.coords);
  });
  return sloj.addTo(mapa);
}
