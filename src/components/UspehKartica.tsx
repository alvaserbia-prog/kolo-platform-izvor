"use client";

import Kartica from "@/components/ui/Kartica";
import Dugme from "@/components/ui/Dugme";

/**
 * Pun „uspeh" ekran (zeleni krug + kvačica + naslov + opis + dugme),
 * stilski usklađen sa ekranom posle postavljanja oglasa (NoviOglasForma).
 * Renderuje se unutar kartice (Kartica) da legne u layout /verifikacija.
 */
export default function UspehKartica({
  naslov,
  opis,
  dugmeTekst,
  onDugme,
  drugoDugme,
  dodatak,
}: {
  naslov: string;
  opis: React.ReactNode;
  dugmeTekst: string;
  onDugme: () => void;
  /** Sporedno dugme (npr. „Zatvori"), ispod glavnog. */
  drugoDugme?: { tekst: string; onKlik: () => void };
  /** Još jedno dugme u istom redu, kad radnja nije prelazak na drugu stranu (npr. „Pokaži svoj kod"). */
  dodatak?: React.ReactNode;
}) {
  return (
    <Kartica padding="lg">
      <div className="text-center space-y-4 py-6">
        <ZnakUspeha />
        <h2 className="kolo-naslov">{naslov}</h2>
        <p className="text-sm text-kolo-muted max-w-sm mx-auto">{opis}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Dugme onClick={onDugme} velicina="lg">
            {dugmeTekst}
          </Dugme>
          {drugoDugme && (
            <Dugme onClick={drugoDugme.onKlik} velicina="lg" varijanta="sekundarno">
              {drugoDugme.tekst}
            </Dugme>
          )}
          {dodatak}
        </div>
      </div>
    </Kartica>
  );
}

/**
 * Krug koji se zatvara, pa kvačica (Z9, 20.12.2026): isti znak za svaki trenutak
 * uspeha (nalog otvoren, prvi oglas, prepis POEN-a, „Poznajemo se", uvođenje u Kolo).
 * Animacija je u `globals.css` i poštuje podešavanje „manje pokreta".
 */
export function ZnakUspeha({ className = "mx-auto" }: { className?: string }) {
  return (
    <div className={`kolo-uspeh-znak flex size-16 items-center justify-center rounded-full bg-kolo-green-100 ${className}`} aria-hidden="true">
      <svg className="size-16 text-kolo-green-700" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <circle className="kolo-uspeh-krug" cx="32" cy="32" r="30" strokeWidth={2.5} transform="rotate(-90 32 32)" />
        <path className="kolo-uspeh-kvacica" d="M20 33l8 8 16-18" strokeWidth={3.5} />
      </svg>
    </div>
  );
}
