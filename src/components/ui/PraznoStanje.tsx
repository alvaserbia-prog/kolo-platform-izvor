import type { ReactNode } from "react";

/**
 * Prazno stanje liste: ikonica, naslov, opis i jedna radnja — visine po
 * sadržaju. Prazne kartice su ranije zauzimale 450–640 px sa jednom
 * rečenicom u sredini i gurale korisne radnje ispod prvog ekrana.
 */
export default function PraznoStanje({
  naslov,
  opis,
  radnja,
  ikona,
  kompaktno = false,
}: {
  naslov: ReactNode;
  opis?: ReactNode;
  radnja?: ReactNode;
  ikona?: ReactNode;
  kompaktno?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center text-center gap-2 ${kompaktno ? "py-4" : "py-8"}`}>
      <div className="text-kolo-green-500" aria-hidden="true">
        {ikona ?? (
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            {/* Prazna fioka. Ranija podrazumevana ikonica (pravougaonik sa trakom)
                čitala se kao platna kartica — loša slika uz POEN (pregled 05.12.2026). */}
            <path d="M22 12h-6l-2 3h-4l-2-3H2" />
            <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
          </svg>
        )}
      </div>
      <p className="text-sm font-semibold text-kolo-text">{naslov}</p>
      {opis && <p className="max-w-xs text-sm text-kolo-muted">{opis}</p>}
      {radnja && <div className="mt-1">{radnja}</div>}
    </div>
  );
}
