"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Hält eine Live-Verbindung zum Server und lädt die Seite neu, sobald sich in der Kampagne etwas ändert.
// Fällt die Verbindung aus, lädt die Seite ersatzweise in großem Abstand neu.
export function LiveRefresh({ campaignId, streamToken, fallbackMs = 60_000 }: { campaignId?: string; streamToken?: string; fallbackMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const query = campaignId ? `kampagne=${encodeURIComponent(campaignId)}` : `stream=${encodeURIComponent(streamToken ?? "")}`;
    let source: EventSource | null = null;
    let connected = false;

    const open = () => {
      source = new EventSource(`/api/live?${query}`);
      source.addEventListener("open", () => {
        // Nach einer Unterbrechung einmal nachladen – es könnte etwas verpasst worden sein
        if (connected) router.refresh();
        connected = true;
      });
      source.addEventListener("refresh", () => router.refresh());
    };
    open();

    // Notlösung, falls die Live-Verbindung blockiert wird
    const poll = setInterval(() => {
      if (document.visibilityState === "visible" && source?.readyState !== EventSource.OPEN) router.refresh();
    }, fallbackMs);
    // Beim Zurückkehren in den Tab (z. B. am Handy) sofort aktualisieren
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      source?.close();
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [campaignId, streamToken, fallbackMs, router]);

  return null;
}
