// Regeln der Kampfbühne (ohne Datenbank, damit sie testbar sind)

import type { ZoneId } from "@/rules/conditions";

export type CombatantLike = {
  id: string;
  kind: "character" | "npc";
  name: string;
  initiative: number | null;
  initBonus: number;
  tiebreak: number;
  hidden: boolean;
  defeated: boolean;
  zone: ZoneId;
  conditions: string[];
  hpCurrent: number;
  hpMax: number;
  ac: number | null;
  characterId: string | null;
  ownerId: string | null;
};

// Reihenfolge: höhere Initiative zuerst; bei Gleichstand höherer Bonus, dann fester Zufallswert. Ohne Initiative ans Ende.
export function turnOrder<T extends Pick<CombatantLike, "initiative" | "initBonus" | "tiebreak">>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.initiative === null && b.initiative === null) return b.tiebreak - a.tiebreak;
    if (a.initiative === null) return 1;
    if (b.initiative === null) return -1;
    return b.initiative - a.initiative || b.initBonus - a.initBonus || b.tiebreak - a.tiebreak;
  });
}

// Nächster Zug: überspringt Besiegte; nach dem Letzten beginnt die nächste Runde
export function advanceTurn(order: Pick<CombatantLike, "defeated">[], turnIndex: number, round: number): { turnIndex: number; round: number } {
  if (order.length === 0) return { turnIndex: 0, round };
  if (order.every((c) => c.defeated)) return { turnIndex, round };
  let i = turnIndex;
  let r = round;
  do {
    i += 1;
    if (i >= order.length) {
      i = 0;
      r += 1;
    }
  } while (order[i].defeated);
  return { turnIndex: i, round: r };
}

export type HpStage = "unverletzt" | "verletzt" | "schwer verletzt" | "am Boden";
export const HP_STAGE_LABEL: Record<HpStage, string> = {
  unverletzt: "Unverletzt",
  verletzt: "Verletzt",
  "schwer verletzt": "Schwer verletzt",
  "am Boden": "Am Boden",
};

// Für Spieler und Zuschauer zeigen NSC keine genauen Trefferpunkte, nur eine Stufe
export function hpStage(current: number, max: number): HpStage {
  if (current <= 0) return "am Boden";
  if (current >= max) return "unverletzt";
  return current > max / 2 ? "verletzt" : "schwer verletzt";
}

export type CombatantView = {
  id: string;
  kind: "character" | "npc";
  name: string;
  initiative: number | null;
  zone: ZoneId;
  conditions: string[];
  defeated: boolean;
  hidden: boolean;
  // Genaue Werte nur, wenn der Betrachter sie sehen darf
  hp: { current: number; max: number } | null;
  stage: HpStage;
  ac: number | null;
  characterId: string | null;
  mine: boolean;
};

// Was ein Betrachter von einem Teilnehmer sieht. Verdeckte NSC sehen nur Spielleitungen.
export function presentCombatants(list: CombatantLike[], viewer: { gm: boolean; userId: string | null }): CombatantView[] {
  return list
    .filter((c) => viewer.gm || !c.hidden)
    .map((c) => {
      const exact = viewer.gm || c.kind === "character";
      return {
        id: c.id,
        kind: c.kind,
        name: c.name,
        initiative: c.initiative,
        zone: c.zone,
        conditions: c.conditions,
        defeated: c.defeated,
        hidden: c.hidden,
        hp: exact ? { current: c.hpCurrent, max: c.hpMax } : null,
        stage: hpStage(c.hpCurrent, c.hpMax),
        ac: viewer.gm ? c.ac : null,
        characterId: c.characterId,
        mine: Boolean(viewer.userId && c.ownerId === viewer.userId),
      };
    });
}

// Wer ist laut Reihenfolge dran? (Index bezieht sich auf die volle Reihenfolge inkl. verdeckter NSC)
export function currentTurnId(order: { id: string }[], turnIndex: number): string | null {
  return order[turnIndex]?.id ?? null;
}

// Namen für mehrere gleiche NSC: "Goblin 1", "Goblin 2" …
export function numberedNames(base: string, count: number, existing: string[]): string[] {
  if (count <= 1 && !existing.includes(base)) return [base];
  const names: string[] = [];
  let n = 1;
  while (names.length < count) {
    const candidate = `${base} ${n}`;
    if (!existing.includes(candidate)) names.push(candidate);
    n += 1;
  }
  return names;
}
