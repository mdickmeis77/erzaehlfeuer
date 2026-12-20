"use client";

import { useActionState } from "react";
import { askMemory, type AskState } from "@/app/actions/ai";

// „Frag das Gedächtnis“ – Antworten nur aus dem Wissen, das der Fragende sehen darf
export function AskForm({ campaignId, limitHint }: { campaignId: string; limitHint: string }) {
  const [state, action, pending] = useActionState<AskState, FormData>(askMemory.bind(null, campaignId), undefined);
  return (
    <div className="card space-y-3">
      <h2 className="h2 mb-0">Frag das Gedächtnis</h2>
      <form action={action} className="flex flex-col gap-2 sm:flex-row">
        <input className="input flex-1" name="question" maxLength={500} required placeholder="z. B. Wie hieß der Wirt im Hafen?" defaultValue={state?.question} aria-label="Frage" />
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Denke nach …" : "Fragen"}
        </button>
      </form>
      <p className="hint text-xs">{limitHint}</p>
      {state?.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      {state?.answer && (
        <div className="post">
          <p className="whitespace-pre-line">{state.answer}</p>
          {state.sources && state.sources.length > 0 && <p className="hint mt-2 text-xs">Quellen: {state.sources.join(", ")}</p>}
        </div>
      )}
    </div>
  );
}
