import {
  adjustHp,
  endCombat,
  moveZone,
  nextTurn,
  revealAll,
  rollInitiative,
  setCombatantFlag,
  setInitiative,
  syncCharacters,
  toggleCondition,
} from "@/app/actions/combat";
import type { EncounterView } from "@/lib/combat";
import { HP_STAGE_LABEL, type CombatantView } from "@/lib/combatRules";
import { CONDITIONS, CONDITION_BY_ID, ZONES } from "@/rules/conditions";
import { NpcForm } from "./NpcForm";

function HpLine({ c }: { c: CombatantView }) {
  if (c.hp) {
    const pct = c.hp.max > 0 ? Math.max(0, Math.min(100, Math.round((c.hp.current / c.hp.max) * 100))) : 0;
    return (
      <div>
        <div className="flex justify-between text-xs">
          <span className="text-muted">TP</span>
          <span className="font-semibold">
            {c.hp.current}/{c.hp.max}
          </span>
        </div>
        <div className="hp-bar mt-0.5 !h-1.5">
          <div style={{ width: `${pct}%`, background: pct <= 25 ? "var(--danger)" : undefined }} />
        </div>
      </div>
    );
  }
  return <p className={`text-xs ${c.stage === "schwer verletzt" || c.stage === "am Boden" ? "error" : "text-muted"}`}>{HP_STAGE_LABEL[c.stage]}</p>;
}

function Card({ c, current, gm, campaignId, sceneId }: { c: CombatantView; current: boolean; gm: boolean; campaignId: string; sceneId: string }) {
  const zoneIndex = ZONES.findIndex((z) => z.id === c.zone);
  return (
    <li className={`cb-card ${current ? "cb-current" : ""} ${c.defeated ? "cb-defeated" : ""} ${c.mine ? "cb-mine" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{c.name}</p>
          <p className="hint text-xs">
            {c.kind === "npc" ? "Gegner" : "Charakter"}
            {c.ac !== null && ` · RK ${c.ac}`}
            {c.hidden && " · verdeckt"}
          </p>
        </div>
        <span className="cb-init" title="Initiative">
          {c.initiative ?? "–"}
        </span>
      </div>
      <div className="mt-2">
        <HpLine c={c} />
      </div>
      {c.conditions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {c.conditions.map((id) => (
            <span key={id} className="badge" title={CONDITION_BY_ID[id]?.summary}>
              {CONDITION_BY_ID[id]?.name ?? id}
            </span>
          ))}
        </div>
      )}

      {gm && (
        <details className="mt-2">
          <summary className="hint cursor-pointer text-xs">Bearbeiten</summary>
          <div className="mt-2 space-y-2">
            <div className="flex gap-1">
              <form action={moveZone.bind(null, campaignId, sceneId, c.id, ZONES[Math.max(0, zoneIndex - 1)].id)}>
                <button className="btn !px-2 !py-1 text-xs" disabled={zoneIndex === 0} aria-label="Eine Zone nach links">
                  ←
                </button>
              </form>
              <form action={moveZone.bind(null, campaignId, sceneId, c.id, ZONES[Math.min(ZONES.length - 1, zoneIndex + 1)].id)}>
                <button className="btn !px-2 !py-1 text-xs" disabled={zoneIndex === ZONES.length - 1} aria-label="Eine Zone nach rechts">
                  →
                </button>
              </form>
              <form action={setInitiative.bind(null, campaignId, sceneId, c.id)} className="ml-auto flex gap-1">
                <input className="input !w-14 !px-1 !py-1 text-xs" name="initiative" type="number" defaultValue={c.initiative ?? ""} aria-label="Initiative" />
                <button className="btn !px-2 !py-1 text-xs">Init.</button>
              </form>
            </div>
            <form action={adjustHp.bind(null, campaignId, sceneId, c.id)} className="flex gap-1">
              <input className="input !w-16 !px-1 !py-1 text-xs" name="amount" type="number" min={0} max={999} defaultValue={1} aria-label="Trefferpunkte" />
              <button className="btn !px-2 !py-1 text-xs" name="op" value="damage">
                Schaden
              </button>
              <button className="btn !px-2 !py-1 text-xs" name="op" value="heal">
                Heilen
              </button>
            </form>
            <div className="flex flex-wrap gap-1">
              {CONDITIONS.map((cond) => (
                <form key={cond.id} action={toggleCondition.bind(null, campaignId, sceneId, c.id, cond.id)}>
                  <button className="chip !px-2 !py-0.5 text-xs" aria-pressed={c.conditions.includes(cond.id)} title={cond.summary}>
                    {cond.name}
                  </button>
                </form>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {c.hidden && (
                <form action={setCombatantFlag.bind(null, campaignId, sceneId, c.id, "reveal")}>
                  <button className="btn !px-2 !py-1 text-xs">Aufdecken</button>
                </form>
              )}
              <form action={setCombatantFlag.bind(null, campaignId, sceneId, c.id, "defeated")}>
                <button className="btn !px-2 !py-1 text-xs">{c.defeated ? "Wieder im Kampf" : "Besiegt"}</button>
              </form>
              <form action={setCombatantFlag.bind(null, campaignId, sceneId, c.id, "remove")}>
                <button className="btn btn-quiet !px-2 !py-1 text-xs">Entfernen</button>
              </form>
            </div>
          </div>
        </details>
      )}
    </li>
  );
}

// Die Kampfbühne: Initiative-Leiste oben, darunter drei Zonen statt eines Rasters
export function CombatStage({ view, gm, campaignId, sceneId }: { view: EncounterView; gm: boolean; campaignId: string; sceneId: string }) {
  const current = view.combatants.find((c) => c.id === view.currentId);
  const missingInit = view.combatants.some((c) => c.initiative === null);
  const hiddenCount = view.combatants.filter((c) => c.hidden).length;

  return (
    <section className="cb-stage mt-4" aria-label="Kampf">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="h2 mb-0">
          ⚔️ Kampf {view.started && <span className="text-muted">· Runde {view.round}</span>}
        </h2>
        {current && (
          <p>
            Am Zug: <span className="font-semibold text-ember">{current.name}</span>
            {current.mine && <span className="badge badge-ember ml-2">Du bist dran!</span>}
          </p>
        )}
      </div>

      {view.started && (
        <ol className="cb-order mt-3" aria-label="Initiative-Reihenfolge">
          {view.combatants.map((c) => (
            <li key={c.id} className={`${c.id === view.currentId ? "cb-order-current" : ""} ${c.defeated ? "cb-defeated" : ""}`}>
              <span className="cb-order-init">{c.initiative ?? "–"}</span> {c.name}
            </li>
          ))}
        </ol>
      )}
      {!view.started && <p className="hint mt-2">{gm ? "Würfle die Initiative, um zu beginnen." : "Gleich geht es los – würfle deine Initiative über deinen Charakter."}</p>}

      <div className="cb-zones mt-3">
        {ZONES.map((z) => (
          <div key={z.id} className="cb-zone">
            <p className="cb-zone-title">
              {z.name} <span className="hint text-xs">{z.hint}</span>
            </p>
            <ul className="space-y-2">
              {view.combatants
                .filter((c) => c.zone === z.id)
                .map((c) => (
                  <Card key={c.id} c={c} current={c.id === view.currentId} gm={gm} campaignId={campaignId} sceneId={sceneId} />
                ))}
            </ul>
          </div>
        ))}
      </div>

      {gm && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            {missingInit && (
              <form action={rollInitiative.bind(null, campaignId, sceneId)}>
                <button className="btn btn-primary">Initiative würfeln{view.started ? " (fehlende)" : ""}</button>
              </form>
            )}
            {view.started && (
              <form action={nextTurn.bind(null, campaignId, sceneId)}>
                <button className="btn btn-primary">Nächster Zug →</button>
              </form>
            )}
            {hiddenCount > 0 && (
              <form action={revealAll.bind(null, campaignId, sceneId)}>
                <button className="btn">Alle verdeckten aufdecken ({hiddenCount})</button>
              </form>
            )}
            <form action={syncCharacters.bind(null, campaignId, sceneId)}>
              <button className="btn btn-quiet">Fehlende Charaktere holen</button>
            </form>
            <form action={endCombat.bind(null, campaignId, sceneId)} className="ml-auto">
              <button className="btn btn-quiet">Kampf beenden</button>
            </form>
          </div>
          <details className="card !p-3">
            <summary className="cursor-pointer font-semibold">Gegner hinzufügen</summary>
            <div className="mt-3">
              <NpcForm campaignId={campaignId} sceneId={sceneId} />
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
