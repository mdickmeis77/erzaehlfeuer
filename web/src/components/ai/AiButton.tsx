"use client";

import { useActionState } from "react";
import type { AiState } from "@/app/actions/ai";

// Knopf für einen KI-Aufruf (Zusammenfassung erstellen, Gedächtnis vorschlagen …) mit Lade- und Fehleranzeige
export function AiButton({ action, label, pendingLabel, doneText }: { action: (state: AiState) => Promise<AiState>; label: string; pendingLabel: string; doneText?: string }) {
  const [state, run, pending] = useActionState<AiState, FormData>((s) => action(s), undefined);
  return (
    <form action={run} className="inline-flex flex-col gap-1">
      <button className="btn" disabled={pending}>
        ✨ {pending ? pendingLabel : label}
      </button>
      {state?.error && (
        <span className="error text-sm" role="alert">
          {state.error}
        </span>
      )}
      {state?.doneAt && !state.error && doneText && <span className="hint text-sm">{doneText}</span>}
    </form>
  );
}
