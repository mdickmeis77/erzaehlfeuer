import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ getDb: () => ({}), schema: {} }));

const { extractJson, formatInstruction } = await import("./ai");
const { MemoryExtractSchema, SummarySchema } = await import("./aiPrompts");

describe("KI-Antworten lesen", () => {
  it("liest reines JSON", () => {
    expect(extractJson('{"summary":"Hallo"}')).toEqual({ summary: "Hallo" });
  });
  it("liest JSON aus einem Codeblock mit Text drumherum", () => {
    const text = 'Hier ist das Ergebnis:\n```json\n{"summary":"Die Gruppe rastet."}\n```\nViel Spaß!';
    expect(SummarySchema.parse(extractJson(text))).toEqual({ summary: "Die Gruppe rastet." });
  });
  it("gibt bei kaputtem JSON nichts zurück", () => {
    expect(extractJson("kein json { hier")).toBeUndefined();
  });
  it("Formatanweisung enthält das Schema", () => {
    const f = formatInstruction(MemoryExtractSchema);
    expect(f).toContain('"entries"');
    expect(f).toContain('"visibility"');
  });
});
