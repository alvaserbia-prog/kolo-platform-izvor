/**
 * Koliko je Protokol zapisao po danu, za karticu „Ukupno POENA" na `/sistem` (odluka vlasnika
 * 23.12.2026): SVI zapisi Protokola tog dana — prvi oglasi, poznanstva, donacije, programi —
 * isti skup kao zbir „Protokol je ukupno zapisao". Ranije je grafikon čitao
 * `DailyEmissionSummary`, koji nosi samo programe i zadatke, pa je pored današnjeg zapisa
 * stajalo „Zapisano danas: 0".
 *
 * Dan je kalendarski dan u Beogradu; `createdAt` je u bazi UTC bez zone. Samo zbir po danu.
 */
import { prisma } from "@/lib/prisma";
import { PROTOKOL_WALLET_ID } from "@/lib/protokol/zrno";

export type ZapisanoDana = { dan: string; poen: number };

/** Poslednjih `dana` dana, od najstarijeg do današnjeg; dan bez zapisa ima nulu. */
export async function zapisanoPoDanima(dana: number): Promise<ZapisanoDana[]> {
  return prisma.$queryRaw<ZapisanoDana[]>`
    WITH dani AS (
      SELECT generate_series(0, ${dana - 1}::int) AS pre,
             (now() AT TIME ZONE 'Europe/Belgrade')::date AS danas
    )
    SELECT to_char(d.danas - d.pre, 'YYYY-MM-DD') AS dan, COALESCE(SUM(t.amount), 0)::int AS poen
    FROM dani d
    LEFT JOIN "Transaction" t
      ON t."fromWalletId" = ${PROTOKOL_WALLET_ID}
     AND t."createdAt" >= ((d.danas - d.pre)::timestamp AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'UTC'
     AND t."createdAt" < ((d.danas - d.pre + 1)::timestamp AT TIME ZONE 'Europe/Belgrade') AT TIME ZONE 'UTC'
    GROUP BY 1
    ORDER BY 1`;
}
