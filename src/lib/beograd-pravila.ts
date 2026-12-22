// Beograd kao krovno mesto (odluka vlasnika 18.12.2026).
//
// „Beograd” se ne bira kao mesto: bira se jedna od sedamnaest gradskih opština ili
// prigradsko naselje. Ostali gradovi ostaju kakvi jesu (Novi Sad i Petrovaradin, Niš i
// Niška Banja su zasebna mesta). Krovno mesto služi pretrazi: filter „Beograd” na Pijaci
// obuhvata svako beogradsko mesto. Udaljenost se i dalje računa po mestu koje je izabrano.
//
// Čista pravila, bez importa — uvozi ih i pretraživač.
//
// Izvor naselja: popisni spisak naselja po opštinama (Spisak naselja u Srbiji,
// sr.wikipedia), uz delove grada koji su ranije bili zasebna naselja i koje ljudi
// i danas navode kao svoje mesto (Batajnica, Bežanija, Mirijevo, Železnik…).

export const GRAD_BEOGRAD = "Beograd";

/**
 * Opštine Grada Beograda i naselja u njima. Prvo ime u nizu je opština; deset gradskih
 * opština nose deo samog naselja Beograd, sedam prigradskih (Barajevo, Grocka,
 * Lazarevac, Mladenovac, Obrenovac, Sopot, Surčin) ima svoja sela.
 */
export const BEOGRAD: Record<string, readonly string[]> = {
  "Čukarica": ["Čukarica", "Železnik", "Žarkovo", "Velika Moštanica", "Ostružnica", "Pećani", "Rucka", "Rušanj", "Sremčica", "Umka"],
  "Novi Beograd": ["Novi Beograd", "Bežanija"],
  "Palilula": ["Palilula", "Borča", "Krnjača", "Višnjica", "Veliko Selo", "Dunavac", "Kovilovo", "Ovča", "Padinska Skela", "Slanci"],
  "Rakovica": ["Rakovica"],
  "Savski venac": ["Savski venac"],
  "Stari grad": ["Stari grad"],
  "Voždovac": ["Voždovac", "Jajinci", "Kumodraž", "Beli Potok", "Zuce", "Pinosava", "Ripanj"],
  "Vračar": ["Vračar"],
  "Zemun": ["Zemun", "Batajnica", "Ugrinovci"],
  "Zvezdara": ["Zvezdara", "Mirijevo", "Mali Mokri Lug", "Veliki Mokri Lug"],
  "Barajevo": [
    "Barajevo", "Arnajevo", "Baćevac", "Beljina", "Boždarevac", "Veliki Borak", "Vranić", "Guncati",
    "Lisović", "Manić", "Meljak", "Rožanci", "Šiljakovac",
  ],
  "Grocka": [
    "Grocka", "Begaljica", "Boleč", "Brestovik", "Vinča", "Vrčin", "Dražanj", "Živkovac", "Zaklopača",
    "Kaluđerica", "Kamendol", "Leštane", "Pudarci", "Ritopek", "Umčari",
  ],
  "Lazarevac": [
    "Lazarevac", "Arapovac", "Barzilovica", "Baroševac", "Bistrica", "Brajkovac", "Burovo", "Veliki Crljeni",
    "Vrbovno", "Vreoci", "Dren", "Dudovica", "Županjac", "Zeoke", "Junkovac", "Kruševica", "Leskovac",
    "Lukavica", "Mali Crljeni", "Medoševac", "Mirosaljci", "Petka", "Prkosava", "Rudovci", "Sakulja",
    "Sokolovo", "Stepojevac", "Strmovo", "Stubica", "Trbušnica", "Cvetovac", "Čibutkovica", "Šopić", "Šušnjar",
  ],
  "Mladenovac": [
    "Mladenovac", "Amerić", "Beluće", "Beljevac", "Velika Ivanča", "Velika Krsna", "Vlaška", "Granice",
    "Dubona", "Jagnjilo", "Kovačevac", "Koraćica", "Mala Vrbica", "Markovac", "Međulužje", "Pružatovac",
    "Rabrovac", "Rajkovac", "Senaja", "Crkvine", "Šepšin",
  ],
  "Obrenovac": [
    "Obrenovac", "Baljevac", "Barič", "Belo Polje", "Brgulice", "Brović", "Veliko Polje", "Vukićevica",
    "Grabovac", "Draževac", "Dren", "Zabrežje", "Zvečka", "Jasenak", "Konatice", "Krtinska", "Ljubinić",
    "Mala Moštanica", "Mislođin", "Orašac", "Piroman", "Poljane", "Ratari", "Rvati", "Skela", "Stubline",
    "Trstenica", "Urovci", "Ušće",
  ],
  "Sopot": [
    "Sopot", "Babe", "Guberevac", "Drlupa", "Dučina", "Đurinci", "Mala Ivanča", "Mali Požarevac",
    "Nemenikuće", "Parcani", "Popović", "Ralja", "Rogača", "Ropočevo", "Sibnica", "Slatina", "Stojnik",
  ],
  "Surčin": ["Surčin", "Bečmen", "Boljevci", "Dobanovci", "Jakovo", "Petrovčić", "Progar"],
};

/**
 * Beogradska naselja čije ime nosi i mesto van Beograda (grad Leskovac, Orašac kod
 * Aranđelovca, Ušće kod Kraljeva…). Spisak mesta ima jednu stavku po imenu, pa se iz
 * imena ne zna koje je mesto čovek mislio: takvo mesto se može izabrati kao i do sada,
 * ali ne ulazi u krovni Beograd (filter „Beograd” ga ne obuhvata) i ne dobija tačku
 * beogradskog sela.
 */
export const ISTOIMENA_VAN_BEOGRADA: readonly string[] = [
  "Babe", "Belo Polje", "Bistrica", "Brajkovac", "Crkvine", "Dren", "Dubona", "Grabovac", "Granice",
  "Jasenak", "Kovačevac", "Leskovac", "Lukavica", "Markovac", "Orašac", "Petka", "Poljane", "Popović",
  "Rabrovac", "Rajkovac", "Ratari", "Skela", "Slatina", "Sokolovo", "Stubica", "Trstenica", "Ušće",
  "Veliko Polje", "Veliko Selo", "Zeoke", "Baljevac",
];

/** Opštine Grada Beograda, redom po abecedi. */
export const OPSTINE_BEOGRADA: readonly string[] = Object.keys(BEOGRAD).sort((a, b) => a.localeCompare(b, "sr-Latn"));

/** Beogradsko mesto (opština ili naselje) → opština, bez istoimenih van Beograda. */
const OPSTINA_MESTA: ReadonlyMap<string, string> = (() => {
  const istoimena = new Set(ISTOIMENA_VAN_BEOGRADA);
  const m = new Map<string, string>();
  for (const [opstina, naselja] of Object.entries(BEOGRAD)) {
    for (const n of naselja) {
      if (n === opstina || !istoimena.has(n)) m.set(n, opstina);
      // istoimeno selo izabrano sa opštinom: „Dren (Obrenovac)”
      m.set(`${n} (${opstina})`, opstina);
    }
  }
  return m;
})();

/**
 * Opština Grada Beograda kojoj mesto pripada, ili `null` kad mesto nije beogradsko
 * (ili mu se ime deli sa mestom van Beograda). Opština je ujedno i svoje mesto.
 */
export function opstinaUBeogradu(mesto: string | null | undefined): string | null {
  return mesto ? OPSTINA_MESTA.get(mesto.trim()) ?? null : null;
}

/** Da li mesto spada pod krovni Beograd — i zatečeni „Beograd” bez opštine. */
export function jeUBeogradu(mesto: string | null | undefined): boolean {
  return !!mesto && (mesto.trim() === GRAD_BEOGRAD || opstinaUBeogradu(mesto) !== null);
}

/**
 * Da li izbor mesta na Pijaci obuhvata dato mesto: isto mesto, ili je izabran krovni
 * „Beograd” a mesto je beogradsko.
 */
export function mestoUIzboru(mesto: string, izabrana: readonly string[]): boolean {
  return izabrana.includes(mesto) || (izabrana.includes(GRAD_BEOGRAD) && jeUBeogradu(mesto));
}

/**
 * Kako se mesto ispisuje u padajućem spisku izbora: beogradsko mesto nosi opštinu i
 * grad („Zemun (Beograd)”, „Rvati (Obrenovac, Beograd)”), da čovek zna šta bira.
 * Upisuje se samo naziv mesta — dodatak u zagradi `razresiNaselje` odbacuje.
 */
export function oznakaMestaZaIzbor(mesto: string): string {
  const opstina = opstinaUBeogradu(mesto);
  if (!opstina) return mesto;
  return opstina === mesto ? `${mesto} (${GRAD_BEOGRAD})` : `${mesto} (${opstina}, ${GRAD_BEOGRAD})`;
}
