import { describe, expect, it } from "vitest";
import { DraftSchema, LIMITS, PARTS, draftMemory, draftPrompt, fakeDraft, isDraftPart, normalizeDraft, parseDraftInput, partPrompt } from "./campaignDraft";

const form = (o: Record<string, string>) => (k: string) => o[k] ?? "";
const parsed = parseDraftInput(form({ idea: "Ein Dorf, dessen Glocke verstummt ist.", players: "99", level: "0", mood: "quatsch", length: "x", avoid: "Spinnen" }));
if ("error" in parsed) throw new Error(parsed.error);
const input = parsed.input;
const draft = fakeDraft(input);

describe("Kampagnen-Entwurf", () => {
  it("prüft und begrenzt die Eingaben", () => {
    expect(input).toMatchObject({ players: 8, level: 1, mood: "abenteuerlich", length: "medium", avoid: "Spinnen" });
    expect(parseDraftInput(form({ idea: "kurz" }))).toHaveProperty("error");
  });

  it("gibt ausgeschlossene Themen bei jedem Aufruf mit", () => {
    expect(draftPrompt(input)).toContain("Soll nicht vorkommen: Spinnen");
    expect(partPrompt(input, draft, "persons")).toContain("Soll nicht vorkommen: Spinnen");
  });

  it("macht Geheimes nie zu Spielerwissen", () => {
    const visible = draftMemory(draft).filter((m) => m.visibility === "all");
    expect(visible.map((m) => m.name)).toContain("Wirtin Halda");
    const text = JSON.stringify(visible);
    expect(text).not.toMatch(/Geheimnis|TESTGEHEIMNIS|Der Glöckner|Pakt/);
    const secret = JSON.stringify(draftMemory(draft).filter((m) => m.visibility === "gm"));
    for (const s of ["TESTGEHEIMNIS", "Geheimnis von Wirtin Halda", "Geheimnis von Der Glöckner"]) expect(secret).toContain(s);
  });

  it("kürzt überlange Texte so, dass jeder Gedächtnis-Eintrag passt", () => {
    const long = "x".repeat(5000);
    const n = normalizeDraft({ ...draft, title: long, background: long, persons: [{ name: long, description: long, secret: long, visibility: "gm" }, { name: " ", description: "", secret: "", visibility: "all" }] });
    expect(n.title.length).toBe(LIMITS.title);
    expect(n.persons).toHaveLength(1);
    for (const m of draftMemory(n)) {
      expect(m.name.length).toBeLessThanOrEqual(80);
      expect(m.description.length).toBeLessThanOrEqual(1000);
    }
  });

  it("deckt mit den Teilen den ganzen Entwurf ab", () => {
    const keys = Object.values(PARTS).flatMap((p) => Object.keys(p.schema.shape));
    expect(keys.sort()).toEqual(Object.keys(DraftSchema.shape).sort());
    expect(isDraftPart("persons")).toBe(true);
    expect(isDraftPart("toString")).toBe(false);
  });
});
