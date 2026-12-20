import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { and, eq, gte, sql } from "drizzle-orm";
import type { z } from "zod";
import { getDb, schema } from "@/db";

// Anbindung an Claude (Anthropic). Der API-Schlüssel kommt aus ANTHROPIC_API_KEY (nur auf dem Server).
// Ohne Schlüssel sind die KI-Funktionen aus. Für die lokale Entwicklung liefert AI_FAKE=1 Beispielantworten.

export const AI_MODEL = "claude-opus-5-5";
// Preise in US-Dollar je 1 Mio. Token (Stand der API-Dokumentation) – nur für die Kostenübersicht
const PRICE_IN = 4;
const PRICE_OUT = 20;

export type AiKind = "memory-extract" | "memory-ask" | "summary";

// Tageslimits pro Person und Kampagne (Kosten im Blick behalten)
export const DAILY_LIMITS: Record<"gm" | "player", Record<AiKind, number>> = {
  gm: { "memory-extract": 30, "memory-ask": 50, summary: 30 },
  player: { "memory-extract": 0, "memory-ask": 10, summary: 0 },
};

export const aiFake = () => process.env.AI_FAKE === "1";
export const aiConfigured = () => aiFake() || Boolean(process.env.ANTHROPIC_API_KEY);

export class AiError extends Error {}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export async function usedToday(campaignId: string, userId: string, kind: AiKind): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.aiRequests)
    .where(and(eq(schema.aiRequests.campaignId, campaignId), eq(schema.aiRequests.userId, userId), eq(schema.aiRequests.kind, kind), gte(schema.aiRequests.createdAt, since)));
  return row?.n ?? 0;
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
  kind: AiKind;
  campaignId: string;
  userId: string;
  system: string;
  prompt: string;
  schema: S;
  fake: () => z.infer<S>;
};

// Ein strukturierter KI-Aufruf: Antwort als geprüftes Objekt nach dem Zod-Schema. Jeder Aufruf wird protokolliert.
export async function callStructured<S extends z.ZodType>(input: CallInput<S>): Promise<z.infer<S>> {
  if (aiFake()) {
    await logRequest(input, 0, 0, "fake");
    return input.fake();
  }
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError("Die KI ist auf diesem Server noch nicht eingerichtet.");

  let response;
  try {
    response = await getClient().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 16000,
      // Bei einer Ablehnung durch die Sicherheitsfilter springt automatisch ein passendes anderes Modell ein
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(input.schema) },
      system: input.system,
      messages: [{ role: "user", content: input.prompt }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new AiError("Der KI-Schlüssel auf dem Server ist ungültig.");
    if (err instanceof Anthropic.RateLimitError) throw new AiError("Die KI ist gerade ausgelastet. Bitte versuch es gleich noch einmal.");
    if (err instanceof Anthropic.APIError) throw new AiError(`Die KI hat nicht geantwortet (Fehler ${err.status ?? "unbekannt"}).`);
    throw err;
  }

  await logRequest(input, response.usage.input_tokens, response.usage.output_tokens, response.model);
  if (response.stop_reason === "refusal") throw new AiError("Die KI hat diese Anfrage abgelehnt.");
  if (response.stop_reason === "max_tokens") throw new AiError("Die Antwort der KI war zu lang und wurde abgebrochen.");
  if (!response.parsed_output) throw new AiError("Die Antwort der KI konnte nicht gelesen werden.");
  return response.parsed_output as z.infer<S>;
}

async function logRequest(input: { kind: AiKind; campaignId: string; userId: string }, inputTokens: number, outputTokens: number, model: string) {
  await getDb().insert(schema.aiRequests).values({ campaignId: input.campaignId, userId: input.userId, kind: input.kind, model, inputTokens, outputTokens });
}
