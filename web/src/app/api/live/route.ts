import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getMembership, isUuid } from "@/lib/campaign";
import { subscribeCampaign } from "@/lib/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Live-Verbindung (Server-Sent Events): meldet "neu laden", sobald sich in der Kampagne etwas ändert.
// Zugang: Mitglied der Kampagne (?kampagne=…) oder gültiger Stream-Link (?stream=…).
export async function GET(request: Request) {
  const url = new URL(request.url);
  const campaignParam = url.searchParams.get("kampagne") ?? "";
  const streamToken = url.searchParams.get("stream") ?? "";

  let campaignId: string | null = null;
  if (campaignParam && isUuid(campaignParam)) {
    const user = await getCurrentUser();
    if (user && (await getMembership(campaignParam, user.id))) campaignId = campaignParam;
  } else if (/^[A-Za-z0-9_-]{20,64}$/.test(streamToken)) {
    const [c] = await getDb().select({ id: schema.campaigns.id }).from(schema.campaigns).where(eq(schema.campaigns.streamToken, streamToken));
    campaignId = c?.id ?? null;
  }
  if (!campaignId) return new Response("Nicht erlaubt", { status: 403 });

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          cleanup();
        }
      };
      send("retry: 3000\n\n");
      // Mehrere Änderungen kurz hintereinander zu einem Signal bündeln
      let timer: ReturnType<typeof setTimeout> | null = null;
      const unsubscribe = subscribeCampaign(campaignId!, () => {
        if (timer) return;
        timer = setTimeout(() => {
          timer = null;
          send(`event: refresh\ndata: ${Date.now()}\n\n`);
        }, 250);
      });
      // Herzschlag, damit Proxys die Verbindung nicht schließen
      const heartbeat = setInterval(() => send(": ping\n\n"), 25_000);
      cleanup = () => {
        unsubscribe();
        clearInterval(heartbeat);
        if (timer) clearTimeout(timer);
        try {
          controller.close();
        } catch {
          // schon geschlossen
        }
      };
      request.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
