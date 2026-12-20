"use server";

import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { pushEnabled, sendPush } from "@/lib/push";

type SubscriptionJson = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

// Speichert das Push-Abo dieses Geräts für den angemeldeten Benutzer
export async function savePushSubscription(sub: SubscriptionJson, userAgent: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  if (!pushEnabled()) return { ok: false, error: "Benachrichtigungen sind auf diesem Server noch nicht eingerichtet." };
  const endpoint = typeof sub.endpoint === "string" ? sub.endpoint : "";
  const p256dh = typeof sub.keys?.p256dh === "string" ? sub.keys.p256dh : "";
  const auth = typeof sub.keys?.auth === "string" ? sub.keys.auth : "";
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) {
    return { ok: false, error: "Ungültiges Abo." };
  }
  await getDb()
    .insert(schema.pushSubscriptions)
    .values({ userId: user.id, endpoint, p256dh, auth, userAgent: userAgent.slice(0, 300) })
    .onConflictDoUpdate({ target: schema.pushSubscriptions.endpoint, set: { userId: user.id, p256dh, auth } });
  return { ok: true };
}

export async function removePushSubscription(endpoint: string) {
  const user = await requireUser();
  await getDb()
    .delete(schema.pushSubscriptions)
    .where(and(eq(schema.pushSubscriptions.endpoint, String(endpoint)), eq(schema.pushSubscriptions.userId, user.id)));
}

export async function sendTestPush(): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await sendPush([user.id], { title: "Erzählfeuer", body: "Benachrichtigungen funktionieren. 🔥", url: "/", tag: "test" });
  return { ok: true };
}
