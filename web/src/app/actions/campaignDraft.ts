"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { AiError, DRAFT_LIMITS, aiConfigured, callStructured, draftsUsedToday, type DraftAiKind } from "@/lib/ai";
import {
  DRAFT_SYSTEM,
  DraftSchema,
  PARTS,
  draftMemory,
  draftPrompt,
  fakeDraft,
  isDraftPart,
  normalizeDraft,
  parseDraftInput,
  partPrompt,
  type DraftContent,
} from "@/lib/campaignDraft";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/campaign";

export type DraftResult = { error: string } | { content: DraftContent };

const MAX_TOKENS = 16000;

async function checkLimits(userId: string, kind: DraftAiKind) {
  if (!aiConfigured()) throw new AiError("Die KI ist auf diesem Server noch nicht eingerichtet.");
  const used = await draftsUsedToday(userId, kind);
  const limit = DRAFT_LIMITS[kind];
  if (used.user >= limit.user) throw new AiError(`Tageslimit erreicht (${limit.user} pro Tag). Morgen geht es weiter.`);
  if (used.total >= limit.total) throw new AiError("Heute wurden schon sehr viele Entwürfe erstellt. Bitte versuch es morgen wieder.");
}

const failText = (err: unknown) => {
  if (err instanceof AiError) return err.message;
  console.error("Fehler beim Kampagnen-Entwurf:", err);
  return "Etwas ist schiefgelaufen. Bitte versuch es noch einmal.";
};

// Entwürfe gehören nur der Person, die sie erstellt hat
async function ownDraft(draftId: string, userId: string) {
  if (!isUuid(draftId)) return null;
  const [draft] = await getDb()
    .select()
    .from(schema.campaignDrafts)
    .where(and(eq(schema.campaignDrafts.id, draftId), eq(schema.campaignDrafts.userId, userId)));
  return draft ?? null;
}

const parseContent = (raw: unknown): DraftContent | null => {
  const parsed = DraftSchema.safeParse(raw);
  return parsed.success ? normalizeDraft(parsed.data) : null;
};

export async function generateDraft(fd: FormData): Promise<{ error: string }> {
  const user = await requireUser();
  const parsed = parseDraftInput((key) => String(fd.get(key) ?? ""));
  if ("error" in parsed) return parsed;
  if (fd.get("consent") !== "on") return { error: "Bitte bestätige zuerst, dass deine Angaben an den KI-Dienst gehen dürfen." };
  const { input } = parsed;
  const draftId = randomUUID();
  try {
    await checkLimits(user.id, "campaign-draft");
    const content = await callStructured({
      kind: "campaign-draft",
      campaignId: null,
      draftId,
      userId: user.id,
      maxTokens: MAX_TOKENS,
      system: DRAFT_SYSTEM,
      prompt: draftPrompt(input),
      schema: DraftSchema,
      fake: () => fakeDraft(input),
    });
    await getDb().insert(schema.campaignDrafts).values({ id: draftId, userId: user.id, input, content: normalizeDraft(content) });
  } catch (err) {
    return { error: failText(err) };
  }
  redirect(`/kampagnen/neu/ki/${draftId}`);
}

export async function saveDraft(draftId: string, raw: DraftContent): Promise<DraftResult> {
  const user = await requireUser();
  if (!(await ownDraft(draftId, user.id))) return { error: "Diesen Entwurf gibt es nicht mehr." };
  const content = parseContent(raw);
  if (!content) return { error: "Der Entwurf konnte nicht gelesen werden." };
  await getDb().update(schema.campaignDrafts).set({ content, updatedAt: new Date() }).where(eq(schema.campaignDrafts.id, draftId));
  return { content };
}

// Schlägt einen Teil neu vor. Alle anderen Teile bleiben so, wie sie die Spielleitung bearbeitet hat.
export async function regeneratePart(draftId: string, part: string, raw: DraftContent): Promise<DraftResult> {
  const user = await requireUser();
  const draft = await ownDraft(draftId, user.id);
  if (!draft) return { error: "Diesen Entwurf gibt es nicht mehr." };
  const current = parseContent(raw);
  if (!current || !isDraftPart(part)) return { error: "Der Entwurf konnte nicht gelesen werden." };
  try {
    await checkLimits(user.id, "campaign-part");
    const result = await callStructured({
      kind: "campaign-part",
      campaignId: null,
      draftId,
      userId: user.id,
      maxTokens: MAX_TOKENS,
      system: DRAFT_SYSTEM,
      prompt: partPrompt(draft.input, current, part),
      schema: PARTS[part].schema,
      // Das Schema lässt nur die Felder dieses Teils durch
      fake: () => PARTS[part].schema.parse({ ...fakeDraft(draft.input), title: "(Test) Neuer Titel" }),
    });
    const content = normalizeDraft({ ...current, ...(result as Partial<DraftContent>) });
    await getDb().update(schema.campaignDrafts).set({ content, updatedAt: new Date() }).where(eq(schema.campaignDrafts.id, draftId));
    return { content };
  } catch (err) {
    return { error: failText(err) };
  }
}

export async function deleteDraft(draftId: string) {
  const user = await requireUser();
  if (isUuid(draftId)) await getDb().delete(schema.campaignDrafts).where(and(eq(schema.campaignDrafts.id, draftId), eq(schema.campaignDrafts.userId, user.id)));
  redirect("/kampagnen/neu");
}

// Aus dem geprüften Entwurf wird eine Kampagne
export async function acceptDraft(draftId: string, raw: DraftContent): Promise<{ error: string }> {
  const user = await requireUser();
  const content = parseContent(raw);
  if (!content || !isUuid(draftId)) return { error: "Der Entwurf konnte nicht gelesen werden." };
  if (content.title.length < 2) return { error: "Gib der Kampagne einen Namen mit mindestens 2 Zeichen." };

  const campaignId = await getDb().transaction(async (tx) => {
    // Löschen zuerst: Ein doppelter Klick legt so keine zweite Kampagne an
    const [draft] = await tx
      .delete(schema.campaignDrafts)
      .where(and(eq(schema.campaignDrafts.id, draftId), eq(schema.campaignDrafts.userId, user.id)))
      .returning({ id: schema.campaignDrafts.id });
    if (!draft) return null;

    const [campaign] = await tx
      .insert(schema.campaigns)
      .values({ name: content.title, description: content.description, createdBy: user.id })
      .returning({ id: schema.campaigns.id });
    await tx.insert(schema.campaignMembers).values({ campaignId: campaign.id, userId: user.id, role: "gm" });

    const memory = draftMemory(content);
    if (memory.length) await tx.insert(schema.memoryEntries).values(memory.map((m) => ({ ...m, campaignId: campaign.id, status: "published" as const })));

    const now = Date.now();
    for (const [i, s] of content.scenes.entries()) {
      const [scene] = await tx
        .insert(schema.scenes)
        .values({
          campaignId: campaign.id,
          title: s.title,
          description: s.description,
          // Nur die erste Szene ist offen; die weiteren sieht zunächst nur die Spielleitung
          visibility: i === 0 ? "all" : "restricted",
          // Neueste Szenen stehen oben: die erste Szene soll zuoberst stehen
          createdAt: new Date(now - i * 1000),
        })
        .returning({ id: schema.scenes.id });
      const posts: (typeof schema.posts.$inferInsert)[] = [];
      if (s.gmNotes) posts.push({ sceneId: scene.id, authorId: user.id, asGm: true, body: s.gmNotes, visibility: "gm", createdAt: new Date(now) });
      if (i === 0 && content.opening) posts.push({ sceneId: scene.id, authorId: user.id, asGm: true, body: content.opening, createdAt: new Date(now + 1) });
      if (posts.length) await tx.insert(schema.posts).values(posts);
    }

    // Kosten des Entwurfs der neuen Kampagne zurechnen
    await tx.update(schema.aiRequests).set({ campaignId: campaign.id }).where(eq(schema.aiRequests.draftId, draftId));
    return campaign.id;
  });

  if (!campaignId) return { error: "Aus diesem Entwurf wurde schon eine Kampagne, oder er wurde gelöscht." };
  redirect(`/kampagnen/${campaignId}`);
}
