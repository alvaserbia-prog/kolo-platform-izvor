import { NextResponse } from "next/server";
import { greska } from "@/lib/greska-api";
import { sesija } from "@/lib/sesija";
import { prisma } from "@/lib/prisma";
import { mozeNadzor } from "@/lib/dozvole";
import { izracunajDnevniBrojeve, izracunajNadzorBroj } from "@/lib/chrome-podaci";
import { pristanakStatus } from "@/lib/politika";
import { prevedi, type Parametri } from "@/lib/prevod-servera";
import { getLocale } from "next-intl/server";
import { drzavaMesta, zatvoreniDelovi } from "@/lib/drzava-pravila";
import { brojStiglih, mojKodPozivnice } from "@/lib/protokol/pozivnica";
import { meraPrimaoca } from "@/lib/mera";

/**
 * GET /api/me — KONSOLIDOVAN endpoint za ceo „chrome" (Header + Sidebar).
 *
 * Ranije je svaka navigacija palila ~6 odvojenih API poziva (balans, dnevni-
 * brojevi, nadzor, poruke/brojac, notifikacije, politika), svaki kao zasebna
 * serverless invokacija sa svojom proverom sesije. Ovde se sve to računa u
 * JEDNOM zahtevu, sa upitima u paraleli. Klijent (`MeProvider`) ovo zove jednom
 * pri mountu i potom na 30s poll, umesto šest nezavisnih fetch-eva.
 */
export async function GET() {
  const session = await sesija();
  if (!session) return await greska("Unauthorized", 401);

  const meId = session.user.id;
  const nadzornik = mozeNadzor(session.user);

  const [
    wallet,
    user,
    neprocitanoPoruke,
    notifikacije,
    notifNeprocitano,
    pristanak,
    dnevniBrojevi,
    nadzorBroj,
    brojTimVolonter,
    brojTimPrijava,
    pozivnica,
    brojFirmi,
  ] = await Promise.all([
    prisma.wallet.findUnique({ where: { userId: meId }, select: { balance: true } }),
    prisma.user.findUnique({
      where: { id: meId },
      select: { mera: true, avatar: true, vodicVidjenAt: true, location: true, zrnoStanje: { select: { slobodno: true, aktivno: true } } },
    }),
    prisma.poruka.count({
      where: {
        procitana: false,
        posiljacId: { not: meId },
        konverzacija: { OR: [{ user1Id: meId }, { user2Id: meId }] },
      },
    }),
    prisma.notifikacija.findMany({
      where: { userId: meId },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true, tip: true, naslov: true, tekst: true, procitana: true,
        link: true, createdAt: true, kljuc: true, parametri: true,
      },
    }),
    prisma.notifikacija.count({ where: { userId: meId, procitana: false } }),
    // Isti izvor istine kao `GET /api/politika/prihvati` — dva odvojena upita su
    // umela da se raziđu, pa je ekran za pristanak bljesnuo i odmah nestao.
    pristanakStatus(meId),
    // Badge brojevi se računaju za SVAKOG prijavljenog, ne samo za potvrđene:
    // gornja grupa u sidebaru (Početna, POEN, Pijaca) stoji i novom članu, pa je
    // uslov po potvrdi ostavljao te badge-eve trajno prazne.
    izracunajDnevniBrojeve(meId, session.user),
    nadzornik ? izracunajNadzorBroj(meId, session.user) : Promise.resolve(0),
    // Meni (135): „Uđi u Tim" dok čovek nije u Timu Kola, posle „Tim Kola".
    prisma.timVolonter.count({ where: { userId: meId, status: { not: "PRESTAO" } } }),
    prisma.timPrijava.count({ where: { userId: meId } }),
    // Pozivnica: kod stiže unapred, jer deljenje na telefonu radi samo neposredno posle
    // dodira (`usePozovi`). Ko nije u Kolu nema kod; status se čita iz baze, ne iz sesije.
    mojKodPozivnice(meId).then(async (kod) => ({ kod, stiglo: kod ? await brojStiglih(meId) : 0 })),
    // „Moje firme" u meniju profila samo onome ko ima upis pokrovitelja (177).
    prisma.upisPokrovitelja.count({ where: { vlasnikUserId: meId, obrisanAt: null } }),
  ]);

  // Zvonce se prevodi ovde, a ne samo u /api/notifikacije: listu koju Header
  // prikazuje uzima OVAJ endpoint, pa bi bez prevoda svih 120 prevedenih
  // obaveštenja radilo samo za push i mejl, a u zvoncetu bi stajao sačuvan
  // srpski tekst iz pozivnog mesta. Jezik je jezik POSMATRAČA (kolačić) —
  // isto kao u /api/notifikacije. Redovi bez ključa ostaju kakvi jesu.
  const locale = await getLocale();
  const mera = meraPrimaoca(user);
  const notifikacijePrevedene = notifikacije.map(({ kljuc, parametri, ...n }) => {
    if (!kljuc) return n;
    const p = (parametri ?? undefined) as Parametri | undefined;
    return {
      ...n,
      naslov: prevedi(locale, `${kljuc}_naslov`, p, n.naslov, mera),
      tekst: prevedi(locale, `${kljuc}_tekst`, p, n.tekst, mera),
    };
  });

  return NextResponse.json({
    kodPozivnice: pozivnica.kod,
    stigloPozivnicom: pozivnica.stiglo,
    balance: wallet?.balance ?? 0,
    avatar: user?.avatar ?? null,
    neprocitanoPoruke,
    notifikacije: notifikacijePrevedene,
    notifNeprocitano,
    dnevniBrojevi,
    nadzorBroj,
    politikaPotrebno: pristanak.potrebno,
    // Zatečen nalog bez mesta upisuje ga preko ekrana u `AppShell`-u (odluka vlasnika 25.12.2026).
    mestoPotrebno: !!user && !user.location?.trim(),
    // Prva prijava naloga koji vodič još nije video vodi na `/dobrodosli`
    // (obrazac prijave to čita; vidi `LoginForm`).
    vodicPotreban: user?.vodicVidjenAt == null,
    // Upisano ZRNO (i zamrznuto, Pravilnik čl. 29 st. 1): korisniku čija je verifikacija
    // pala meni i dalje nudi ZRNO (odluka vlasnika 29.11.2026).
    imaZrno: ((user?.zrnoStanje?.slobodno ?? 0) + (user?.zrnoStanje?.aktivno ?? 0)) > 0,
    // Delovi sistema koji licu nisu otvoreni jer živi u državi kojoj je sistem otvoren
    // samo delom (Pravilnik čl. 53 st. 4). Po ovome meni izostavlja stavke, a okvir
    // ispisuje napomenu; radnju odbija server (`proveriDeoSistema`). Za Srbiju prazno.
    zatvoreniDelovi: zatvoreniDelovi(drzavaMesta(user?.location)),
    drzava: drzavaMesta(user?.location),
    uTimu: brojTimVolonter > 0 || brojTimPrijava > 0,
    imaFirmu: brojFirmi > 0,
  });
}
