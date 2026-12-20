import { describe, expect, it } from "vitest";
import { rollDice } from "./dice";
import { gmTranscript, memoryAskPrompt, playerTranscript, visibleEntries, type TranscriptPost } from "./aiPrompts";

const p = (over: Partial<TranscriptPost>): TranscriptPost => ({
  authorId: "a",
  authorName: "Testleitung",
  characterName: null,
  asGm: true,
  speaker: null,
  body: "",
  visibility: "all",
  whisperTo: null,
  roll: null,
  rollLabel: null,
  rollHidden: false,
  ...over,
});

const posts: TranscriptPost[] = [
  p({ body: "Der Hafen liegt im Nebel." }),
  p({ body: "Joren ist ein Spion.", visibility: "gm" }),
  p({ body: "Der Schlüssel passt zum Leuchtturm.", visibility: "whisper", whisperTo: "mira", whisperToName: "Mira" }),
  p({ body: "", roll: rollDice("W20+2", () => 16), rollHidden: true, rollLabel: "Wahrnehmung" }),
  p({ asGm: false, authorId: "mira", authorName: "Mira", characterName: "Elaria", body: "Ich spreche Joren an.", roll: rollDice("W20+3", () => 12), rollLabel: "Überzeugen" }),
];

describe("KI-Verlauf für Spieler", () => {
  const t = playerTranscript(posts);
  it("enthält öffentliche Beiträge mit Würfen", () => {
    expect(t).toContain("Spielleitung: Der Hafen liegt im Nebel.");
    expect(t).toContain("Elaria: Ich spreche Joren an. [Wurf Überzeugen: 15]");
  });
  it("enthält keine Geheimnisse", () => {
    expect(t).not.toContain("Spion");
    expect(t).not.toContain("Leuchtturm");
    expect(t).not.toContain("18");
    expect(t).not.toContain("Wahrnehmung");
  });
});

describe("KI-Verlauf für die Spielleitung", () => {
  it("kennzeichnet Geheimes", () => {
    const t = gmTranscript(posts);
    expect(t).toContain("[SL-NOTIZ, geheim] Spielleitung: Joren ist ein Spion.");
    expect(t).toContain("[GEFLÜSTERT an Mira, geheim]");
    expect(t).toContain("[Wurf Wahrnehmung: 18] (verdeckt)");
  });
});

describe("Gedächtnis für Fragen", () => {
  const entries = [
    { name: "Joren", kind: "person", description: "Fischhändler", visibility: "all" as const, status: "published" as const },
    { name: "Spion", kind: "thread", description: "Joren spioniert", visibility: "gm" as const, status: "published" as const },
    { name: "Entwurf", kind: "place", description: "noch nicht frei", visibility: "all" as const, status: "draft" as const },
  ];
  it("zeigt Spielern nur freigegebenes Spielerwissen", () => {
    expect(visibleEntries(entries, false).map((e) => e.name)).toEqual(["Joren"]);
    expect(visibleEntries(entries, true).map((e) => e.name)).toEqual(["Joren", "Spion"]);
  });
  it("baut die Frage ohne geheimes Wissen für Spieler", () => {
    const prompt = memoryAskPrompt("Wer ist Joren?", visibleEntries(entries, false), [], false);
    expect(prompt).toContain("Joren (Person): Fischhändler");
    expect(prompt).not.toContain("spioniert");
  });
});
