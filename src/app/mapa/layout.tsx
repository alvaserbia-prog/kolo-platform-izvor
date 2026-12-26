import AppShell from "@/components/AppShell";
import PublicHeader from "@/components/PublicHeader";
import PublicFooter from "@/components/PublicFooter";
import { sesija } from "@/lib/sesija";
import { jeAdmin, jeZadruzniAdmin, mozeNadzor } from "@/lib/dozvole";
import TekstoviDela from "@/components/TekstoviDela";

/**
 * Mapa ima sopstveni raspored, kao i Pijaca: javna je (Pravilnik o domaćoj hrani čl. 7;
 * donacije čl. 26 st. 2) i vidi je i neprijavljen posetilac, a prijavljen član je gleda
 * unutar rasporeda sa bočnim menijem. Isti raspored deli spisak firmi.
 */
export default async function MapaLayout({ children }: { children: React.ReactNode }) {
  const session = await sesija();

  if (session) {
    return (
      <TekstoviDela deo="mapaPrijavljen">
        <AppShell
          verified={session.user.verified}
          isAdmin={jeAdmin(session.user) || jeZadruzniAdmin(session.user)}
          jeNadzornik={mozeNadzor(session.user)}
        >
          {children}
        </AppShell>
      </TekstoviDela>
    );
  }

  return (
    <TekstoviDela deo="mapaGost">
      <div className="min-h-screen bg-kolo-bg flex flex-col">
        <PublicHeader />
        <main className="w-full flex-1 px-4 py-5 md:px-8 md:py-6">
          {/* Isti okvir kao `AppShell` i Pijaca: centriran okvir široke mere, a uska
              stranica stoji uz levu ivicu (odluka vlasnika 05.12.2026). */}
          <div className="mx-auto w-full max-w-siroka">{children}</div>
        </main>
        <PublicFooter />
      </div>
    </TekstoviDela>
  );
}
