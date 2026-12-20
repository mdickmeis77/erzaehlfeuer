import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { characterSummary } from "./character";
import { loadEncounter, viewEncounter } from "./combat";
import { computeSheet } from "@/rules/sheet";
import { audiencePosts, pickStreamScene } from "./streamRules";

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
export const STREAM_POST_LIMIT = 5;

// Lädt alles, was die Stream-Ansicht zeigt – nur öffentliche Inhalte (siehe streamRules.ts)
export async function loadStream(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const db = getDb();
  const [campaign] = await db.select().from(schema.campaigns).where(eq(schema.campaigns.streamToken, token));
  if (!campaign) return null;

  const [scenes, characters] = await Promise.all([
    db.select().from(schema.scenes).where(eq(schema.scenes.campaignId, campaign.id)),
    db
      .select({
        id: schema.characters.id,
        name: schema.characters.name,
        level: schema.characters.level,
        build: schema.characters.build,
        hpCurrent: schema.characters.hpCurrent,
        hpTemp: schema.characters.hpTemp,
      })
      .from(schema.characters)
      .where(eq(schema.characters.campaignId, campaign.id))
      .orderBy(asc(schema.characters.createdAt)),
  ]);

  const scene = pickStreamScene(scenes, campaign.streamSceneId);

  let posts: Awaited<ReturnType<typeof scenePosts>> = [];
  let combat: ReturnType<typeof viewEncounter> | null = null;
  if (scene) {
    posts = await scenePosts(scene.id);
    // Zuschauer sehen den Kampf wie ein Spieler ohne eigenen Charakter: keine verdeckten Gegner, keine genauen Gegner-TP
    const enc = await loadEncounter(scene.id);
    combat = enc ? viewEncounter(enc, { gm: false, userId: null }) : null;
  }

  return {
    campaign: { name: campaign.name, recap: campaign.streamRecap },
    scene: scene ? { title: scene.title, mode: scene.mode, description: scene.description } : null,
    posts: posts.slice(-STREAM_POST_LIMIT),
    combat,
    // Neuester offener Wurf (für die große Einblendung)
    lastRoll: [...posts].reverse().find((p) => p.roll) ?? null,
    party: characters.map((c) => {
      let hpMax = c.hpCurrent;
      try {
        hpMax = computeSheet(c.build, c.level).hpMax;
      } catch {
        // Unvollständiger Charakter: dann eben ohne Maximum
      }
      return { id: c.id, name: c.name, summary: characterSummary(c), hpCurrent: c.hpCurrent, hpTemp: c.hpTemp, hpMax };
    }),
  };
}

async function scenePosts(sceneId: string) {
  const rows = await getDb()
    .select({
      id: schema.posts.id,
      authorId: schema.posts.authorId,
      authorName: schema.users.displayName,
      asGm: schema.posts.asGm,
      speaker: schema.posts.speaker,
      body: schema.posts.body,
      visibility: schema.posts.visibility,
      whisperTo: schema.posts.whisperTo,
      roll: schema.posts.roll,
      rollLabel: schema.posts.rollLabel,
      rollHidden: schema.posts.rollHidden,
      characterName: schema.characters.name,
      createdAt: schema.posts.createdAt,
    })
    .from(schema.posts)
    .innerJoin(schema.users, eq(schema.users.id, schema.posts.authorId))
    .leftJoin(schema.characters, eq(schema.characters.id, schema.posts.characterId))
    // Nur die letzten Einträge laden – mehr zeigt der Stream ohnehin nicht
    .where(and(eq(schema.posts.sceneId, sceneId), eq(schema.posts.visibility, "all")))
    .orderBy(desc(schema.posts.createdAt))
    .limit(40);
  return audiencePosts(rows.reverse()).filter((p) => p.body || p.roll);
}

export type StreamData = NonNullable<Awaited<ReturnType<typeof loadStream>>>;
export type StreamPost = StreamData["posts"][number];
