"use client";

import { useState, useTransition } from "react";
import { generateDraft } from "@/app/actions/campaignDraft";
import { LENGTHS, MOODS } from "@/lib/campaignDraft";

// Eckdaten für den Kampagnen-Entwurf. onSubmit statt action, damit die Eingaben bei einem Fehler stehen bleiben.
export function DraftForm() {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(undefined);
        start(async () => {
          const result = await generateDraft(fd);
          if (result?.error) setError(result.error);
        });
      }}
    >
      <label className="field">
        <span>Deine Idee</span>
        <textarea className="input" name="idea" required minLength={10} maxLength={1000} placeholder="z. B. Ein Fischerdorf, in dem seit einer Woche die Glocke schweigt – und niemand darüber reden will." />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">
          <span>Stimmung</span>
          <select className="input" name="mood">
            {MOODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Länge</span>
          <select className="input" name="length" defaultValue="medium">
            {Object.entries(LENGTHS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Anzahl Spieler</span>
          <input className="input" type="number" name="players" min={1} max={8} defaultValue={4} required />
        </label>
        <label className="field">
          <span>Stufe der Charaktere</span>
          <input className="input" type="number" name="level" min={1} max={5} defaultValue={1} required />
        </label>
      </div>
      <label className="field">
        <span>Was soll nicht vorkommen? (optional)</span>
        <input className="input" name="avoid" maxLength={500} placeholder="z. B. Spinnen, Gewalt gegen Kinder" />
      </label>
      <label className="check items-start">
        <input type="checkbox" name="consent" required className="mt-0.5" />
        <span className="text-sm">
          Ich bin einverstanden, dass diese Angaben und der Entwurf an den KI-Dienst Mammouth AI (Paris) und das Sprachmodell Claude von Anthropic (USA) gehen.
        </span>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Die KI entwirft deine Kampagne …" : "✨ Entwurf erstellen"}
      </button>
      {pending && (
        <p className="hint text-center text-sm" role="status">
          Das kann ein bis zwei Minuten dauern. Bitte lass die Seite offen.
        </p>
      )}
    </form>
  );
}
