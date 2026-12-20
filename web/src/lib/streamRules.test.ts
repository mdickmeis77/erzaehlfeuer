import { describe, expect, it } from "vitest";
import { rollDice } from "./dice";
import { audiencePosts, pickStreamScene, rollHighlight } from "./streamRules";

const roll = rollDice("1W20+3", () => 12);
const post = (over: Partial<Parameters<typeof audiencePosts>[0][number]> & { id: string }) => ({
  authorId: "a",
  visibility: "all" as const,
  whisperTo: null,
  roll: null,
  rollHidden: false,
  ...over,
});

describe("Stream: Beiträge", () => {
  it("zeigt nur öffentliche Beiträge", () => {
    const shown = audiencePosts([
      post({ id: "1" }),
      post({ id: "2", visibility: "gm" }),
      post({ id: "3", visibility: "whisper", whisperTo: "b" }),
    ]);
    expect(shown.map((p) => p.id)).toEqual(["1"]);
  });

  it("entfernt verdeckte Würfe", () => {
    const [p] = audiencePosts([post({ id: "1", roll, rollHidden: true })]);
    expect(p.roll).toBeNull();
  });

  it("lässt offene Würfe stehen", () => {
    const [p] = audiencePosts([post({ id: "1", roll })]);
    expect(p.roll?.total).toBe(15);
  });
});

describe("Stream: Szene", () => {
  const s = (id: string, mode: "live" | "async", day: number, extra: Partial<{ visibility: "all" | "restricted"; closedAt: Date | null }> = {}) => ({
    id,
    mode,
    visibility: "all" as "all" | "restricted",
    closedAt: null as Date | null,
    createdAt: new Date(2026, 0, day),
    ...extra,
  });

  it("nimmt die neueste Live-Szene", () => {
    expect(pickStreamScene([s("a", "live", 1), s("b", "async", 3), s("c", "live", 2)], null)?.id).toBe("c");
  });

  it("nimmt sonst die neueste offene Szene", () => {
    expect(pickStreamScene([s("a", "async", 1), s("b", "async", 3)], null)?.id).toBe("b");
  });

  it("bevorzugt die gewählte Szene, aber nie eine private", () => {
    const scenes = [s("a", "live", 1), s("p", "async", 2, { visibility: "restricted" }), s("b", "async", 3)];
    expect(pickStreamScene(scenes, "b")?.id).toBe("b");
    expect(pickStreamScene(scenes, "p")?.id).toBe("a");
  });

  it("gibt null ohne passende Szene", () => {
    expect(pickStreamScene([s("p", "live", 1, { visibility: "restricted" })], null)).toBeNull();
  });
});

describe("Stream: Würfel-Hervorhebung", () => {
  it("erkennt eine natürliche 20 und 1", () => {
    expect(rollHighlight(rollDice("W20+5", () => 20))).toBe("crit");
    expect(rollHighlight(rollDice("W20+5", () => 1))).toBe("fumble");
    expect(rollHighlight(rollDice("W20+5", () => 10))).toBeNull();
    expect(rollHighlight(rollDice("2W6", () => 6))).toBeNull();
  });

  it("nutzt bei Vorteil den zählenden Würfel", () => {
    const values = [1, 20];
    expect(rollHighlight(rollDice("2W20h1", () => values.shift()!))).toBe("crit");
  });
});
