/**
 * Centralni dispečer admin upozorenja.
 * Šalje na Telegram i, zavisno od načina, mejlom (Resend) odmah ili u jutarnjem sažetku.
 * NIKAD ne baca grešku — API poziv uvek prolazi čak i ako notifikacija ne uspe.
 *
 * Potrebne env varijable:
 *   TELEGRAM_BOT_TOKEN  — token Telegram bota (od @BotFather)
 *   TELEGRAM_CHAT_ID    — ID četa/kanala gde bot šalje poruke
 *   RESEND_API_KEY      — API ključ sa resend.com
 *   ADMIN_EMAIL         — email adresa admina (primalac)
 *   RESEND_FROM         — pošiljalac (npr. "KOLO <noreply@ekolo.rs>"), opcionalno
 */
import { prisma } from "./prisma";
import { resendUkljucen, zabeleziResendGresku } from "./resend-limit";
import { okruzenjeTag, posaljiTelegram, telegramPodesen } from "./telegram";

export { escMarkdown } from "./telegram";

/**
 * Tekst upozorenja često nosi ono što je korisnik ukucao (adresa, pseudonim,
 * naziv oglasa), pa se pre slanja prečišćava: u mejlu kao HTML (inače bi
 * neprijavljen posetilac kroz „Zaboravljena lozinka" ubacio link u poruku koja
 * stiže sa adrese Fondacije), a na Telegramu kao Markdown (znak `_` ili `*` iz
 * podataka je obarao celu poruku).
 */
export function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** `marko@gmail.com` → `m***@gmail.com` — dovoljno da se slučaj prepozna, bez pune adrese. */
export function skratiEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

/** Pošalji mejl na ADMIN_EMAIL. Vraća `true` ako ga je Resend prihvatio. Ne baca. */
export async function posaljiAdminMejl(naslov: string, html: string): Promise<boolean> {
  if (!resendUkljucen()) return false;
  const RESEND_KEY = process.env.RESEND_API_KEY;
  const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
  const RESEND_FROM = process.env.RESEND_FROM ?? "KOLO <noreply@ekolo.rs>";
  if (!RESEND_KEY || !ADMIN_EMAIL) return false;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: ADMIN_EMAIL,
        subject: `[KOLO] ${okruzenjeTag()} ${naslov.replace(/[\r\n]+/g, " ")}`,
        html,
      }),
    });
    if (!res.ok) {
      await zabeleziResendGresku("adminAlert", res.status, await res.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (err) {
    console.error("[adminAlert] Email greška:", err);
    return false;
  }
}

async function posaljiEmail(naslov: string, tekst: string): Promise<void> {
  const redovi = tekst
    .split("\n")
    .map((r) => `<tr><td style="padding:4px 0;color:#374151;">${escHtml(r)}</td></tr>`)
    .join("");

  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
      <h2 style="margin:0 0 16px;font-size:18px;color:#111827;">${okruzenjeTag()} ${escHtml(naslov)}</h2>
      <table style="width:100%;border-collapse:collapse;">
        ${redovi}
      </table>
      <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;">
        KOLO Platforma — automatska poruka
      </p>
    </div>
  `;

  await posaljiAdminMejl(naslov, html);
}

/**
 * Kako upozorenje ide mejlom (odluka vlasnika 23.12.2026; Resend daje 100 mejlova dnevno,
 * a prednost imaju mejlovi članovima). Telegram ide uvek.
 *   "odmah"   — traži brzu radnju
 *   "sazetak" — rutinsko: upisuje se u `AdminDogadjaj` i ide u jutarnji mejl (cron `admin-sazetak`)
 *   "ne"      — bez mejla
 */
export type NacinMejla = "odmah" | "sazetak" | "ne";

/** Upis za jutarnji sažetak. Vraća `false` ako upis nije uspeo. */
async function upisiZaSazetak(naslov: string, tekst: string): Promise<boolean> {
  try {
    await prisma.adminDogadjaj.create({ data: { naslov, tekst } });
    return true;
  } catch (err) {
    console.error("[adminAlert] Upis za sažetak nije uspeo, mejl ide odmah:", err);
    return false;
  }
}

/**
 * Pošalji admin upozorenje na Telegram i, po izabranom načinu, mejlom.
 * Pozivaj kao `void posaljiAdminAlert(...)` da ne blokiraš odgovor API rute.
 * Način se navodi u svakom pozivu (brana: `admin-upozorenja-izvor.test.ts`).
 *
 * Bez podešenog Telegrama svako upozorenje ide mejlom odmah, da ne nestane.
 *
 * @param naslov - Naslov događaja (npr. "Nova verifikacija")
 * @param tekst  - Telo poruke, redovi odvojeni \n
 */
export async function posaljiAdminAlert(
  naslov: string,
  tekst: string,
  opcije?: { mejl?: NacinMejla },
): Promise<void> {
  const nacin = telegramPodesen() ? (opcije?.mejl ?? "sazetak") : "odmah";

  const mejl = async () => {
    if (nacin === "ne") return;
    if (nacin === "sazetak" && (await upisiZaSazetak(naslov, tekst))) return;
    await posaljiEmail(naslov, tekst);
  };

  try {
    await Promise.all([posaljiTelegram(`${okruzenjeTag()} ${naslov}`, tekst), mejl()]);
  } catch (err) {
    console.error("[adminAlert] Neočekivana greška:", err);
  }
}
