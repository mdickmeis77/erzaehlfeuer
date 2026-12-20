import Link from "next/link";
import { extractMemory, generateSummary, saveSummary } from "@/app/actions/ai";
import { AiButton } from "./AiButton";

type Summary = { body: string; status: "draft" | "published" } | null;

// „Was bisher geschah“ einer Szene: freigegeben für alle sichtbar; die Spielleitung erstellt, bearbeitet und gibt frei
export function SceneSummary({ campaignId, sceneId, summary, gm, aiEnabled }: { campaignId: string; sceneId: string; summary: Summary; gm: boolean; aiEnabled: boolean }) {
  if (!gm) {
    if (summary?.status !== "published" || !summary.body) return null;
    return (
      <section className="card mt-4" aria-label="Was bisher geschah">
        <p className="eyebrow mb-1">Was bisher geschah</p>
        <p className="whitespace-pre-line text-muted">{summary.body}</p>
      </section>
    );
  }

  return (
    <section className="card mt-4 space-y-3" aria-label="Was bisher geschah">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="eyebrow">Was bisher geschah</p>
        {summary && <span className={summary.status === "published" ? "badge" : "badge badge-ember"}>{summary.status === "published" ? "freigegeben" : "Entwurf – nur du siehst ihn"}</span>}
      </div>

      {summary ? (
        <form action={saveSummary.bind(null, campaignId, sceneId)} className="space-y-2">
          <textarea className="input min-h-28" name="body" defaultValue={summary.body} maxLength={4000} aria-label="Zusammenfassung" />
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-primary" name="op" value="publish">
              {summary.status === "published" ? "Speichern" : "Freigeben"}
            </button>
            {summary.status === "draft" && (
              <button className="btn" name="op" value="draft">
                Entwurf speichern
              </button>
            )}
            <label className="check text-sm">
              <input type="checkbox" name="toStream" /> auch im Stream zeigen
            </label>
            <button className="btn btn-quiet ml-auto" name="op" value="delete">
              Löschen
            </button>
          </div>
        </form>
      ) : (
        <p className="hint">Noch keine Zusammenfassung für diese Szene.</p>
      )}

      {aiEnabled ? (
        <div className="flex flex-wrap gap-3 border-t border-line pt-3">
          <AiButton
            action={generateSummary.bind(null, campaignId, sceneId)}
            label={summary ? "Neu zusammenfassen" : "Zusammenfassung erstellen"}
            pendingLabel="KI fasst zusammen …"
            doneText="Entwurf erstellt – bitte prüfen und freigeben."
          />
          <AiButton action={extractMemory.bind(null, campaignId, sceneId)} label="Gedächtnis-Einträge vorschlagen" pendingLabel="KI liest die Szene …" doneText="Vorschläge liegen im Gedächtnis zur Prüfung bereit." />
          <p className="hint w-full text-xs">
            Die Zusammenfassung entsteht nur aus Spielerwissen. Vorschläge fürs <Link className="link" href={`/kampagnen/${campaignId}/gedaechtnis`}>Gedächtnis</Link> nutzen
            auch deine Notizen und markieren Geheimes als „Nur Spielleitung“.
          </p>
        </div>
      ) : (
        <p className="hint text-xs">
          KI-Hilfe für Zusammenfassungen und Gedächtnis kannst du im <Link className="link" href={`/kampagnen/${campaignId}/gedaechtnis`}>Gedächtnis</Link> einschalten.
        </p>
      )}
    </section>
  );
}
