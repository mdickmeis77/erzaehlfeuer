import { saveMemoryEntry } from "@/app/actions/ai";
import { MEMORY_KINDS, MEMORY_KIND_LABEL } from "@/lib/aiPrompts";

type Entry = { id: string; kind: string; name: string; description: string; visibility: "all" | "gm"; status: "draft" | "published" };

// Bearbeiten oder Anlegen eines Gedächtnis-Eintrags (nur Spielleitung)
export function MemoryEntryForm({ campaignId, entry }: { campaignId: string; entry?: Entry }) {
  const isNew = !entry;
  return (
    <form action={saveMemoryEntry.bind(null, campaignId, entry?.id ?? "neu")} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
        <select className="input" name="kind" defaultValue={entry?.kind ?? "person"} aria-label="Art">
          {MEMORY_KINDS.map((k) => (
            <option key={k} value={k}>
              {MEMORY_KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <input className="input" name="name" required minLength={2} maxLength={80} defaultValue={entry?.name} placeholder="Name" aria-label="Name" />
      </div>
      <textarea className="input !min-h-20" name="description" maxLength={1000} defaultValue={entry?.description} placeholder="Was weiß man darüber?" aria-label="Beschreibung" />
      <div className="flex flex-wrap items-center gap-2">
        <select className="input !w-auto" name="visibility" defaultValue={entry?.visibility ?? "all"} aria-label="Sichtbarkeit">
          <option value="all">Spielerwissen</option>
          <option value="gm">Nur Spielleitung</option>
        </select>
        <button className="btn btn-primary" name="op" value="publish">
          {isNew ? "Anlegen" : entry.status === "draft" ? "Freigeben" : "Speichern"}
        </button>
        {!isNew && entry.status === "draft" && (
          <button className="btn" name="op" value="draft">
            Als Entwurf speichern
          </button>
        )}
        {!isNew && (
          <button className="btn btn-quiet ml-auto" name="op" value="delete" formNoValidate>
            Löschen
          </button>
        )}
      </div>
    </form>
  );
}
