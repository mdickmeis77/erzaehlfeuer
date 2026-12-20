import "server-only";
import { EventEmitter } from "node:events";

// Echtzeit innerhalb eines Server-Prozesses: Jede Änderung meldet "in Kampagne X hat sich etwas getan".
// Offene Seiten (Szene, Kampagne, Bogen, Stream) hören über /api/live mit und laden dann neu.
// Erzählfeuer läuft in genau einem Container – dafür reicht ein Ereignis-Verteiler im Speicher.
// Läuft die App später auf mehreren Servern, kommt hier PostgreSQL LISTEN/NOTIFY hinein.

type Bus = EventEmitter;
const g = globalThis as unknown as { __erzaehlfeuerBus?: Bus };
function bus(): Bus {
  if (!g.__erzaehlfeuerBus) {
    g.__erzaehlfeuerBus = new EventEmitter();
    // Viele offene Seiten gleichzeitig sind normal
    g.__erzaehlfeuerBus.setMaxListeners(0);
  }
  return g.__erzaehlfeuerBus;
}

const topic = (campaignId: string) => `campaign:${campaignId}`;

// Meldet eine Änderung in einer Kampagne. Inhalte werden bewusst nicht mitgeschickt:
// Jede Seite lädt neu und sieht dabei nur, was sie sehen darf.
export function publishCampaign(campaignId: string) {
  bus().emit(topic(campaignId), Date.now());
}

export function subscribeCampaign(campaignId: string, listener: (at: number) => void): () => void {
  bus().on(topic(campaignId), listener);
  return () => bus().off(topic(campaignId), listener);
}
