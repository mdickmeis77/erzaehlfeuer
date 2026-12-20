"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { publishCampaign } from "@/lib/realtime";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getMembership, isUuid } from "@/lib/campaign";
import { isGm } from "@/lib/visibility";

async function requireGm(campaignId: string) {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isGm(await getMembership(campaignId, user.id))) throw new Error("Nur die Spielleitung darf das.");
}

const page = (campaignId: string) => `/kampagnen/${campaignId}/stream`;

// Erstellt einen neuen geheimen Link. Ein alter Link funktioniert danach nicht mehr.
export async function renewStreamLink(campaignId: string) {
  await requireGm(campaignId);
  await getDb().update(schema.campaigns).set({ streamToken: randomBytes(24).toString("base64url") }).where(eq(schema.campaigns.id, campaignId));
  publishCampaign(campaignId);
  revalidatePath(page(campaignId));
}

export async function disableStream(campaignId: string) {
  await requireGm(campaignId);
  await getDb().update(schema.campaigns).set({ streamToken: null }).where(eq(schema.campaigns.id, campaignId));
  publishCampaign(campaignId);
  revalidatePath(page(campaignId));
}

export async function saveStreamSettings(campaignId: string, fd: FormData) {
  await requireGm(campaignId);
  const db = getDb();
  const recap = String(fd.get("recap") ?? "").trim().slice(0, 1500);
  const requested = String(fd.get("sceneId") ?? "");
  let streamSceneId: string | null = null;
  if (isUuid(requested)) {
    // Nur eine Szene dieser Kampagne, die alle sehen dürfen
    const [scene] = await db
      .select({ id: schema.scenes.id })
      .from(schema.scenes)
      .where(and(eq(schema.scenes.id, requested), eq(schema.scenes.campaignId, campaignId), eq(schema.scenes.visibility, "all")));
    streamSceneId = scene?.id ?? null;
  }
  await db.update(schema.campaigns).set({ streamRecap: recap, streamSceneId }).where(eq(schema.campaigns.id, campaignId));
  publishCampaign(campaignId);
  revalidatePath(page(campaignId));
}
