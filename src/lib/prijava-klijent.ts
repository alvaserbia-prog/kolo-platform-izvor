/**
 * Gde ide čovek posle uspešne prijave (lozinkom ili Google-om) — u pretraživaču.
 *
 * Nalog koji vodič još nije video (`vodicVidjenAt` prazan — tek registrovan
 * nalog, ili nalog vraćen na dan registracije) vodi se na `/dobrodosli`, isto
 * kao odmah po registraciji; ostali na Početnu. Isto pravilo važi za oba ulaza:
 * dok je Google prijava postojećeg naloga vodila na `/sistem`, vodič se pri
 * njoj nije otvarao nikome.
 *
 * Pad zahteva ne sme da zadrži prijavu: tada se ide na Početnu.
 */
export async function prvoOdrediste(): Promise<string> {
  try {
    const res = await fetch("/api/me", { cache: "no-store" });
    if (!res.ok) return "/pocetna";
    const me = await res.json();
    if (!me?.vodicPotreban) return "/pocetna";
    // Isti jednokratni znak koji postavlja registracija — vodič po njemu zna
    // da je ovo prvi prolaz (gornje dugme „Preskoči", a ne „Zatvori").
    try {
      sessionStorage.setItem("kolo-welcome", "1");
    } catch {
      /* nedostupan — vodič se i dalje otvara, samo sa dugmetom „Zatvori" */
    }
    return "/dobrodosli";
  } catch {
    return "/pocetna";
  }
}
