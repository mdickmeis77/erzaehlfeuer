import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { MemberRole } from "@/db/schema";
import { canSeePost, canSeeScene, isGm } from "./visibility";
import { sendPush, throttled } from "./push";

// Wann wird benachrichtigt? (siehe KONZEPT.md: Async-Spiel mit Benachrichtigungen)
// - Neuer Beitrag in einer Async-Szene: alle, die ihn sehen dürfen (höchstens alle 5 Minuten pro Szene)
// - Geflüstertes: immer an die Empfängerin oder den Empfänger
// - Im Kampf „Du bist dran“: an die Person, deren Charakter am Zug ist
// - Neue Stufe freigegeben: an die Besitzer der Charaktere
// Live-Szenen lösen keine Beitrags-Benachrichtigungen aus – da sitzen ohnehin alle am Tisch.

const ASYNC_THROTTLE_MS = 5 * 60 * 1000;
const short = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

async function campaignInfo(campaignId: string) {
  const db = getDb();
  const [campaign] = await db.select({ name: schema.campaigns.name }).from(schema.campaigns).where(eq(schema.campaigns.id, campaignId));
  const members = await db
    .select({ userId: schema.campaignMembers.userId, role: schema.campaignMembers.role })
    .from(schema.campaignMembers)
    .where(eq(schema.campaignMembers.campaignId, campaignId));
  return { name: campaign?.name ?? "Erzählfeuer", members };
}

export async function notifyNewPost(input: {
  campaignId: string;
  sceneId: string;
  authorId: string;
  speakerName: string;
  body: string;
  rollLabel?: string | null;
  rollTotal?: number | null;
  rollHidden: boolean;
  visibility: "all" | "gm" | "whisper";
  whisperTo: string | null;
}) {
  try {
    const db = getDb();
    const [scene] = await db.select().from(schema.scenes).where(eq(schema.scenes.id, input.sceneId));
    if (!scene) return;
    const { name, members } = await campaignInfo(input.campaignId);
    const participants =
      scene.visibility === "restricted"
        ? new Set((await db.select({ u: schema.sceneParticipants.userId }).from(schema.sceneParticipants).where(eq(schema.sceneParticipants.sceneId, scene.id))).map((r) => r.u))
        : new Set<string>();

    const post = { authorId: input.authorId, visibility: input.visibility, whisperTo: input.whisperTo, roll: null, rollHidden: input.rollHidden };
    const recipients = members.filter(
      (m: { userId: string; role: MemberRole }) =>
        m.userId !== input.authorId &&
        canSeeScene(scene, { role: m.role, isParticipant: participants.has(m.userId) }) &&
        canSeePost(post, { userId: m.userId, role: m.role }),
    );
    if (recipients.length === 0) return;

    const url = `/kampagnen/${input.campaignId}/szenen/${input.sceneId}`;
    const showRoll = (m: { role: MemberRole }) => input.rollLabel && input.rollTotal !== null && input.rollTotal !== undefined && (!input.rollHidden || isGm(m.role));
    const textFor = (m: { role: MemberRole }) =>
      short([input.body, showRoll(m) ? `🎲 ${input.rollLabel}: ${input.rollTotal}` : ""].filter(Boolean).join(" · ") || "hat gewürfelt");

    if (input.visibility === "whisper") {
      for (const m of recipients) await sendPush([m.userId], { title: `${name} · geflüstert`, body: `${input.speakerName}: ${textFor(m)}`, url, tag: `whisper-${scene.id}` });
      return;
    }
    if (scene.mode !== "async") return;
    for (const m of recipients) {
      if (throttled(`post:${m.userId}:${scene.id}`, ASYNC_THROTTLE_MS)) continue;
      await sendPush([m.userId], { title: `${name} · ${scene.title}`, body: `${input.speakerName}: ${textFor(m)}`, url, tag: `scene-${scene.id}` });
    }
  } catch (err) {
    console.warn("Benachrichtigung fehlgeschlagen:", err);
  }
}

// Kampf: der Charakter, der jetzt am Zug ist, bekommt Bescheid (verdeckte NSC haben keinen Besitzer)
export async function notifyTurn(campaignId: string, sceneId: string, characterId: string | null) {
  if (!characterId) return;
  try {
    const db = getDb();
    const [c] = await db.select({ ownerId: schema.characters.ownerId, name: schema.characters.name }).from(schema.characters).where(eq(schema.characters.id, characterId));
    if (!c) return;
    const { name } = await campaignInfo(campaignId);
    await sendPush([c.ownerId], { title: `${name} · Du bist dran!`, body: `${c.name} ist im Kampf am Zug.`, url: `/kampagnen/${campaignId}/szenen/${sceneId}`, tag: `turn-${sceneId}` });
  } catch (err) {
    console.warn("Benachrichtigung fehlgeschlagen:", err);
  }
}

export async function notifyLevelUnlocked(campaignId: string, characterIds: string[]) {
  if (characterIds.length === 0) return;
  try {
    const db = getDb();
    const chars = await db
      .select({ id: schema.characters.id, ownerId: schema.characters.ownerId, name: schema.characters.name, level: schema.characters.level })
      .from(schema.characters)
      .where(and(eq(schema.characters.campaignId, campaignId), inArray(schema.characters.id, characterIds)));
    const { name } = await campaignInfo(campaignId);
    for (const c of chars) {
      await sendPush([c.ownerId], {
        title: `${name} · Neue Stufe!`,
        body: `${c.name} darf auf Stufe ${c.level + 1} aufsteigen.`,
        url: `/kampagnen/${campaignId}/charaktere/${c.id}/aufstieg`,
        tag: `level-${c.id}`,
      });
    }
  } catch (err) {
    console.warn("Benachrichtigung fehlgeschlagen:", err);
  }
}
