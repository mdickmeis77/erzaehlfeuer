import { describe, expect, it } from "vitest";
import { advanceTurn, hpStage, numberedNames, presentCombatants, turnOrder, type CombatantLike } from "./combatRules";

const c = (id: string, over: Partial<CombatantLike> = {}): CombatantLike => ({
  id,
  kind: "npc",
  name: id,
  initiative: 10,
  initBonus: 0,
  tiebreak: 0,
  hidden: false,
  defeated: false,
  zone: "melee",
  conditions: [],
  hpCurrent: 10,
  hpMax: 10,
  ac: 12,
  characterId: null,
  ownerId: null,
  ...over,
});

describe("Kampf: Reihenfolge", () => {
  it("sortiert nach Initiative, dann Bonus, ohne Wert ans Ende", () => {
    const order = turnOrder([c("a", { initiative: 12 }), c("b", { initiative: null }), c("c", { initiative: 15 }), c("d", { initiative: 12, initBonus: 3 })]);
    expect(order.map((x) => x.id)).toEqual(["c", "d", "a", "b"]);
  });

  it("springt zum nächsten Lebenden und zählt Runden", () => {
    const order = [c("a"), c("b", { defeated: true }), c("c")];
    expect(advanceTurn(order, 0, 1)).toEqual({ turnIndex: 2, round: 1 });
    expect(advanceTurn(order, 2, 1)).toEqual({ turnIndex: 0, round: 2 });
  });

  it("bleibt stehen, wenn alle besiegt sind", () => {
    expect(advanceTurn([c("a", { defeated: true })], 0, 3)).toEqual({ turnIndex: 0, round: 3 });
  });
});

describe("Kampf: Sichtbarkeit", () => {
  it("zeigt NSC-Trefferpunkte nur der Spielleitung genau", () => {
    const list = [c("goblin", { hpCurrent: 3, hpMax: 7 }), c("mira", { kind: "character", hpCurrent: 5, hpMax: 9, ownerId: "u1" })];
    const player = presentCombatants(list, { gm: false, userId: "u1" });
    expect(player[0].hp).toBeNull();
    expect(player[0].stage).toBe("schwer verletzt");
    expect(player[0].ac).toBeNull();
    expect(player[1].hp).toEqual({ current: 5, max: 9 });
    expect(player[1].mine).toBe(true);
    expect(presentCombatants(list, { gm: true, userId: "g" })[0].hp).toEqual({ current: 3, max: 7 });
  });

  it("versteckt verdeckte NSC vor Spielern", () => {
    const list = [c("a"), c("hinterhalt", { hidden: true })];
    expect(presentCombatants(list, { gm: false, userId: null }).map((x) => x.id)).toEqual(["a"]);
    expect(presentCombatants(list, { gm: true, userId: "g" }).length).toBe(2);
  });

  it("bildet Trefferpunkt-Stufen", () => {
    expect(hpStage(10, 10)).toBe("unverletzt");
    expect(hpStage(6, 10)).toBe("verletzt");
    expect(hpStage(5, 10)).toBe("schwer verletzt");
    expect(hpStage(0, 10)).toBe("am Boden");
  });
});

describe("Kampf: Namen", () => {
  it("nummeriert mehrere gleiche Gegner", () => {
    expect(numberedNames("Goblin", 1, [])).toEqual(["Goblin"]);
    expect(numberedNames("Goblin", 3, [])).toEqual(["Goblin 1", "Goblin 2", "Goblin 3"]);
    expect(numberedNames("Goblin", 2, ["Goblin 1"])).toEqual(["Goblin 2", "Goblin 3"]);
  });
});
