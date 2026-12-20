import { item, type EquipmentOption } from "./equipment";
import type { AbilityId, ClassId, SkillId, SpellList } from "./types";

// Klassen nach SRD 5.2 – im MVP Kämpfer, Schurke, Kleriker, Magier, Stufe 1–5

export const MAX_LEVEL = 5;

export type ClassFeature = { level: number; name: string; summary: string };

// Werte je Stufe als Liste: Index 0 = Stufe 1 … Index 4 = Stufe 5
export type PerLevel<T> = [T, T, T, T, T];
export const atLevel = <T>(table: PerLevel<T>, level: number): T => table[Math.min(Math.max(level, 1), MAX_LEVEL) - 1];

export type Subclass = {
  id: string;
  name: string;
  summary: string;
  features: ClassFeature[];
  // Immer vorbereitete Zauber (zählen nicht zur Zahl der vorbereiteten Zauber)
  alwaysPrepared?: { level: number; spells: string[] }[];
};

export type Spellcasting = {
  ability: AbilityId;
  list: SpellList;
  cantrips: PerLevel<number>;
  prepared: PerLevel<number>;
  slots: PerLevel<number[]>; // Zauberplätze je Grad: [1. Grad, 2. Grad, 3. Grad]
  spellbook?: PerLevel<number>; // nur Magier: Zauber im Buch ohne Bonus der Unterklasse
};

export type CharacterClass = {
  id: ClassId;
  name: string;
  summary: string;
  primary: AbilityId[];
  hitDie: number;
  saves: [AbilityId, AbilityId];
  skillChoice: { count: number; from: SkillId[] };
  armor: ("light" | "medium" | "heavy" | "shield")[];
  weapons: "simple" | "simpleMartial" | "rogue"; // rogue = einfache + Kriegswaffen mit Finesse oder Leicht
  tools: string[];
  weaponMasteries: PerLevel<number>;
  features: ClassFeature[];
  subclass: Subclass; // im SRD gibt es je Klasse genau eine Unterklasse, ab Stufe 3
  spellcasting?: Spellcasting;
  equipment: EquipmentOption[];
};

// Gemeinsame Zaubertabelle für Kleriker und Magier (Vollzauberer)
const FULL_CASTER_SLOTS: PerLevel<number[]> = [[2], [3], [4, 2], [4, 3], [4, 3, 2]];
const ASI: ClassFeature = { level: 4, name: "Attributswerterhöhung", summary: "Erhöhe ein Attribut um 2 oder zwei Attribute um je 1 (höchstens 20)." };

export const CLASSES: CharacterClass[] = [
  {
    id: "fighter",
    name: "Kämpfer",
    summary: "Meister aller Waffen und Rüstungen. Robust, vielseitig und im Kampf verlässlich.",
    primary: ["str", "dex"],
    hitDie: 10,
    saves: ["str", "con"],
    skillChoice: {
      count: 2,
      from: ["acrobatics", "animalHandling", "athletics", "history", "insight", "intimidation", "persuasion", "perception", "survival"],
    },
    armor: ["light", "medium", "heavy", "shield"],
    weapons: "simpleMartial",
    tools: [],
    weaponMasteries: [3, 3, 3, 4, 4],
    features: [
      { level: 1, name: "Kampfstil", summary: "Du erhältst ein Kampfstil-Talent deiner Wahl." },
      { level: 1, name: "Durchatmen", summary: "Als Bonusaktion erhältst du 1W10 + Kämpferstufe Trefferpunkte zurück. Nach einer kurzen Rast erhältst du eine Anwendung zurück, nach einer langen Rast alle." },
      { level: 1, name: "Waffenmeisterschaft", summary: "Du nutzt die Meisterschaftseigenschaft mehrerer Waffenarten deiner Wahl. Nach einer langen Rast kannst du eine davon austauschen." },
      { level: 2, name: "Tatendrang", summary: "Einmal pro kurzer oder langer Rast erhältst du in deinem Zug eine zusätzliche Aktion (nicht für Magie)." },
      { level: 2, name: "Taktischer Verstand", summary: "Misslingt dir ein Attributswurf, kannst du eine Anwendung von Durchatmen ausgeben und 1W10 addieren. Hilft es nicht, ist die Anwendung nicht verbraucht." },
      ASI,
      { level: 5, name: "Zusätzlicher Angriff", summary: "Mit der Angriffsaktion greifst du zweimal statt einmal an." },
      { level: 5, name: "Taktisches Ausweichen", summary: "Wenn du Durchatmen nutzt, kannst du dich bis zur halben Bewegungsrate bewegen, ohne Gelegenheitsangriffe auszulösen." },
    ],
    subclass: {
      id: "champion",
      name: "Champion",
      summary: "Ein Kämpfer, der rohe körperliche Exzellenz anstrebt.",
      features: [
        { level: 3, name: "Verbesserter kritischer Treffer", summary: "Deine Angriffe mit Waffen und waffenlosen Schlägen sind schon bei einer 19 oder 20 kritische Treffer." },
        { level: 3, name: "Bemerkenswerter Athlet", summary: "Vorteil bei Initiative und Athletik. Nach einem kritischen Treffer kannst du dich bis zur halben Bewegungsrate bewegen, ohne Gelegenheitsangriffe auszulösen." },
      ],
    },
    equipment: [
      {
        id: "a",
        label: "Schwer gerüstet",
        gold: 4,
        items: [item.armor("chain-mail"), item.weapon("greatsword"), item.weapon("flail"), item.weapon("javelin", 8), item.gear("Gewölbeforscher-Ausrüstung")],
      },
      {
        id: "b",
        label: "Leicht und mit Bogen",
        gold: 11,
        items: [
          item.armor("studded-leather"),
          item.weapon("scimitar"),
          item.weapon("shortsword"),
          item.weapon("longbow"),
          item.gear("Pfeile", 20),
          item.gear("Köcher"),
          item.gear("Gewölbeforscher-Ausrüstung"),
        ],
      },
      { id: "c", label: "155 GM statt Ausrüstung", items: [], gold: 155 },
    ],
  },
  {
    id: "rogue",
    name: "Schurke",
    summary: "Geschickt, heimlich und gefährlich, wenn der Gegner abgelenkt ist. Experte in vielen Fertigkeiten.",
    primary: ["dex"],
    hitDie: 8,
    saves: ["dex", "int"],
    skillChoice: {
      count: 4,
      from: ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "persuasion", "sleightOfHand", "stealth"],
    },
    armor: ["light"],
    weapons: "rogue",
    tools: ["Diebeswerkzeug"],
    weaponMasteries: [2, 2, 2, 2, 2],
    features: [
      { level: 1, name: "Expertise", summary: "In zwei deiner geübten Fertigkeiten verdoppelt sich dein Übungsbonus." },
      { level: 1, name: "Hinterhältiger Angriff", summary: "Einmal pro Zug verursachst du zusätzlichen Schaden, wenn du mit einer Finesse- oder Fernkampfwaffe triffst und Vorteil hast oder ein Verbündeter neben dem Ziel steht." },
      { level: 1, name: "Diebessprache", summary: "Du kennst die Diebessprache und eine weitere Sprache deiner Wahl." },
      { level: 1, name: "Waffenmeisterschaft", summary: "Du nutzt die Meisterschaftseigenschaft von zwei Waffenarten deiner Wahl. Nach einer langen Rast kannst du sie austauschen." },
      { level: 2, name: "Raffinierte Aktion", summary: "Als Bonusaktion kannst du Spurten, Rückzug oder Verstecken." },
      { level: 3, name: "Ruhiges Zielen", summary: "Als Bonusaktion gibst du dir Vorteil beim nächsten Angriff in diesem Zug, wenn du dich in diesem Zug nicht bewegt hast. Danach ist deine Bewegungsrate 0." },
      ASI,
      { level: 5, name: "Gerissener Schlag", summary: "Beim Hinterhältigen Angriff kannst du 1W6 Schadenswürfel weglassen und dafür einen Effekt auslösen, z. B. Gift, Stolpern oder Rückzug." },
      { level: 5, name: "Unheimliches Ausweichen", summary: "Trifft dich ein Angreifer, den du sehen kannst, halbierst du den Schaden als Reaktion." },
    ],
    subclass: {
      id: "thief",
      name: "Dieb",
      summary: "Ein Meister der Einbrüche, Fallen und schnellen Hände.",
      features: [
        { level: 3, name: "Schnelle Hände", summary: "Als Bonusaktion kannst du Fingerfertigkeit einsetzen, ein Schloss öffnen, eine Falle entschärfen oder einen Gegenstand benutzen." },
        { level: 3, name: "Fassadenkletterer", summary: "Du kletterst mit voller Bewegungsrate und springst weiter: Deine Sprungweite nutzt Geschicklichkeit statt Stärke." },
      ],
    },
    equipment: [
      {
        id: "a",
        label: "Ausrüstungspaket",
        gold: 8,
        items: [
          item.armor("leather"),
          item.weapon("dagger", 2),
          item.weapon("shortsword"),
          item.weapon("shortbow"),
          item.gear("Pfeile", 20),
          item.gear("Köcher"),
          item.gear("Diebeswerkzeug"),
          item.gear("Einbrecher-Ausrüstung"),
        ],
      },
      { id: "b", label: "100 GM statt Ausrüstung", items: [], gold: 100 },
    ],
  },
  {
    id: "cleric",
    name: "Kleriker",
    summary: "Diener einer Gottheit, der heilt, schützt und göttliche Macht entfesselt.",
    primary: ["wis"],
    hitDie: 8,
    saves: ["wis", "cha"],
    skillChoice: { count: 2, from: ["history", "insight", "medicine", "persuasion", "religion"] },
    armor: ["light", "medium", "shield"],
    weapons: "simple",
    tools: [],
    weaponMasteries: [0, 0, 0, 0, 0],
    features: [
      { level: 1, name: "Zauberwirken", summary: "Du wirkst Klerikerzauber mit Weisheit. Nach einer langen Rast kannst du deine vorbereiteten Zauber neu wählen." },
      { level: 1, name: "Göttliche Ordnung", summary: "Du wählst eine heilige Rolle: Beschützer oder Thaumaturg." },
      { level: 2, name: "Fokus der Gottheit", summary: "Zwei Anwendungen pro langer Rast (eine kehrt nach einer kurzen Rast zurück): Göttlicher Funke oder Untote vertreiben." },
      { level: 2, name: "Göttlicher Funke", summary: "Als Aktion heilst du eine Kreatur in 9 m um 1W8 + WE-Mod. oder fügst ihr ebenso viel gleißenden oder nekrotischen Schaden zu (KO-Rettungswurf halbiert)." },
      { level: 2, name: "Untote vertreiben", summary: "Untote in 9 m machen einen WE-Rettungswurf; misslingt er, sind sie eine Minute verängstigt und kampfunfähig." },
      ASI,
      { level: 5, name: "Untote versengen", summary: "Vertreibst du Untote, erleiden sie zusätzlich gleißenden Schaden in Höhe von WE-Mod. × W8." },
    ],
    subclass: {
      id: "life",
      name: "Domäne des Lebens",
      summary: "Diener des Lebens und der Heilung.",
      features: [
        { level: 3, name: "Jünger des Lebens", summary: "Heilt einer deiner Zauber mit Zauberplatz, erhält das Ziel zusätzlich 2 + Grad des Zauberplatzes Trefferpunkte." },
        { level: 3, name: "Leben bewahren", summary: "Fokus der Gottheit: Verteile bis zu 5 × Klerikerstufe Trefferpunkte auf Kreaturen in 9 m (höchstens bis zur Hälfte ihres Maximums)." },
        { level: 3, name: "Domänenzauber des Lebens", summary: "Bestimmte Zauber hast du immer vorbereitet; sie zählen nicht zu deinen vorbereiteten Zaubern." },
      ],
      alwaysPrepared: [
        { level: 3, spells: ["aid", "bless", "cure-wounds", "lesser-restoration"] },
        { level: 5, spells: ["mass-healing-word", "revivify"] },
      ],
    },
    spellcasting: { ability: "wis", list: "cleric", cantrips: [3, 3, 3, 4, 4], prepared: [4, 5, 6, 7, 9], slots: FULL_CASTER_SLOTS },
    equipment: [
      {
        id: "a",
        label: "Ausrüstungspaket",
        gold: 7,
        items: [item.armor("chain-shirt"), item.armor("shield"), item.weapon("mace"), item.gear("Heiliges Symbol"), item.gear("Priester-Ausrüstung")],
      },
      { id: "b", label: "110 GM statt Ausrüstung", items: [], gold: 110 },
    ],
  },
  {
    id: "wizard",
    name: "Magier",
    summary: "Gelehrter der arkanen Künste mit einem Zauberbuch voller Möglichkeiten.",
    primary: ["int"],
    hitDie: 6,
    saves: ["int", "wis"],
    skillChoice: { count: 2, from: ["arcana", "history", "insight", "investigation", "medicine", "nature", "religion"] },
    armor: [],
    weapons: "simple",
    tools: [],
    weaponMasteries: [0, 0, 0, 0, 0],
    features: [
      { level: 1, name: "Zauberwirken", summary: "Du wirkst Magierzauber mit Intelligenz aus deinem Zauberbuch. Nach einer langen Rast kannst du deine vorbereiteten Zauber neu wählen." },
      { level: 1, name: "Ritualkundig", summary: "Rituale aus deinem Zauberbuch kannst du wirken, ohne sie vorbereitet zu haben." },
      { level: 1, name: "Arkane Erholung", summary: "Einmal pro Tag nach einer kurzen Rast erhältst du verbrauchte Zauberplätze zurück (zusammen bis zur Hälfte deiner Magierstufe, aufgerundet)." },
      { level: 2, name: "Gelehrter", summary: "In einer geübten Fertigkeit aus Arkane Kunde, Geschichte, Heilkunde, Nachforschungen, Naturkunde oder Religion erhältst du Expertise." },
      ASI,
      { level: 5, name: "Zauber einprägen", summary: "Nach einer kurzen Rast kannst du einen vorbereiteten Zauber gegen einen anderen aus deinem Zauberbuch tauschen." },
    ],
    subclass: {
      id: "evoker",
      name: "Hervorrufer",
      summary: "Meister der Elementarkräfte: Feuer, Blitz und reine Energie.",
      features: [
        { level: 3, name: "Hervorrufungsgelehrter", summary: "Zwei Hervorrufungszauber bis zum 2. Grad kommen kostenlos in dein Zauberbuch; mit jedem neuen Zaubergrad ein weiterer." },
        { level: 3, name: "Mächtiger Zaubertrick", summary: "Verfehlt dein Schadens-Zaubertrick oder gelingt dem Ziel der Rettungswurf, erleidet es trotzdem die Hälfte des Schadens." },
      ],
    },
    spellcasting: {
      ability: "int",
      list: "wizard",
      cantrips: [3, 3, 3, 4, 4],
      prepared: [4, 5, 6, 7, 9],
      slots: FULL_CASTER_SLOTS,
      spellbook: [6, 8, 10, 12, 14],
    },
    equipment: [
      {
        id: "a",
        label: "Ausrüstungspaket",
        gold: 5,
        items: [item.weapon("dagger", 2), item.weapon("quarterstaff"), item.gear("Robe"), item.gear("Zauberbuch"), item.gear("Gelehrten-Ausrüstung")],
      },
      { id: "b", label: "55 GM statt Ausrüstung", items: [], gold: 55 },
    ],
  },
];
export const CLASS_BY_ID: Record<string, CharacterClass> = Object.fromEntries(CLASSES.map((c) => [c.id, c]));

export const DIVINE_ORDERS = [
  { id: "protector", name: "Beschützer", summary: "Du bist im Umgang mit Kriegswaffen und schweren Rüstungen geübt." },
  { id: "thaumaturge", name: "Thaumaturg", summary: "Ein zusätzlicher Zaubertrick, und bei Arkane Kunde und Religion addierst du deinen WE-Modifikator (mindestens +1)." },
] as const;
export type DivineOrder = (typeof DIVINE_ORDERS)[number]["id"];

// Fertigkeiten für „Gelehrter“ (Magier Stufe 2)
export const SCHOLAR_SKILLS: SkillId[] = ["arcana", "history", "investigation", "medicine", "nature", "religion"];

// Zusätzliche Hervorrufungszauber im Zauberbuch (Hervorrufer): 2 ab Stufe 3, 3 ab Stufe 5
export const evokerBonusSpells = (level: number) => (level >= 5 ? 3 : level >= 3 ? 2 : 0);

// Schurke: Würfel für den Hinterhältigen Angriff
export const sneakAttackDice = (level: number) => Math.ceil(level / 2);
// Kämpfer: Anwendungen von Durchatmen
export const secondWindUses = (level: number) => (level >= 4 ? 3 : 2);

export const maxSpellLevel = (sc: Spellcasting, level: number) => atLevel(sc.slots, level).length;

// Durchschnittliche Trefferpunkte pro Stufe ab Stufe 2 (ohne KO)
export const averageHitDie = (hitDie: number) => hitDie / 2 + 1;
