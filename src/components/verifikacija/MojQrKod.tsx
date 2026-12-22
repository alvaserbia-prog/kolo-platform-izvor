"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import dynamic from "next/dynamic";
import UspehKartica from "@/components/UspehKartica";
import Dugme from "@/components/ui/Dugme";
import Obavestenje from "@/components/ui/Obavestenje";
import Kartica from "@/components/ui/Kartica";
import NaslovSekcije from "@/components/ui/NaslovSekcije";
import { useQueryClient } from "@tanstack/react-query";
import { ME_KEY } from "@/hooks/useMe";
import { usePozovi } from "@/hooks/usePozovi";

// qrcode.react (deljen chunk sa html5-qrcode, ~361KB) — lenjo: QR se crta tek kad
// korisnik generiše kod, pa ne ulazi u početni bundle verifikacije.
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), {
  ssr: false,
});

type Token = {
  token: string;
  brojCifara: string;
  expiresAt: string;
};

type MojIndeks = {
  /** Status učesnika (set 4.8.2) — jedini pouzdan znak da se nešto upisalo. */
  status?: string | null;
  tip: string;
  indeks: number;
  brojVerifikacijaObavljenih: number;
};

/**
 * Generiše token za verifikaciju i prikazuje QR + 6-cifren broj + countdown (24 sata).
 * Polluje moj-indeks endpoint i pokazuje obaveštenje kad se verifikacija desi.
 *
 * Kod pokazuje korisnik (da ga verifikuje neko ko ga lično zna) i gost Kola
 * (da ga potvrdi član Kola — `zaClanaBezPotvrde`). Promena se prepoznaje po
 * STATUSU: kod potvrde gosta Kola ni tip ni indeks se ne menjaju.
 */
function formatPreostalo(sekundi: number): string {
  const h = Math.floor(sekundi / 3600);
  const m = Math.floor((sekundi % 3600) / 60);
  const s = sekundi % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}
export default function MojQrKod({
  zaClanaBezPotvrde = false,
  uProzoru = false,
  onZatvori,
}: {
  zaClanaBezPotvrde?: boolean;
  /** U prozoru: „Zatvori" na kartici uspeha zatvara i prozor (inače bi ostao otvoren posle osvežavanja). */
  onZatvori?: () => void;
  /** U prozoru („Pokaži svoj kod" iz zaglavlja Potvrda): kod se pravi odmah, bez kartice i naslova (naslov nosi prozor). */
  uProzoru?: boolean;
} = {}) {
  const t = useTranslations("verifikacija");
  const tp = useTranslations("pozivnica");
  const router = useRouter();
  const qc = useQueryClient();
  const { kod: kodPozivnice, pozovi, obavestenje: obavestenjePozivnice } = usePozovi();
  // `update()` forsira refetch JWT-a iz baze (auth.ts preskače 5-min interval na
  // "update" trigger) — bez ovoga bi tek verifikovan korisnik do 5 min i dalje
  // bio "neverifikovan" (nema postavljanja oglasa) dok se ne izloguje/uloguje.
  const { update: osveziSesiju } = useSession();
  const osveziRef = useRef<Promise<unknown> | null>(null);
  const [token, setToken] = useState<Token | null>(null);
  const [preostalo, setPreostalo] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [obavestenje, setObavestenje] = useState<string | null>(null);
  const [statusPriUspehu, setStatusPriUspehu] = useState<string | null>(null);
  const tikerRef = useRef<NodeJS.Timeout | null>(null);
  const pollerRef = useRef<NodeJS.Timeout | null>(null);
  const pocetniRef = useRef<MojIndeks | null>(null);

  async function generisi() {
    setLoading(true);
    setError(null);
    setObavestenje(null);
    try {
      const res = await fetch("/api/verifikacija/token", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t("greska_opsta"));
        setLoading(false);
        return;
      }
      setToken(data);
      // Snimi početni indeks da bismo detektovali promenu
      const indeksRes = await fetch("/api/verifikacija/moj-indeks");
      if (indeksRes.ok) {
        pocetniRef.current = await indeksRes.json();
      }
    } catch {
      setError(t("greska_mreza"));
    } finally {
      setLoading(false);
    }
  }

  // U prozoru se kod pravi čim se prozor otvori — dugme „Pokaži svoj kod" ne vodi
  // na drugo dugme (odluka vlasnika 29.11.2026).
  const pokrenutoRef = useRef(false);
  useEffect(() => {
    if (!uProzoru || pokrenutoRef.current) return;
    pokrenutoRef.current = true;
    void generisi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uProzoru]);

  useEffect(() => {
    if (!token) return;
    const exp = new Date(token.expiresAt).getTime();
    const update = () => setPreostalo(Math.max(0, Math.ceil((exp - Date.now()) / 1000)));
    update();
    tikerRef.current = setInterval(update, 1000);
    return () => {
      if (tikerRef.current) clearInterval(tikerRef.current);
    };
  }, [token]);

  // Polling: kad se indeks ili tip promeni → verifikacija se desila
  useEffect(() => {
    if (!token || obavestenje) return;
    pollerRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/verifikacija/moj-indeks");
        if (!res.ok) return;
        const sada: MojIndeks = await res.json();
        const pocetak = pocetniRef.current;
        if (
          pocetak &&
          (sada.status !== pocetak.status || sada.tip !== pocetak.tip || sada.indeks > pocetak.indeks)
        ) {
          setStatusPriUspehu(sada.status ?? null);
          setObavestenje("uspeh");
          if (pollerRef.current) clearInterval(pollerRef.current);
          // Nov status se odmah upisuje u sesiju (JWT cookie), ali se stranica NE
          // osvežava sama: posle osvežavanja potvrđenom više ne treba „Pokaži kod",
          // pa je kartica „Upisano je!" nestajala posle sekunde, pre nego što se
          // pročita. Kartica stoji dok je čovek ne zatvori (odluka vlasnika,
          // 24.10.2026) — gostu Kola nosi rečenice koje akt traži na ekranu.
          osveziRef.current = osveziSesiju().catch(() => {});
          // Tek upisani u Kolo dobija svoj kod pozivnice — da dugme na kartici radi odmah.
          void qc.invalidateQueries({ queryKey: ME_KEY });
        }
      } catch {
        // ignoriši mrežne greške u pollingu
      }
    }, 2000);
    return () => {
      if (pollerRef.current) clearInterval(pollerRef.current);
    };
  }, [token, obavestenje, router, osveziSesiju, qc]);

  const istekao = preostalo === 0 && token !== null && !obavestenje;
  const formatBroj = token
    ? `${token.brojCifara.slice(0, 3)} ${token.brojCifara.slice(3)}`
    : null;

  if (obavestenje) {
    return (
      <UspehKartica
        // Posle ulaska „U Kolu si!", a za prelazak iz gosta u člana „Sada si član Kola!" (158).
        naslov={zaClanaBezPotvrde && statusPriUspehu !== "CLAN_BEZ_POTVRDE" ? t("qr_uspeh_naslov_clan") : t("qr_uspeh_naslov")}
        opis={
          <>
            {statusPriUspehu === "CLAN_BEZ_POTVRDE"
              ? `${t("qr_uspeh_opis_uvodjenje")} ${tp("posle_ulaska_gost")}`
              : t("qr_uspeh_opis_clan_kola")}
          </>
        }
        // Pozivnica (460): i ko je upravo ušao u Kolo može da pozove poznanika.
        dodatak={
          <>
            <Dugme velicina="lg" varijanta="sekundarno" disabled={!kodPozivnice} onClick={() => void pozovi()}>
              {tp("dugme_posalji")}
            </Dugme>
            {obavestenjePozivnice && (
              <Obavestenje vrsta={obavestenjePozivnice.vrsta} className="mt-3">
                {obavestenjePozivnice.tekst}
              </Obavestenje>
            )}
          </>
        }
        dugmeTekst={t("qr_uspeh_dugme")}
        onDugme={async () => {
          // Sačekaj da osvežena sesija stigne u cookie pre navigacije — inače bi
          // munjevit klik odveo na Pijacu sa još starim (neverifikovanim) JWT-om.
          if (osveziRef.current) await osveziRef.current;
          router.push("/pijaca");
        }}
        drugoDugme={{
          tekst: t("qr_uspeh_zatvori"),
          onKlik: async () => {
            if (osveziRef.current) await osveziRef.current;
            onZatvori?.();
            router.refresh();
          },
        }}
      />
    );
  }

  const sadrzaj = (
    <>
      {!token && !uProzoru && (
        <>
          <p className="text-sm text-kolo-muted mb-3">
            {zaClanaBezPotvrde ? t("qr_uputstvo_bez_potvrde") : t("qr_uputstvo")}
          </p>
          <Dugme onClick={generisi} disabled={loading}>
            {loading ? t("qr_generisem") : t("qr_generisi")}
          </Dugme>
        </>
      )}

      {uProzoru && (
        <p className="text-sm text-kolo-muted">
          {zaClanaBezPotvrde ? t("qr_uputstvo_prozor_bez_potvrde") : t("qr_uputstvo_prozor")}
        </p>
      )}
      {!token && uProzoru && !error && <p className="text-sm text-kolo-muted">{t("qr_generisem")}</p>}

      {token && !istekao && (
        <div className="space-y-3">
          <div className="text-sm text-kolo-muted">
            {t("qr_vazi_jos")} <span className="font-mono font-semibold">{formatPreostalo(preostalo)}</span>
          </div>
          <div className="flex justify-center bg-white p-4 rounded-kontrola border border-kolo-border">
            <QRCodeSVG value={token.token} size={uProzoru ? 160 : 200} />
          </div>
          <div className="text-center">
            <div className="text-xs text-kolo-muted">{t("qr_ili_broj")}</div>
            <div className="text-3xl font-mono font-bold tracking-wider mt-1">{formatBroj}</div>
          </div>
        </div>
      )}

      {istekao && (
        <div className="space-y-3">
          <Obavestenje vrsta="info">{t("qr_istekao")}</Obavestenje>
          <Dugme onClick={generisi} disabled={loading}>
            {loading ? t("qr_generisem") : t("qr_obnovi")}
          </Dugme>
        </div>
      )}

      {error && <Obavestenje vrsta="greska" className="mt-3">{error}</Obavestenje>}
    </>
  );

  if (uProzoru) return <div className="space-y-3">{sadrzaj}</div>;

  return (
    <Kartica padding="lg">
      <div className="mb-4">
        <NaslovSekcije>{t("qr_naslov")}</NaslovSekcije>
      </div>
      {sadrzaj}
    </Kartica>
  );
}
