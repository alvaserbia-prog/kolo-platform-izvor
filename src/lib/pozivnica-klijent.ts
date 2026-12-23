/**
 * Pozivnica u pretraživaču: kod iz linka čeka u kolačiću dok se nalog ne otvori ili
 * prijavi (i preko Google prijave), pa se jednom veže za nalog (`/api/pozivnica/vezi`).
 * Kod nije tajna: isti link čovek šalje svima koje poziva.
 */
import { jeIspravanKod, KOLACIC_DANA, KOLACIC_POZIVNICE } from "@/lib/pozivnica-pravila";

export function zapamtiKodPozivnice(kod: string): void {
  if (!jeIspravanKod(kod)) return;
  document.cookie = `${KOLACIC_POZIVNICE}=${kod}; path=/; max-age=${KOLACIC_DANA * 24 * 60 * 60}; samesite=lax`;
}

function procitajKod(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${KOLACIC_POZIVNICE}=([^;]*)`));
  return m && jeIspravanKod(m[1]) ? m[1] : null;
}

function obrisiKod(): void {
  document.cookie = `${KOLACIC_POZIVNICE}=; path=/; max-age=0; samesite=lax`;
}

/**
 * Zbirno brojanje (odluka vlasnika 23.12.2026): šalje se samo da se nešto desilo, ne i ko.
 * Ne čeka se i ne baca, a `keepalive` ga dovršava i kad telefon pređe u drugu aplikaciju.
 */
export function zabeleziBrojPozivnice(podatak: { sta: "pritisnuto" } | { sta: "otvoreno"; kod: string }): void {
  void fetch("/api/pozivnica/broj", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(podatak),
    keepalive: true,
  }).catch(() => {});
}

let uToku: Promise<boolean> | null = null;

/**
 * Ako u kolačiću čeka kod, veže ga za prijavljen nalog i briše kolačić. Vraća `true`
 * kad je pozivnica vezana. Više poziva istovremeno deli jedan zahtev.
 */
export function veziIzKolacica(): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  const kod = procitajKod();
  if (!kod) return Promise.resolve(false);
  if (uToku) return uToku;
  uToku = fetch("/api/pozivnica/vezi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kod }),
  })
    .then(async (r) => {
      if (r.status === 401) return false; // još nije prijavljen — kod čeka
      obrisiKod();
      const data = await r.json().catch(() => null);
      return data?.ishod === "VEZANA";
    })
    .catch(() => false)
    .finally(() => {
      uToku = null;
    });
  return uToku;
}
