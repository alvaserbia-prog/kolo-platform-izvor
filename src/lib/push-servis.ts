/**
 * Server kasnije šalje POST na `endpoint`, pa se prima samo adresa push servisa
 * pregledača (https, poznat domen) — inače bi se server mogao uputiti na
 * proizvoljnu adresu, i unutrašnju.
 */
const PUSH_DOMENI = [
  "fcm.googleapis.com",          // Chrome, Edge (Android), Samsung, Opera
  "push.services.mozilla.com",   // Firefox
  "push.apple.com",              // Safari (web.push.apple.com)
  "notify.windows.com",          // Edge (Windows)
];

export function jePushServis(endpoint: string): boolean {
  if (endpoint.length > 1000) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return PUSH_DOMENI.some((d) => host === d || host.endsWith(`.${d}`));
}
