import PamtiSkrol from "@/components/PamtiSkrol";
import AppShell from "@/components/AppShell";
import PublicHeader from "@/components/PublicHeader";
import PublicFooter from "@/components/PublicFooter";
import { sesija } from "@/lib/sesija";
import { jeAdmin, jeZadruzniAdmin, mozeNadzor } from "@/lib/dozvole";
import TekstoviDela from "@/components/TekstoviDela";

/**
 * Sistem ima sopstveni raspored, kao Zadruge i Škole (odluka vlasnika, 24.10.2026):
 * kartice i zbirovi su javni i vidi ih neprijavljen posetilac, a prijavljen ih gleda
 * unutar rasporeda sa bočnim menijem. Spiskove (učesnici, razmene, zapisi, donacije)
 * gostu server ni ne čita — Politika privatnosti čl. 11 st. 4, gost vidi samo agregat.
 */
export default async function SistemLayout({ children }: { children: React.ReactNode }) {
  const session = await sesija();

  if (session) {
    return (
      <TekstoviDela deo="sistemPrijavljen">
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
    <TekstoviDela deo="sistemGost">
      <div className="min-h-screen bg-kolo-bg flex flex-col">
        <PamtiSkrol />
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
