import TekstoviDela from "@/components/TekstoviDela";

/** Oblast `admin` stiže u pregledač samo ovde. Pristup proveravaju same strane. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <TekstoviDela deo="admin">{children}</TekstoviDela>;
}
