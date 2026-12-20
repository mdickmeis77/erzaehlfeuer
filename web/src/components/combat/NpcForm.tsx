"use client";

import { useActionState, useEffect, useRef } from "react";
import { addNpcs, type AddNpcState } from "@/app/actions/combat";
import { ZONES } from "@/rules/conditions";

export function NpcForm({ campaignId, sceneId }: { campaignId: string; sceneId: string }) {
  const [state, action, pending] = useActionState<AddNpcState, FormData>(addNpcs.bind(null, campaignId, sceneId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.addedAt) ref.current?.reset();
  }, [state?.addedAt]);

  return (
    <form ref={ref} action={action} className="grid gap-2 sm:grid-cols-6">
      <label className="field sm:col-span-2">
        <span>Name</span>
        <input className="input" name="name" required maxLength={40} placeholder="z. B. Goblin" />
      </label>
      <label className="field">
        <span>Anzahl</span>
        <input className="input" name="count" type="number" min={1} max={12} defaultValue={1} />
      </label>
      <label className="field">
        <span>TP</span>
        <input className="input" name="hp" placeholder="7 oder 2W6" defaultValue="7" />
      </label>
      <label className="field">
        <span>RK</span>
        <input className="input" name="ac" type="number" min={0} max={40} defaultValue={13} />
      </label>
      <label className="field">
        <span>Init.-Bonus</span>
        <input className="input" name="initBonus" type="number" min={-10} max={20} defaultValue={2} />
      </label>
      <label className="field sm:col-span-2">
        <span>Zone</span>
        <select className="input" name="zone" defaultValue="near">
          {ZONES.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
      </label>
      <label className="check sm:col-span-2 sm:self-end sm:pb-3">
        <input type="checkbox" name="hidden" /> Verdeckt (z. B. Hinterhalt)
      </label>
      <button className="btn btn-primary sm:col-span-2 sm:self-end" disabled={pending}>
        {pending ? "Füge hinzu …" : "Gegner hinzufügen"}
      </button>
      {state?.error && <p className="error sm:col-span-6">{state.error}</p>}
      <p className="hint sm:col-span-6">Bei TP als Würfel (z. B. 2W6+2) wird für jeden Gegner einzeln gewürfelt.</p>
    </form>
  );
}
