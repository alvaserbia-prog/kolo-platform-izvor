/**
 * Slanje poruke operativi na Telegram (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID).
 * Zaseban fajl da bi ga koristili i `adminAlert` i `resend-limit`, bez kruga uvoza.
 */
export function escMarkdown(s: string): string {
  return s.replace(/([_*`\[])/g, "\\$1");
}

/** Oznaka okruženja iz kog je upozorenje poslato — da se test ne meša sa produkcijom. */
export function okruzenjeTag(): string {
  switch (process.env.VERCEL_ENV) {
    case "production":
      return "[PROD]";
    case "preview":
      return "[TEST]";
    default:
      return "[DEV]";
  }
}

export function telegramPodesen(): boolean {
  return !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_CHAT_ID;
}

/** Vraća `true` ako je Telegram prihvatio poruku. Ne baca. */
export async function posaljiTelegram(naslov: string, tekst: string): Promise<boolean> {
  if (!telegramPodesen()) return false;
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHAT_ID,
          text: `🔔 *${escMarkdown(naslov)}*\n\n${escMarkdown(tekst)}`,
          parse_mode: "Markdown",
        }),
      },
    );
    if (!res.ok) {
      const greskaTekst = await res.text().catch(() => "");
      console.error(`[telegram] HTTP ${res.status}: ${greskaTekst}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[telegram] Greška:", err);
    return false;
  }
}
