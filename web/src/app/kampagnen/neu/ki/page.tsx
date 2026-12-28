import Link from "next/link";
import { DraftForm } from "@/components/ai/DraftForm";
import { DRAFT_LIMITS, aiConfigured, aiFake } from "@/lib/ai";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Kampagne mit KI entwerfen · Erzählfeuer" };

export default async function NewDraftPage() {
  await requireUser("/kampagnen/neu/ki");
  return (
    <main className="page max-w-2xl">
      <Link href="/kampagnen/neu" className="hint">
        ← Neue Kampagne
      </Link>
      <h1 className="h1 mt-2">Mit KI entwerfen</h1>
      <p className="mb-6 text-muted">
        Du gibst die Richtung vor, die KI macht einen Vorschlag: Hintergrund, Personen, Orte, Handlungsfäden und drei Startszenen. Danach prüfst und änderst du
        alles. Erst mit deinem Klick entsteht daraus eine Kampagne.
      </p>
      {aiFake() && <p className="hint mb-3">Testmodus: Die KI liefert Beispieltexte, es entstehen keine Kosten.</p>}
      {aiConfigured() ? <DraftForm /> : <p className="card error">Die KI ist auf diesem Server noch nicht eingerichtet.</p>}
      <p className="hint mt-3 text-sm">Bis zu {DRAFT_LIMITS["campaign-draft"].user} Entwürfe pro Tag.</p>
    </main>
  );
}
