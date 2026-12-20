"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { MemberRole } from "@/db/schema";
import { AiError, DAILY_LIMITS, aiConfigured, callStructured, usedToday, type AiKind } from "@/lib/ai";
import { listMemory, scenePostsForAi, visibleSummaries, getSummary } from "@/lib/aiData";
import {
  MEMORY_ASK_SYSTEM,
  MEMORY_EXTRACT_SYSTEM,
  MEMORY_KINDS,
  MemoryAnswerSchema,
  MemoryExtractSchema,
  SUMMARY_SYSTEM,
  SummarySchema,
  gmTranscript,
  memoryAskPrompt,
  memoryExtractPrompt,
  playerTranscript,
  summaryPrompt,
  visibleEntries,
} from "@/lib/aiPrompts";
import { requireUser } from "@/lib/auth";
import { getMembership, isUuid } from "@/lib/campaign";
import { publishCampaign } from "@/lib/realtime";
import { requireScene } from "@/lib/scene";
import { isGm } from "@/lib/visibility";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const memoryPath = (campaignId: string) => `/kampagnen/${campaignId}/gedaechtnis`;
const scenePath = (campaignId: string, sceneId: string) => `/kampagnen/${campaignId}/szenen/${sceneId}`;

export type AiState = { error?: string; doneAt?: number } | undefined;

// Gemeinsame Prüfung: Mitglied, KI eingeschaltet, Tageslimit nicht erreicht
async function aiContext(campaignId: string, kind: AiKind) {
  const user = await requireUser();
  if (!isUuid(campaignId)) throw new AiError("Unbekannte Kampagne.");
  const role = await getMembership(campaignId, user.id);
  if (!role) throw new AiError("Du bist kein Mitglied dieser Kampagne.");
  const [campaign] = await getDb().select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId));
  if (!campaign?.aiEnabled) throw new AiError("Die Spielleitung hat die KI-Funktionen für diese Kampagne nicht eingeschaltet.");
  if (!aiConfigured()) throw new AiError("Die KI ist auf diesem Server noch nicht eingerichtet.");
  const limit = DAILY_LIMITS[isGm(role) ? "gm" : "player"][kind];
  if (limit === 0) throw new AiError("Das darf nur die Spielleitung.");
  if ((await usedToday(campaignId, user.id, kind)) >= limit) throw new AiError(`Tageslimit erreicht (${limit} pro Tag). Morgen geht es weiter.`);
  return { user, role, campaign };
}

const fail = (err: unknown): AiState => {
  if (err instanceof AiError) return { error: err.message };
  console.error("KI-Fehler:", err);
  return { error: "Etwas ist schiefgelaufen. Bitte versuch es noch einmal." };
};

// ---------- Einstellungen ----------

export async function setAiEnabled(campaignId: string, fd: FormData) {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isGm(await getMembership(campaignId, user.id))) return;
  const enable = str(fd, "enable") === "1";
  if (enable && fd.get("consent") !== "on") return;
  await getDb()
    .update(schema.campaigns)
    .set(enable ? { aiEnabled: true, aiConsentAt: new Date() } : { aiEnabled: false })
    .where(eq(schema.campaigns.id, campaignId));
  publishCampaign(campaignId);
  revalidatePath(memoryPath(campaignId));
}

// ---------- Zusammenfassung einer Szene ----------

export async function generateSummary(campaignId: string, sceneId: string): Promise<AiState> {
  try {
    const { user, role } = await aiContext(campaignId, "summary");
    if (!isGm(role)) throw new AiError("Das darf nur die Spielleitung.");
    const scene = await requireScene(campaignId, sceneId, { userId: user.id, role });
    const posts = await scenePostsForAi(sceneId);
    const transcript = playerTranscript(posts);
    if (!transcript) throw new AiError("In dieser Szene gibt es noch nichts zusammenzufassen.");
    const previous = await getSummary(sceneId);
    const result = await callStructured({
      kind: "summary",
      campaignId,
      userId: user.id,
      system: SUMMARY_SYSTEM,
      prompt: summaryPrompt(scene.title, scene.description, transcript, previous?.status === "published" ? previous.body : null),
      schema: SummarySchema,
      fake: () => ({ summary: `(Testmodus) In „${scene.title}“ ist einiges passiert: ${transcript.split("\n").slice(-2).join(" ").slice(0, 200)}` }),
    });
    await getDb()
      .insert(schema.sceneSummaries)
      .values({ sceneId, campaignId, body: result.summary, status: "draft", updatedAt: new Date() })
      .onConflictDoUpdate({ target: schema.sceneSummaries.sceneId, set: { body: result.summary, status: "draft", updatedAt: new Date() } });
    revalidatePath(scenePath(campaignId, sceneId));
    return { doneAt: Date.now() };
  } catch (err) {
    return fail(err);
  }
}

export async function saveSummary(campaignId: string, sceneId: string, fd: FormData) {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isUuid(sceneId) || !isGm(await getMembership(campaignId, user.id))) return;
  const db = getDb();
  const [scene] = await db.select({ id: schema.scenes.id }).from(schema.scenes).where(and(eq(schema.scenes.id, sceneId), eq(schema.scenes.campaignId, campaignId)));
  if (!scene) return;
  const op = str(fd, "op");
  if (op === "delete") {
    await db.delete(schema.sceneSummaries).where(eq(schema.sceneSummaries.sceneId, sceneId));
  } else {
    const body = str(fd, "body").slice(0, 4000);
    const publish = op === "publish";
    await db
      .insert(schema.sceneSummaries)
      .values({ sceneId, campaignId, body, status: publish ? "published" : "draft", updatedAt: new Date(), publishedAt: publish ? new Date() : null })
      .onConflictDoUpdate({
        target: schema.sceneSummaries.sceneId,
        set: { body, status: publish ? "published" : "draft", updatedAt: new Date(), ...(publish ? { publishedAt: new Date() } : {}) },
      });
    // Optional gleich als „Was bisher geschah“ in den Stream übernehmen
    if (publish && fd.get("toStream") === "on") await db.update(schema.campaigns).set({ streamRecap: body }).where(eq(schema.campaigns.id, campaignId));
  }
  publishCampaign(campaignId);
  revalidatePath(scenePath(campaignId, sceneId));
}

// ---------- Gedächtnis ----------

export async function extractMemory(campaignId: string, sceneId: string): Promise<AiState> {
  try {
    const { user, role } = await aiContext(campaignId, "memory-extract");
    if (!isGm(role)) throw new AiError("Das darf nur die Spielleitung.");
    const scene = await requireScene(campaignId, sceneId, { userId: user.id, role });
    const transcript = gmTranscript(await scenePostsForAi(sceneId));
    if (!transcript) throw new AiError("In dieser Szene gibt es noch nichts zu merken.");
    const existing = await listMemory(campaignId);
    const result = await callStructured({
      kind: "memory-extract",
      campaignId,
      userId: user.id,
      system: MEMORY_EXTRACT_SYSTEM,
      prompt: memoryExtractPrompt(scene.title, transcript, existing.map((e) => e.name)),
      schema: MemoryExtractSchema,
      fake: () => ({
        entries: [
          { kind: "place" as const, name: `(Test) ${scene.title}`, description: "Schauplatz der Szene.", visibility: "all" as const },
          { kind: "thread" as const, name: "(Test) Ein Geheimnis", description: "Nur die Spielleitung weiß davon.", visibility: "gm" as const },
        ],
      }),
    });
    const entries = result.entries.slice(0, 12);
    if (entries.length) {
      await getDb()
        .insert(schema.memoryEntries)
        .values(entries.map((e) => ({ campaignId, kind: e.kind, name: e.name.slice(0, 80), description: e.description.slice(0, 1000), visibility: e.visibility, status: "draft" as const, sourceSceneId: sceneId })));
    }
    revalidatePath(memoryPath(campaignId));
    revalidatePath(scenePath(campaignId, sceneId));
    return { doneAt: Date.now() };
  } catch (err) {
    return fail(err);
  }
}

export async function saveMemoryEntry(campaignId: string, entryId: string, fd: FormData) {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isGm(await getMembership(campaignId, user.id))) return;
  const db = getDb();
  const op = str(fd, "op");
  if (entryId !== "neu") {
    if (!isUuid(entryId)) return;
    const [entry] = await db.select({ id: schema.memoryEntries.id }).from(schema.memoryEntries).where(and(eq(schema.memoryEntries.id, entryId), eq(schema.memoryEntries.campaignId, campaignId)));
    if (!entry) return;
    if (op === "delete") {
      await db.delete(schema.memoryEntries).where(eq(schema.memoryEntries.id, entryId));
      publishCampaign(campaignId);
      revalidatePath(memoryPath(campaignId));
      return;
    }
  }
  const kindRaw = str(fd, "kind");
  const kind = (MEMORY_KINDS as readonly string[]).includes(kindRaw) ? (kindRaw as (typeof MEMORY_KINDS)[number]) : "thread";
  const name = str(fd, "name").slice(0, 80);
  if (name.length < 2) return;
  const values = {
    kind,
    name,
    description: str(fd, "description").slice(0, 1000),
    visibility: str(fd, "visibility") === "gm" ? ("gm" as const) : ("all" as const),
    status: op === "draft" ? ("draft" as const) : ("published" as const),
    updatedAt: new Date(),
  };
  if (entryId === "neu") await db.insert(schema.memoryEntries).values({ campaignId, ...values });
  else await db.update(schema.memoryEntries).set(values).where(eq(schema.memoryEntries.id, entryId));
  publishCampaign(campaignId);
  revalidatePath(memoryPath(campaignId));
}

export type AskState = { error?: string; answer?: string; sources?: string[]; question?: string } | undefined;

export async function askMemory(campaignId: string, _: AskState, fd: FormData): Promise<AskState> {
  const question = str(fd, "question").slice(0, 500);
  if (question.length < 3) return { error: "Stell eine Frage, z. B. „Wie hieß der Wirt im Hafen?“" };
  try {
    const { user, role } = await aiContext(campaignId, "memory-ask");
    const gm = isGm(role);
    const entries = visibleEntries(await listMemory(campaignId), gm);
    const summaries = await visibleSummaries(campaignId, { userId: user.id, role: role as MemberRole });
    if (entries.length === 0 && summaries.length === 0) return { question, answer: "Das Gedächtnis ist noch leer. Sobald die Spielleitung Einträge oder Zusammenfassungen freigibt, kann ich helfen.", sources: [] };
    const result = await callStructured({
      kind: "memory-ask",
      campaignId,
      userId: user.id,
      system: MEMORY_ASK_SYSTEM,
      prompt: memoryAskPrompt(question, entries, summaries.slice(0, 30), gm),
      schema: MemoryAnswerSchema,
      fake: () => ({ answer: `(Testmodus) Im Gedächtnis stehen ${entries.length} Einträge, zum Beispiel „${entries[0]?.name ?? summaries[0]?.sceneTitle}“.`, sources: entries.slice(0, 2).map((e) => e.name) }),
    });
    return { question, answer: result.answer, sources: result.sources.slice(0, 8) };
  } catch (err) {
    const f = fail(err);
    return { question, error: f?.error };
  }
}
