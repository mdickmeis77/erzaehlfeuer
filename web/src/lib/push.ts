import "server-only";
import { inArray } from "drizzle-orm";
import webpush from "web-push";
import { getDb, schema } from "@/db";

// Push-Benachrichtigungen (Web Push mit VAPID-Schlüsseln aus der Umgebung).
// Ohne Schlüssel ist Push einfach ausgeschaltet – alles andere läuft normal weiter.

export type PushPayload = { title: string; body: string; url: string; tag?: string };

let configured: boolean | null = null;
export function pushEnabled(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "https://erzaehlfeuer.anyh0me.de", pub, priv);
  return (configured = true);
}

export const vapidPublicKey = () => process.env.VAPID_PUBLIC_KEY ?? null;

// Schickt eine Benachrichtigung an alle Geräte dieser Benutzer. Fehler blockieren nie die eigentliche Aktion.
export async function sendPush(userIds: string[], payload: PushPayload) {
  if (!pushEnabled() || userIds.length === 0) return;
  const db = getDb();
  const subs = await db.select().from(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.userId, [...new Set(userIds)]));
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 12 });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // Abo ist abgelaufen oder wurde im Browser entfernt
        if (status === 404 || status === 410) gone.push(s.id);
        else console.warn("Push fehlgeschlagen:", status ?? err);
      }
    }),
  );
  if (gone.length) await db.delete(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.id, gone));
}

// Nicht zu oft dieselbe Person zur selben Szene anstupsen (nur im Speicher, reicht für einen Server)
const lastSent = new Map<string, number>();
export function throttled(key: string, ms: number): boolean {
  const now = Date.now();
  const last = lastSent.get(key) ?? 0;
  if (now - last < ms) return true;
  lastSent.set(key, now);
  if (lastSent.size > 5000) lastSent.clear();
  return false;
}
