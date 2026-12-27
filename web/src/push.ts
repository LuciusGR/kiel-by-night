// Kiel by Night · App-Installation und Push-Benachrichtigungen (seit 1.68.0)
// Service Worker: sw.js im Wurzelordner. Push läuft über die Edge Function `push` (VAPID-Schlüssel dort), Geräte stehen in push_subscriptions.
import { sb } from "./core.ts";

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let installEvent: InstallEvent | null = null;
window.addEventListener("beforeinstallprompt", ev => { ev.preventDefault(); installEvent = ev as InstallEvent; document.dispatchEvent(new Event("kbn-install-ready")); });
window.addEventListener("appinstalled", () => { installEvent = null; document.dispatchEvent(new Event("kbn-install-ready")); });

export const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const canInstall = () => !!installEvent;
// Liefert "accepted", "dismissed" (Dialog geschlossen) oder "error" (Browser hat den Dialog verweigert). Das Ereignis gilt nur einmal.
export async function install(): Promise<"accepted" | "dismissed" | "error"> {
  const ev = installEvent; if (!ev) return "error";
  installEvent = null; document.dispatchEvent(new Event("kbn-install-ready"));
  try { ev.prompt(); const r = await ev.userChoice; return r && r.outcome === "accepted" ? "accepted" : "dismissed"; } catch (_) { return "error"; }
}
export const installHelpText = () => isIOS() ? "Safari: Teilen, dann „Zum Home-Bildschirm“." : "Browser-Menü (⋮), dann „App installieren“ oder „Zum Startbildschirm hinzufügen“.";

// Push geht nur mit Service Worker, PushManager und Notification. Auf dem iPhone nur, wenn die Seite zum Home-Bildschirm hinzugefügt ist.
export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const pushNeedsInstall = () => isIOS() && !isStandalone();

let regP: Promise<ServiceWorkerRegistration | null> | null = null;
export function registerSW(): Promise<ServiceWorkerRegistration | null> | null {
  if (!("serviceWorker" in navigator)) return null;
  if (!regP) {
    regP = navigator.serviceWorker.register("sw.js").catch(() => null);
    navigator.serviceWorker.addEventListener("message", ev => { if (ev.data && ev.data.type === "goto" && typeof ev.data.hash === "string") location.hash = ev.data.hash; });
  }
  return regP;
}

const b64ToBytes = (s: string) => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };

// "on" (dieses Gerät angemeldet), "off", "denied" (im Browser blockiert), "unsupported"
export async function pushState(): Promise<"on" | "off" | "denied" | "unsupported"> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await registerSW(); if (!reg) return "unsupported";
  const sub = await reg.pushManager.getSubscription().catch(() => null);
  return sub && Notification.permission === "granted" ? "on" : "off";
}

async function callPush(body: Record<string, unknown>) {
  const { data, error } = await sb.functions.invoke("push", { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.message || j.error || m; } catch (_) { /* keep */ } throw new Error(m); }
  return data;
}

export async function enablePush() {
  const reg = await registerSW(); if (!reg) throw new Error("Service Worker nicht verfügbar.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Benachrichtigungen sind im Browser nicht erlaubt.");
  const { key } = await callPush({ action: "key" });
  if (!key) throw new Error("Der Server hat keinen Push-Schlüssel.");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  const j = sub.toJSON();
  const { error } = await sb.rpc("push_subscribe", { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh ?? "", p_auth: j.keys?.auth ?? "", p_ua: navigator.userAgent });
  if (error) throw new Error(error.message);
}

// Meldet das Gerät nach der Anmeldung still (neu) an, wenn der Browser Benachrichtigungen schon erlaubt hat (seit 1.121.2).
// Dadurch gehört das Gerät nach Abmelden und Anmelden wieder dem richtigen Konto, und ein vom Browser verworfenes Abo wird erneuert.
export async function syncPush(): Promise<void> {
  try {
    if (!pushSupported() || Notification.permission !== "granted" || pushNeedsInstall()) return;
    const reg = await registerSW(); if (!reg) return;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) { const { key } = await callPush({ action: "key" }); if (!key) return; sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) }); }
    const j = sub.toJSON();
    await sb.rpc("push_subscribe", { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh ?? "", p_auth: j.keys?.auth ?? "", p_ua: navigator.userAgent });
  } catch (_) { /* still: Push ist nie Voraussetzung für die Anmeldung */ }
}

export async function disablePush() {
  const reg = await registerSW(); const sub = reg && await reg.pushManager.getSubscription();
  if (sub) { await sb.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe().catch(() => {}); }
}

// Meldung zu einer Session an alle, die sie sehen dürfen (nur ST). Fehler stören das Speichern nicht.
export async function notifySession(number: number) { try { return await callPush({ action: "session", number }); } catch (e) { return { error: (e as Error).message }; } }
