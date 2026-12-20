// Zustände nach SRD 5.2 (eigene Kurzbeschreibungen) plus Konzentration als Merker

export type Condition = { id: string; name: string; summary: string };

export const CONDITIONS: Condition[] = [
  { id: "blinded", name: "Blind", summary: "Sieht nichts. Angriffe gegen die Kreatur haben Vorteil, ihre eigenen Nachteil." },
  { id: "charmed", name: "Bezaubert", summary: "Greift den Bezauberer nicht an; dieser hat Vorteil bei sozialen Würfen gegen sie." },
  { id: "deafened", name: "Taub", summary: "Hört nichts." },
  { id: "exhaustion", name: "Erschöpft", summary: "Jede Stufe Erschöpfung senkt W20-Würfe um 2 und die Bewegungsrate um 1,5 m." },
  { id: "frightened", name: "Verängstigt", summary: "Nachteil bei Würfen, solange die Quelle der Angst zu sehen ist; kann sich ihr nicht nähern." },
  { id: "grappled", name: "Gepackt", summary: "Bewegungsrate 0; Nachteil bei Angriffen gegen andere als den Packenden." },
  { id: "incapacitated", name: "Kampfunfähig", summary: "Keine Aktionen, Bonusaktionen oder Reaktionen; Konzentration endet." },
  { id: "invisible", name: "Unsichtbar", summary: "Nicht zu sehen. Eigene Angriffe mit Vorteil, Angriffe gegen sie mit Nachteil." },
  { id: "paralyzed", name: "Gelähmt", summary: "Kampfunfähig und reglos. Treffer aus 1,5 m sind kritisch." },
  { id: "petrified", name: "Versteinert", summary: "In Stein verwandelt, kampfunfähig, Resistenz gegen allen Schaden." },
  { id: "poisoned", name: "Vergiftet", summary: "Nachteil bei Angriffs- und Attributswürfen." },
  { id: "prone", name: "Liegend", summary: "Kriecht oder steht auf (halbe Bewegung). Nahkampfangriffe gegen sie mit Vorteil." },
  { id: "restrained", name: "Festgesetzt", summary: "Bewegungsrate 0, Nachteil bei Angriffen und GE-Rettungswürfen; Angriffe gegen sie mit Vorteil." },
  { id: "stunned", name: "Betäubt", summary: "Kampfunfähig; ST- und GE-Rettungswürfe misslingen; Angriffe gegen sie mit Vorteil." },
  { id: "unconscious", name: "Bewusstlos", summary: "Kampfunfähig und liegend, bekommt nichts mit. Treffer aus 1,5 m sind kritisch." },
  { id: "concentration", name: "Konzentration", summary: "Hält einen Zauber aufrecht. Bei Schaden: KO-Rettungswurf (SG 10 oder halber Schaden)." },
];
export const CONDITION_BY_ID: Record<string, Condition> = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]));

// Zonen statt Raster
export const ZONES = [
  { id: "melee", name: "Nahkampf", hint: "Im Getümmel, in Reichweite" },
  { id: "near", name: "Nah", hint: "Bis etwa 9 m" },
  { id: "far", name: "Fern", hint: "Weiter weg" },
] as const;
export type ZoneId = (typeof ZONES)[number]["id"];
export const ZONE_IDS = ZONES.map((z) => z.id) as ZoneId[];
