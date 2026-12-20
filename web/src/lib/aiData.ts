import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema } from "@/db";
import type { MemberRole } from "@/db/schema";
import type { TranscriptPost } from "./aiPrompts";
import { canSeeScene } from "./visibility";

const whisperUser = alias(schema.users, "ai_whisper_user");

// Alle Beiträge einer Szene (ungefiltert) – die Filterung nach Spieler- oder SL-Wissen macht aiPrompts.ts
export async function scenePostsForAi(sceneId: string, limit = 400): Promise<TranscriptPost[]> {
  const rows = await getDb()
    .select({
      authorId: schema.posts.authorId,
      authorName: schema.users.displayName,
      characterName: schema.characters.name,
      asGm: schema.posts.asGm,
      speaker: schema.posts.speaker,
      body: schema.posts.body,
      visibility: schema.posts.visibility,
      whisperTo: schema.posts.whisperTo,
      whisperToName: whisperUser.displayName,
      roll: schema.posts.roll,
      rollLabel: schema.posts.rollLabel,
      rollHidden: schema.posts.rollHidden,
    })
    .from(schema.posts)
    .innerJoin(schema.users, eq(schema.users.id, schema.posts.authorId))
    .leftJoin(whisperUser, eq(whisperUser.id, schema.posts.whisperTo))
    .leftJoin(schema.characters, eq(schema.characters.id, schema.posts.characterId))
    .where(eq(schema.posts.sceneId, sceneId))
    .orderBy(desc(schema.posts.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function listMemory(campaignId: string) {
  return getDb()
    .select()
    .from(schema.memoryEntries)
    .where(eq(schema.memoryEntries.campaignId, campaignId))
    .orderBy(asc(schema.memoryEntries.kind), asc(schema.memoryEntries.name));
}

// Freigegebene Zusammenfassungen der Szenen, die der Betrachter sehen darf
export async function visibleSummaries(campaignId: string, viewer: { userId: string; role: MemberRole }) {
  const db = getDb();
  const rows = await db
    .select({ sceneId: schema.sceneSummaries.sceneId, body: schema.sceneSummaries.body, publishedAt: schema.sceneSummaries.publishedAt, scene: schema.scenes })
    .from(schema.sceneSummaries)
    .innerJoin(schema.scenes, eq(schema.scenes.id, schema.sceneSummaries.sceneId))
    .where(and(eq(schema.sceneSummaries.campaignId, campaignId), eq(schema.sceneSummaries.status, "published")))
    .orderBy(desc(schema.sceneSummaries.publishedAt));
  const restricted = rows.filter((r) => r.scene.visibility === "restricted").map((r) => r.sceneId);
  const mine = restricted.length
    ? new Set(
        (
          await db
            .select({ s: schema.sceneParticipants.sceneId })
            .from(schema.sceneParticipants)
            .where(and(eq(schema.sceneParticipants.userId, viewer.userId), inArray(schema.sceneParticipants.sceneId, restricted)))
        ).map((r) => r.s),
      )
    : new Set<string>();
  return rows
    .filter((r) => canSeeScene(r.scene, { role: viewer.role, isParticipant: mine.has(r.sceneId) }))
    .map((r) => ({ sceneId: r.sceneId, sceneTitle: r.scene.title, body: r.body, publishedAt: r.publishedAt }));
}

export async function getSummary(sceneId: string) {
  const [row] = await getDb().select().from(schema.sceneSummaries).where(eq(schema.sceneSummaries.sceneId, sceneId));
  return row ?? null;
}
