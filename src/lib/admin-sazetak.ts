import { escHtml, posaljiAdminMejl } from "./adminAlert";
import { prisma } from "./prisma";

/** Koliko se dana čuvaju upozorenja upisana za sažetak. */
export const ROK_CUVANJA_DANA = 30;

export interface DogadjajZaSazetak {
  naslov: string;
  tekst: string;
  createdAt: Date;
}

const VREME = new Intl.DateTimeFormat("sr-Latn-RS", {
  timeZone: "Europe/Belgrade",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Broj događaja po naslovu (najbrojniji prvi), pa spisak sa vremenom po Beogradu. */
export function sazetakHtml(dogadjaji: DogadjajZaSazetak[]): string {
  const poNaslovu = new Map<string, number>();
  for (const d of dogadjaji) poNaslovu.set(d.naslov, (poNaslovu.get(d.naslov) ?? 0) + 1);

  const brojevi = [...poNaslovu]
    .sort((a, b) => b[1] - a[1])
    .map(([naslov, n]) => `<li>${escHtml(naslov)}: <strong>${n}</strong></li>`)
    .join("");
  const spisak = dogadjaji
    .map(
      (d) => `
      <div style="padding:10px 0;border-top:1px solid #e5e7eb;">
        <div style="font-size:12px;color:#6b7280;">${escHtml(VREME.format(d.createdAt))}</div>
        <div style="font-weight:600;color:#111827;">${escHtml(d.naslov)}</div>
        <div>${escHtml(d.tekst).replace(/\n/g, "<br>")}</div>
      </div>`,
    )
    .join("");

  return `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#374151;">
      <h2 style="margin:0 0 16px;font-size:18px;color:#111827;">Dnevni sažetak</h2>
      <ul style="margin:0 0 20px;padding-left:20px;">${brojevi}</ul>
      ${spisak}
      <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;">KOLO Platforma — automatska poruka</p>
    </div>
  `;
}

/**
 * Pošalji jedan mejl sa svim upozorenjima koja čekaju sažetak i obriši stara.
 * Upozorenja se označavaju tek kad mejl prođe; ako ne prođe, ulaze u sutrašnji.
 */
export async function posaljiAdminSazetak(
  sada = new Date(),
): Promise<{ ok: boolean; poslato: number; obrisano: number }> {
  const dogadjaji = await prisma.adminDogadjaj.findMany({
    where: { uSazetku: false },
    orderBy: { createdAt: "asc" },
  });

  let ok = true;
  if (dogadjaji.length > 0) {
    ok = await posaljiAdminMejl(`Dnevni sažetak (${dogadjaji.length})`, sazetakHtml(dogadjaji));
    if (ok) {
      await prisma.adminDogadjaj.updateMany({
        where: { id: { in: dogadjaji.map((d) => d.id) } },
        data: { uSazetku: true },
      });
    }
  }

  const granica = new Date(sada.getTime() - ROK_CUVANJA_DANA * 24 * 60 * 60 * 1000);
  const { count } = await prisma.adminDogadjaj.deleteMany({ where: { createdAt: { lt: granica } } });
  return { ok, poslato: ok ? dogadjaji.length : 0, obrisano: count };
}
