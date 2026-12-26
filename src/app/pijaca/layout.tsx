import PamtiSkrol from "@/components/PamtiSkrol";
import AppShell from "@/components/AppShell";
import PublicHeader from "@/components/PublicHeader";
import PublicFooter from "@/components/PublicFooter";
import { sesija } from "@/lib/sesija";
import { jeAdmin, jeZadruzniAdmin, mozeNadzor } from "@/lib/dozvole";
import TekstoviDela from "@/components/TekstoviDela";

export default async function PijacaLayout({ children }: { children: React.ReactNode }) {
  const session = await sesija();

  if (session) {
    // `session.user` već nosi tipKorisnika+admin → nadzor status bez DB poziva.
    return (
      <TekstoviDela deo="pijacaPrijavljen">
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
    <TekstoviDela deo="pijacaGost">
      <div className="min-h-screen bg-kolo-bg flex flex-col">
        <PamtiSkrol />
        <PublicHeader />
        {/* Isti razmaci i isti okvir kao u `AppShell`-u (centriran okvir široke mere);
            širinu sadržaja daje `Stranica` u samoj stranici (`siroka` za Pijacu, `uska` za
            oglas). Bez okvira je sadržaj gostu stajao uz levu ivicu, dok je zaglavlje
            centrirano (vlasnik 29.11.2026: „Pijaca kad sam izlogovan beži levo"). */}
        <main className="w-full flex-1 px-4 py-5 md:px-8 md:py-6">
          <div className="mx-auto w-full max-w-siroka">{children}</div>
        </main>
        <PublicFooter />
      </div>
    </TekstoviDela>
  );
}
