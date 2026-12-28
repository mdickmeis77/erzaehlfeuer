"use client";

import { useState, useTransition, type ReactNode } from "react";
import { acceptDraft, deleteDraft, regeneratePart, saveDraft, type DraftResult } from "@/app/actions/campaignDraft";
import { LIMITS, PARTS, type DraftContent, type DraftEntry, type DraftPart } from "@/lib/campaignDraft";

type ListPart = "persons" | "places" | "threads";

function Area({ label, value, onChange, max, secret, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; max: number; secret?: boolean; rows?: number }) {
  return (
    <label className="field">
      <span>
        {label} {secret && <span className="badge badge-ember ml-1">Nur Spielleitung</span>}
      </span>
      <textarea className="input !min-h-0" rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

// Entwurf prüfen und ändern. Erst „Kampagne anlegen“ macht daraus eine Kampagne.
export function DraftEditor({ draftId, initial }: { draftId: string; initial: DraftContent }) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<DraftPart | "save" | "accept" | "delete" | null>(null);
  const [error, setError] = useState<{ at: DraftPart | "end"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const change = (patch: Partial<DraftContent>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
  };

  const run = (what: NonNullable<typeof busy>, at: DraftPart | "end", action: () => Promise<DraftResult | void>) => {
    setBusy(what);
    setError(null);
    start(async () => {
      try {
        const result = await action();
        if (result && "error" in result) setError({ at, text: result.error });
        else if (result) {
          setDraft(result.content);
          setDirty(false);
        }
      } finally {
        setBusy(null);
      }
    });
  };

  const errorAt = (at: DraftPart | "end") =>
    error?.at === at && (
      <p className="error" role="alert">
        {error.text}
      </p>
    );

  const section = (part: DraftPart, children: ReactNode) => (
    <section className="card space-y-4" aria-label={PARTS[part].label}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2 mb-0">{PARTS[part].label}</h2>
        <button type="button" className="btn btn-quiet" onClick={() => run(part, part, () => regeneratePart(draftId, part, draft))}>
          ✨ {busy === part ? "Einen Moment …" : "Neu vorschlagen"}
        </button>
      </div>
      {errorAt(part)}
      {children}
    </section>
  );

  const list = (part: ListPart, addLabel: string) => {
    const items = draft[part];
    const set = (next: DraftEntry[]) => change({ [part]: next });
    const edit = (i: number, patch: Partial<DraftEntry>) => set(items.map((e, j) => (j === i ? { ...e, ...patch } : e)));
    return section(
      part,
      <>
        <ul className="space-y-4">
          {items.map((e, i) => (
            <li key={i} className="space-y-3 rounded-xl border border-line p-3">
              <div className="flex flex-wrap gap-2">
                <input className="input min-w-40 flex-1" value={e.name} maxLength={LIMITS.name} placeholder="Name" aria-label="Name" onChange={(ev) => edit(i, { name: ev.target.value })} />
                <select className="input sm:!w-auto" value={e.visibility} aria-label={`Wer kennt „${e.name}“?`} onChange={(ev) => edit(i, { visibility: ev.target.value === "all" ? "all" : "gm" })}>
                  <option value="all">Spieler kennen es von Anfang an</option>
                  <option value="gm">Vorerst nur Spielleitung</option>
                </select>
                <button type="button" className="btn btn-quiet" aria-label={`„${e.name}“ streichen`} onClick={() => set(items.filter((_, j) => j !== i))}>
                  Streichen
                </button>
              </div>
              <Area label="Beschreibung" value={e.description} max={LIMITS.text} onChange={(v) => edit(i, { description: v })} />
              <Area label="Geheimnis" value={e.secret} max={LIMITS.text} secret rows={2} onChange={(v) => edit(i, { secret: v })} />
            </li>
          ))}
        </ul>
        <button type="button" className="btn" onClick={() => set([...items, { name: "", description: "", secret: "", visibility: "gm" }])}>
          {addLabel}
        </button>
      </>,
    );
  };

  const setScene = (i: number, patch: Partial<DraftContent["scenes"][number]>) => change({ scenes: draft.scenes.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  return (
    // Während die KI oder das Speichern läuft, ist alles gesperrt – so geht keine Änderung verloren
    <fieldset disabled={pending} className="min-w-0 space-y-6">
      {section(
        "basics",
        <>
          <label className="field">
            <span>Name der Kampagne</span>
            <input className="input" value={draft.title} maxLength={LIMITS.title} onChange={(e) => change({ title: e.target.value })} />
          </label>
          <Area label="Beschreibung für die Spieler" value={draft.description} max={LIMITS.description} rows={5} onChange={(v) => change({ description: v })} />
        </>,
      )}
      {section("background", <Area label="Was wirklich los ist" value={draft.background} max={LIMITS.background} secret rows={7} onChange={(v) => change({ background: v })} />)}
      {list("persons", "Person hinzufügen")}
      {list("places", "Ort hinzufügen")}
      {list("threads", "Handlungsfaden hinzufügen")}
      {section(
        "scenes",
        <>
          <p className="hint">Die erste Szene ist für alle offen und beginnt mit dem Einstiegstext. Die weiteren siehst zunächst nur du, bis du sie öffnest.</p>
          <Area label="Einstiegstext der ersten Szene" value={draft.opening} max={LIMITS.opening} rows={7} onChange={(v) => change({ opening: v })} />
          <ul className="space-y-4">
            {draft.scenes.map((s, i) => (
              <li key={i} className="space-y-3 rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={i === 0 ? "badge badge-ember" : "badge"}>{i === 0 ? "Offen für alle" : "Vorbereitet"}</span>
                  <input className="input min-w-40 flex-1" value={s.title} maxLength={LIMITS.sceneTitle} aria-label={`Titel der Szene ${i + 1}`} onChange={(e) => setScene(i, { title: e.target.value })} />
                  <button type="button" className="btn btn-quiet" aria-label={`Szene „${s.title}“ streichen`} onClick={() => change({ scenes: draft.scenes.filter((_, j) => j !== i) })}>
                    Streichen
                  </button>
                </div>
                <Area label="Beschreibung für die Spieler" value={s.description} max={LIMITS.sceneText} onChange={(v) => setScene(i, { description: v })} />
                <Area label="Notizen" value={s.gmNotes} max={LIMITS.sceneText} secret rows={5} onChange={(v) => setScene(i, { gmNotes: v })} />
              </li>
            ))}
          </ul>
        </>,
      )}

      <div className="card space-y-3">
        <p className="text-muted">Alles geprüft? Personen, Orte und Fäden kommen ins Gedächtnis, Geheimes sieht dort nur die Spielleitung. Spieler lädst du danach selbst ein.</p>
        {errorAt("end")}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary" onClick={() => run("accept", "end", () => acceptDraft(draftId, draft))}>
            {busy === "accept" ? "Wird angelegt …" : "Kampagne anlegen"}
          </button>
          <button type="button" className="btn" onClick={() => run("save", "end", () => saveDraft(draftId, draft))}>
            {busy === "save" ? "Speichert …" : "Entwurf speichern"}
          </button>
          <span className="hint text-sm" role="status">
            {dirty ? "Nicht gespeicherte Änderungen" : "Gespeichert"}
          </span>
          <button
            type="button"
            className="btn btn-quiet ml-auto"
            onClick={() => {
              if (window.confirm("Diesen Entwurf endgültig löschen?")) run("delete", "end", () => deleteDraft(draftId));
            }}
          >
            Entwurf löschen
          </button>
        </div>
      </div>
    </fieldset>
  );
}
