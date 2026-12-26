import PublicHeader from "@/components/PublicHeader";
import PublicFooter from "@/components/PublicFooter";
import TekstoviDela from "@/components/TekstoviDela";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <TekstoviDela deo="javno">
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
