/**
 * Jednokratan preračun starih zapisa na iznose koji važe od 1.1.2027 (odluka vlasnika 31.12.2026;
 * Pravilnik čl. 55 st. 4; `docs/mere-poena-2026-12-31.md`). Pravila: `preracun-poena-pravila.ts`.
 *
 * Pregled i sprovođenje idu kroz ISTU funkciju, pa brojevi u pregledu ne mogu da se raziđu od onoga
 * što se upiše. Sve se menja u jednoj transakciji, pod zaključanim zapisima: iznosi zapisa, stanja,
 * Protokol, doprinosi (i oni na čekanju, jer nose upisan stari iznos) i obaveštenja. Ako se posle
 * izmene ijedno stanje ne slaže sa svojom istorijom, ne upisuje se ništa.
 *
 * 🔴 PRELAZNA RADNJA: posle pokretanja na produkciji uklanja se sa ekrana i rutom.
 */
import { prisma } from "@/lib/prisma";
import { obavestenjePreracun, pushPreracun } from "./preracun-poena-obavestenje";
import { PRERACUN, TIPOVI_PONISTENJA, preracunajNovcanik, type ZapisZaPreracun } from "@/lib/preracun-poena-pravila";

const PROTOKOL_WALLET_ID = "banka-singleton";

export type PreracunIshod = {
  sprovedeno: boolean;
  /** Emisije koje dobijaju novi iznos, po kanalu. */
  potvrde: number;
  prviOglasi: number;
  domacaHrana: number;
  /** Poništenja koja rastu zajedno sa svojim zapisom. */
  ponistenja: number;
  /** Doprinosi na čekanju koji dobijaju novi iznos; stanje se zbog njih ne menja. */
  naCekanju: number;
  ljudi: number;
  /** Ugašeni nalozi koji ostaju kakvi jesu, jer je POEN potrošen pre gašenja. */
  ugaseniBezIzmene: number;
  /** Za koliko raste ukupan broj POEN-a. */
  razlika: number;
  opticajPre: number;
  opticajPosle: number;
  prepreke: string[];
};

type RedZapisa = { id: string; tip: string; iznos: number; opis: string | null; ulaz: boolean; novcanik: string };
type RedNovcanika = { id: string; userId: string | null; balance: number; ugasen: boolean; jezik: string | null; mera: string | null; location: string | null };
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

const EMISIJE = Object.keys(PRERACUN);

/** Novčanici čije se stanje ne slaže sa zbirom njihovih zapisa (pravilo 1). */
async function neslozeni(tx: Tx): Promise<number> {
  const [r] = await tx.$queryRaw<{ broj: number }[]>`
    WITH k AS (
      SELECT "toWalletId" AS id, amount::bigint AS iznos FROM "Transaction"
      UNION ALL
      SELECT "fromWalletId", -amount::bigint FROM "Transaction" WHERE "fromWalletId" IS NOT NULL
    ), z AS (SELECT id, sum(iznos) AS zbir FROM k GROUP BY id)
    SELECT count(*)::int AS broj FROM "Wallet" w LEFT JOIN z ON z.id = w.id
    WHERE w.balance <> COALESCE(z.zbir, 0)`;
  return r.broj;
}

async function zbirStanja(tx: Tx): Promise<number> {
  return (await tx.wallet.aggregate({ _sum: { balance: true } }))._sum.balance ?? 0;
}

export async function preracunajStareZapise(
  opcije: { suviHod: true } | { suviHod: false; adminId: string },
): Promise<PreracunIshod> {
  const { ishod, zaPush } = await prisma.$transaction(
    async (tx) => {
      // Dok preračun traje niko ne upisuje: emisija između čitanja i upisa promašila bi računicu.
      if (!opcije.suviHod) await tx.$executeRaw`LOCK TABLE "Wallet", "Transaction" IN SHARE ROW EXCLUSIVE MODE`;

      const zapisi = await tx.$queryRaw<RedZapisa[]>`
        SELECT id, type::text AS tip, amount AS iznos, description AS opis,
               ("fromWalletId" = ${PROTOKOL_WALLET_ID}) AS ulaz,
               CASE WHEN "fromWalletId" = ${PROTOKOL_WALLET_ID} THEN "toWalletId" ELSE "fromWalletId" END AS novcanik
        FROM "Transaction"
        WHERE ("fromWalletId" = ${PROTOKOL_WALLET_ID} AND type::text = ANY(${EMISIJE}))
           OR ("toWalletId" = ${PROTOKOL_WALLET_ID} AND "fromWalletId" IS NOT NULL
               AND type::text = ANY(${[...TIPOVI_PONISTENJA]}))
        ORDER BY "createdAt", id`;
      const poNovcaniku = new Map<string, ZapisZaPreracun[]>();
      for (const z of zapisi) {
        const l = poNovcaniku.get(z.novcanik) ?? [];
        l.push(z);
        poNovcaniku.set(z.novcanik, l);
      }

      const novcanici = await tx.$queryRaw<RedNovcanika[]>`
        SELECT w.id, w."userId", w.balance, (u.id IS NULL OR u."deaktiviranAt" IS NOT NULL) AS ugasen, u.jezik, u.mera, u.location
        FROM "Wallet" w LEFT JOIN "User" u ON u.id = w."userId"
        WHERE w.id = ANY(${[...poNovcaniku.keys()]})`;

      const prepreke: string[] = [];
      const pre = await zbirStanja(tx);
      if (pre !== 0) prepreke.push(`Zbir svih zapisa nije nula (${pre}).`);
      const nesloga = await neslozeni(tx);
      if (nesloga > 0) prepreke.push(`Stanje se ne slaže sa istorijom kod ${nesloga} zapisa.`);

      const tipPoId = new Map(zapisi.map((z) => [z.id, z]));
      const promene: { id: string; razlika: number }[] = [];
      const stanja: { id: string; razlika: number }[] = [];
      const primaoci: { userId: string; razlika: number; jezik: string | null; mera: string | null; location: string | null }[] = [];
      const preskoceni: string[] = [];
      for (const w of novcanici) {
        const svi = poNovcaniku.get(w.id)!;
        const r = preracunajNovcanik(svi, w.ugasen);
        if (r.prepreka) {
          prepreke.push(
            r.prepreka === "NEPOZNATO_PONISTENJE"
              ? `Zapis ka Protokolu bez prepoznatog razloga (novčanik ${w.id}).`
              : `Poništenje potvrde bez svog zapisa (novčanik ${w.id}).`,
          );
          continue;
        }
        if (r.promene.length === 0) {
          const nosiStari = svi.some((z) => z.ulaz && z.iznos === PRERACUN[z.tip as keyof typeof PRERACUN]?.stari);
          if (nosiStari && w.userId) preskoceni.push(w.userId);
          continue;
        }
        promene.push(...r.promene);
        if (r.razlika !== 0) {
          stanja.push({ id: w.id, razlika: r.razlika });
          if (w.userId && !w.ugasen) primaoci.push({ userId: w.userId, razlika: r.razlika, jezik: w.jezik, mera: w.mera, location: w.location });
        }
      }

      const broj = (tip: string) => promene.filter((p) => tipPoId.get(p.id)?.tip === tip).length;
      const razlika = stanja.reduce((s, x) => s + x.razlika, 0);
      const protokol = await tx.wallet.findUniqueOrThrow({ where: { id: PROTOKOL_WALLET_ID }, select: { balance: true } });
      const [{ broj: naCekanju }] = await tx.$queryRaw<{ broj: number }[]>`
        SELECT ((SELECT count(*) FROM "DoprinosSadrzaju" WHERE status = 'ZABELEZEN' AND iznos = ${PRERACUN.EMISIJA_SADRZAJ.stari})
              + (SELECT count(*) FROM "DoprinosGazdinstva" WHERE status = 'ZABELEZEN' AND iznos = ${PRERACUN.EMISIJA_GAZDINSTVO.stari}))::int AS broj`;

      const ishod: PreracunIshod = {
        sprovedeno: false,
        potvrde: broj("EMISIJA_VERIFIKACIJA"),
        prviOglasi: broj("EMISIJA_SADRZAJ"),
        domacaHrana: broj("EMISIJA_GAZDINSTVO"),
        ponistenja: promene.filter((p) => !tipPoId.get(p.id)!.ulaz).length,
        naCekanju,
        ljudi: primaoci.length,
        ugaseniBezIzmene: preskoceni.length,
        razlika,
        opticajPre: Math.abs(protokol.balance),
        opticajPosle: Math.abs(protokol.balance - razlika),
        prepreke,
      };
      if (opcije.suviHod || prepreke.length > 0 || (promene.length === 0 && naCekanju === 0)) {
        return { ishod, zaPush: [] };
      }

      if (promene.length > 0) {
        const upisano = await tx.$executeRaw`
          UPDATE "Transaction" t SET amount = t.amount + v.razlika
          FROM unnest(${promene.map((p) => p.id)}::text[], ${promene.map((p) => p.razlika)}::int[]) AS v(id, razlika)
          WHERE t.id = v.id`;
        if (upisano !== promene.length) throw new Error(`Upisano ${upisano} zapisa, očekivano ${promene.length}.`);
        const saProtokolom = [...stanja, { id: PROTOKOL_WALLET_ID, razlika: -razlika }];
        await tx.$executeRaw`
          UPDATE "Wallet" w SET balance = w.balance + v.razlika, "updatedAt" = now()
          FROM unnest(${saProtokolom.map((p) => p.id)}::text[], ${saProtokolom.map((p) => p.razlika)}::int[]) AS v(id, razlika)
          WHERE w.id = v.id`;
      }
      await tx.doprinosSadrzaju.updateMany({
        where: { iznos: PRERACUN.EMISIJA_SADRZAJ.stari, userId: { notIn: preskoceni } },
        data: { iznos: PRERACUN.EMISIJA_SADRZAJ.novi },
      });
      await tx.doprinosGazdinstva.updateMany({
        where: { iznos: PRERACUN.EMISIJA_GAZDINSTVO.stari, userId: { notIn: preskoceni } },
        data: { iznos: PRERACUN.EMISIJA_GAZDINSTVO.novi },
      });

      // Provera posle izmene, još unutar transakcije: ako se išta ne slaže, ne upisuje se ništa.
      if ((await neslozeni(tx)) > 0) throw new Error("Stanje se razišlo sa istorijom, pa je preračun poništen.");
      if ((await zbirStanja(tx)) !== 0) throw new Error("Zbir svih zapisa nije nula, pa je preračun poništen.");

      await tx.notifikacija.createMany({ data: primaoci.map(obavestenjePreracun) });
      await tx.auditLog.create({
        data: {
          adminId: opcije.adminId,
          akcija: "STARI_ZAPISI_PRERACUNATI",
          detalji:
            `Potvrde ${ishod.potvrde}, prvi oglasi ${ishod.prviOglasi}, domaća hrana ${ishod.domacaHrana}, ` +
            `poništenja ${ishod.ponistenja}, na čekanju ${naCekanju}; ukupan broj POEN-a +${razlika}.`,
        },
      });
      return { ishod: { ...ishod, sprovedeno: true }, zaPush: primaoci };
    },
    { timeout: 50_000, maxWait: 10_000 },
  );

  for (const p of zaPush) pushPreracun(p);
  return ishod;
}
