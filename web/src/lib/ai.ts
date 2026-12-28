import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";

// Anbindung an Claude über Mammouth AI (EU-Anbieter, OpenAI-kompatible Schnittstelle).
// Der API-Schlüssel kommt aus MAMMOUTH_API_KEY (nur auf dem Server). Ohne Schlüssel sind die KI-Funktionen aus.
// Für die lokale Entwicklung liefert AI_FAKE=1 Beispielantworten.

const API_URL = "https://api.mammouth.ai/v1/chat/completions";
export const AI_MODEL = "claude-opus-5-5";
// Preise in US-Dollar je 1 Mio. Token (Obergrenzen laut Mammouth) – nur für die Kostenübersicht
const PRICE_IN = 4;
const PRICE_OUT = 20;

export type AiKind = "memory-extract" | "memory-ask" | "summary";
export type DraftAiKind = "campaign-draft" | "campaign-part";

// Tageslimits pro Person und Kampagne (Kosten im Blick behalten)
export const DAILY_LIMITS: Record<"gm" | "player", Record<AiKind, number>> = {
  gm: { "memory-extract": 30, "memory-ask": 50, summary: 30 },
  player: { "memory-extract": 0, "memory-ask": 10, summary: 0 },
};

// Kampagnen-Entwürfe: Limits pro Person, dazu eine Obergrenze für alle zusammen (schützt das KI-Guthaben)
export const DRAFT_LIMITS: Record<DraftAiKind, { user: number; total: number }> = {
  "campaign-draft": { user: 5, total: 30 },
  "campaign-part": { user: 20, total: 100 },
};

export const aiFake = () => process.env.AI_FAKE === "1";
// Leerzeichen und Steuerzeichen (z. B. ein Windows-Zeilenende) gehören nie zum Schlüssel
const apiKey = () => (process.env.MAMMOUTH_API_KEY ?? "").replace(/[\s\u0000-\u001f\u007f]/g, "");
export const aiConfigured = () => aiFake() || Boolean(apiKey());

export class AiError extends Error {}

export async function usedToday(campaignId: string, userId: string, kind: AiKind): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.aiRequests)
    .where(and(eq(schema.aiRequests.campaignId, campaignId), eq(schema.aiRequests.userId, userId), eq(schema.aiRequests.kind, kind), gte(schema.aiRequests.createdAt, since)));
  return row?.n ?? 0;
}

// Entwürfe gehören noch zu keiner Kampagne: Aufrufe der Person und aller zusammen in den letzten 24 Stunden
export async function draftsUsedToday(userId: string, kind: DraftAiKind) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await getDb()
    .select({
      total: sql<number>`count(*)::int`,
      user: sql<number>`(count(*) filter (where ${schema.aiRequests.userId} = ${userId}))::int`,
    })
    .from(schema.aiRequests)
    .where(and(eq(schema.aiRequests.kind, kind), gte(schema.aiRequests.createdAt, since)));
  return { user: row?.user ?? 0, total: row?.total ?? 0 };
}

export async function monthlyUsage(campaignId: string) {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const [row] = await getDb()
    .select({
      calls: sql<number>`count(*)::int`,
      input: sql<number>`coalesce(sum(${schema.aiRequests.inputTokens}), 0)::int`,
      output: sql<number>`coalesce(sum(${schema.aiRequests.outputTokens}), 0)::int`,
    })
    .from(schema.aiRequests)
    .where(and(eq(schema.aiRequests.campaignId, campaignId), gte(schema.aiRequests.createdAt, start)));
  const calls = row?.calls ?? 0;
  const usd = ((row?.input ?? 0) * PRICE_IN + (row?.output ?? 0) * PRICE_OUT) / 1_000_000;
  return { calls, usd };
}

type CallInput<S extends z.ZodType> = {
  kind: AiKind | DraftAiKind;
  campaignId: string | null;
  draftId?: string;
  userId: string;
  maxTokens?: number;
  system: string;
  prompt: string;
  schema: S;
  fake: () => z.infer<S>;
};

// Holt das JSON-Objekt aus der Antwort, auch wenn es in einem Codeblock steht oder Text drumherum hat
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

export function formatInstruction(schemaDef: z.ZodType) {
  return [
    "Antwortformat: Gib ausschließlich ein einziges JSON-Objekt zurück, ohne Text davor oder danach und ohne Codeblock.",
    "Es muss genau diesem JSON-Schema entsprechen:",
    JSON.stringify(z.toJSONSchema(schemaDef)),
  ].join("\n");
}

type ChatResponse = {
  model?: string;
  choices?: { message?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

// Ein strukturierter KI-Aufruf: Antwort als geprüftes Objekt nach dem Zod-Schema. Jeder Aufruf wird protokolliert.
// Ist die Antwort nicht lesbar, wird einmal mit einem Hinweis nachgefragt.
export async function callStructured<S extends z.ZodType>(input: CallInput<S>): Promise<z.infer<S>> {
  if (aiFake()) {
    await logRequest(input, 0, 0, "fake");
    return input.fake();
  }
  if (!apiKey()) throw new AiError("Die KI ist auf diesem Server noch nicht eingerichtet.");

  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: `${input.system}\n\n${formatInstruction(input.schema)}` },
    { role: "user", content: input.prompt },
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    const data = await post(messages, input.maxTokens ?? 8000);
    await logRequest(input, data.usage?.prompt_tokens ?? 0, data.usage?.completion_tokens ?? 0, data.model ?? AI_MODEL);
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "content_filter" || choice?.finish_reason === "refusal") throw new AiError("Die KI hat diese Anfrage abgelehnt.");
    if (choice?.finish_reason === "length") throw new AiError("Die Antwort der KI war zu lang und wurde abgebrochen.");
    const text = choice?.message?.content ?? "";
    const parsed = input.schema.safeParse(extractJson(text));
    if (parsed.success) return parsed.data;
    messages.push({ role: "assistant", content: text || "(leer)" }, { role: "user", content: "Das war kein gültiges JSON nach dem Schema. Antworte bitte nur mit dem JSON-Objekt." });
  }
  throw new AiError("Die Antwort der KI konnte nicht gelesen werden. Bitte versuch es noch einmal.");
}

async function post(messages: { role: string; content: string }[], maxTokens: number): Promise<ChatResponse> {
  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: AI_MODEL, max_tokens: maxTokens, messages }),
      signal: AbortSignal.timeout(180_000),
    });
  } catch (err) {
    // Nur Fehlerart protokollieren – die Meldung kann den Anfragekopf mit dem Schlüssel enthalten
    const e = err as { name?: string; cause?: { code?: string } };
    console.error("KI nicht erreichbar:", e?.name ?? "Fehler", e?.cause?.code ?? "");
    throw new AiError("Die KI ist gerade nicht erreichbar. Bitte versuch es gleich noch einmal.");
  }
  if (res.ok) return (await res.json()) as ChatResponse;
  const detail = (await res.text().catch(() => "")).slice(0, 300);
  console.error(`KI-Fehler ${res.status}:`, detail);
  if (res.status === 401 || res.status === 403) throw new AiError("Der KI-Schlüssel auf dem Server ist ungültig.");
  if (res.status === 402) throw new AiError("Das KI-Guthaben ist aufgebraucht.");
  if (res.status === 429) throw new AiError("Das KI-Limit ist gerade erreicht (Guthaben oder 3-Stunden-Grenze). Bitte später noch einmal versuchen.");
  throw new AiError(`Die KI hat nicht geantwortet (Fehler ${res.status}).`);
}

async function logRequest(input: { kind: AiKind | DraftAiKind; campaignId: string | null; draftId?: string; userId: string }, inputTokens: number, outputTokens: number, model: string) {
  await getDb().insert(schema.aiRequests).values({ campaignId: input.campaignId, draftId: input.draftId, userId: input.userId, kind: input.kind, model, inputTokens, outputTokens });
}
