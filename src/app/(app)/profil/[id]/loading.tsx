import Kartica from "@/components/ui/Kartica";
import Stranica from "@/components/ui/Stranica";

/** Obris profila: stoji odmah po dodiru veze, dok server čita profil. */
export default function UcitavanjeProfila() {
  return (
    <Stranica sirina="siroka">
      <div className="h-4 w-32 bg-kolo-border rounded animate-pulse" />
      <Kartica padding="lg" className="space-y-4">
        <div className="flex gap-4">
          <div className="w-16 h-16 rounded-full bg-kolo-border animate-pulse shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-5 w-40 bg-kolo-border rounded animate-pulse" />
            <div className="h-4 w-24 bg-kolo-border rounded animate-pulse" />
          </div>
        </div>
      </Kartica>
    </Stranica>
  );
}
