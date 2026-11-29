import { prisma } from "@/lib/prisma";
import { posaljiEmailKorisniku } from "@/lib/email";
import { prevedi } from "@/lib/prevod-servera";
import { prozorPorukeZaPodsetnik, trebaPitanjeOOglasima } from "@/lib/podsetnici-pravila";

export * from "@/lib/podsetnici-pravila";

const TIP_PORUKA = "podsetnik_poruka";
const TIP_OGLASI = "oglasi_vaze";

/**
 * Zvonce + mejl na jeziku primaoca. Mejl se ČEKA (ne `void`): posao radi u zakazanoj
 * ruti, a serverless funkcija se zamrzne čim vrati odgovor (poruke od 02.11.2026).
 * `posaljiEmailKorisniku` sam poštuje isključena obaveštenja (`emailObavestenja`).
 */
async function javi(
  userId: string,
  tip: string,
  kljuc: string,
  parametri: Record<string, string>,
  rezerva: { naslov: string; tekst: string },
  link: string,
  dugmeKljuc: string,
) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { jezik: true } });
  const naslov = prevedi(u?.jezik, `${kljuc}_naslov`, parametri, rezerva.naslov);
  const tekst = prevedi(u?.jezik, `${kljuc}_tekst`, parametri, rezerva.tekst);
  await prisma.notifikacija.create({
    data: { userId, tip, naslov: rezerva.naslov, tekst: rezerva.tekst, link, kljuc, parametri },
  });
  await posaljiEmailKorisniku(userId, { naslov, tekst, link, linkTekst: prevedi(u?.jezik, dugmeKljuc) });
}

/** Podsetnik primaocu za prvu nepročitanu poruku koja stoji 48–72 sata. */
export async function podsetiNaNeprocitanePoruke(sada = new Date()): Promise<number> {
  const { od, do: doTrenutka } = prozorPorukeZaPodsetnik(sada);
  const poruke = await prisma.poruka.findMany({
    where: { procitana: false, createdAt: { gte: od, lt: doTrenutka } },
    orderBy: { createdAt: "asc" },
    select: {
      konverzacijaId: true,
      posiljacId: true,
      posiljac: { select: { pseudonim: true } },
      konverzacija: { select: { user1Id: true, user2Id: true } },
    },
  });
  const vidjeno = new Set<string>();
  let poslato = 0;
  for (const p of poruke) {
    const kljucPara = `${p.konverzacijaId}:${p.posiljacId}`;
    if (vidjeno.has(kljucPara)) continue;
    vidjeno.add(kljucPara);
    // Starija nepročitana poruka istog pošiljaoca već je dobila svoj podsetnik.
    const starija = await prisma.poruka.count({
      where: { konverzacijaId: p.konverzacijaId, posiljacId: p.posiljacId, procitana: false, createdAt: { lt: od } },
    });
    if (starija > 0) continue;
    const primalacId = p.konverzacija.user1Id === p.posiljacId ? p.konverzacija.user2Id : p.konverzacija.user1Id;
    const primalac = await prisma.user.findUnique({
      where: { id: primalacId },
      select: { status: true, deaktiviranAt: true, maloletan: true },
    });
    // Detetu se podsetnik ne šalje: prva poruka mu već javlja, a roditelj prati razgovor.
    if (!primalac || primalac.status !== "ACTIVE" || primalac.deaktiviranAt || primalac.maloletan) continue;
    try {
      await javi(
        primalacId,
        TIP_PORUKA,
        "notifikacije.podsetnik_poruka",
        { pseudonim: p.posiljac.pseudonim },
        {
          naslov: `Čeka te poruka od ${p.posiljac.pseudonim}`,
          tekst: `Poruka od ${p.posiljac.pseudonim} čeka odgovor već dva dana.`,
        },
        `/poruke?k=${p.konverzacijaId}`,
        "notifikacije.podsetnik_poruka_dugme",
      );
      poslato += 1;
    } catch (e) {
      console.error("[podsetnici] podsetnik za poruku nije poslat", { primalacId, e });
    }
  }
  return poslato;
}

/** Pitanje „Da li tvoji oglasi još važe?" oglašivaču koji ne dolazi 30 dana. */
export async function pitajDaLiOglasiVaze(sada = new Date()): Promise<number> {
  const oglasivaci = await prisma.marketplaceListing.findMany({
    where: { status: "ACTIVE", seller: { status: "ACTIVE", deaktiviranAt: null, maloletan: false } },
    distinct: ["sellerId"],
    select: { sellerId: true, seller: { select: { createdAt: true } } },
  });
  if (oglasivaci.length === 0) return 0;
  const ids = oglasivaci.map((o) => o.sellerId);
  const [aktivnost, pitanja] = await Promise.all([
    prisma.aktivnostLog.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _max: { createdAt: true } }),
    prisma.notifikacija.groupBy({ by: ["userId"], where: { userId: { in: ids }, tip: TIP_OGLASI }, _max: { createdAt: true } }),
  ]);
  const poslednjaAktivnost = new Map(aktivnost.map((a) => [a.userId, a._max.createdAt]));
  const poslednjePitanje = new Map(pitanja.map((p) => [p.userId, p._max.createdAt]));
  let poslato = 0;
  for (const o of oglasivaci) {
    // Bez zapisa aktivnosti meri se od otvaranja naloga.
    const akt = poslednjaAktivnost.get(o.sellerId) ?? o.seller.createdAt;
    if (!trebaPitanjeOOglasima(akt, poslednjePitanje.get(o.sellerId) ?? null, sada)) continue;
    try {
      await javi(
        o.sellerId,
        TIP_OGLASI,
        "notifikacije.oglasi_vaze",
        {},
        {
          naslov: "Da li tvoji oglasi još važe?",
          tekst:
            "Više od mesec dana te nije bilo na KOLO, a tvoji oglasi stoje na Pijaci i ljudi ti pišu povodom njih. Pogledaj da li još važe; one koji ne važe skloni jednim dugmetom.",
        },
        "/profil/oglasi?provera=1",
        "notifikacije.oglasi_vaze_dugme",
      );
      poslato += 1;
    } catch (e) {
      console.error("[podsetnici] pitanje o oglasima nije poslato", { userId: o.sellerId, e });
    }
  }
  return poslato;
}
