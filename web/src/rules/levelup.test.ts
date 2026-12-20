import { describe, expect, it } from "vitest";
import { emptyBuild, validateBuild, type CharacterBuild } from "./build";
import { computeSheet } from "./sheet";

// Zwergen-Kämpfer (Soldat), Standardwerte: ST 15+2, KO 14+1
function fighter(): CharacterBuild {
  return {
    ...emptyBuild("standard"),
    species: "dwarf",
    class: "fighter",
    classSkills: ["perception", "survival"],
    fightingStyle: "defense",
    weaponMasteries: ["greatsword", "flail", "javelin"],
    background: "soldier",
    backgroundFeat: { id: "savage-attacker" },
    gamingSet: "dice",
    languages: ["dwarvish", "giant"],
    baseScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
    backgroundBonus: { str: 2, con: 1 },
    classEquipment: "a",
    backgroundEquipment: "a",
  };
}

describe("Stufenaufstieg Kämpfer", () => {
  it("verlangt die Trefferpunkte jeder Stufe", () => {
    expect(validateBuild(fighter(), { level: 2 }).some((i) => i.message.includes("Trefferpunkte"))).toBe(true);
    expect(validateBuild({ ...fighter(), hpGains: [6] }, { level: 2 })).toEqual([]);
    expect(validateBuild({ ...fighter(), hpGains: [11] }, { level: 2 }).length).toBeGreaterThan(0); // mehr als W10
  });

  it("verlangt auf Stufe 4 eine Attributswerterhöhung und eine vierte Waffenmeisterschaft", () => {
    const b = { ...fighter(), hpGains: [6, 6, 6] };
    const issues = validateBuild(b, { level: 4 }).map((i) => i.message).join(" ");
    expect(issues).toContain("Attributswerterhöhung");
    expect(issues).toContain("4 Waffen");
    const ok = { ...b, asi: { str: 2 }, weaponMasteries: [...b.weaponMasteries, "longbow"] };
    expect(validateBuild(ok, { level: 4 })).toEqual([]);
  });

  it("lehnt eine Erhöhung über 20 ab", () => {
    const b = { ...fighter(), hpGains: [6, 6, 6], asi: { str: 2 }, weaponMasteries: ["greatsword", "flail", "javelin", "longbow"] };
    b.baseScores = { ...b.baseScores, str: 15 };
    b.backgroundBonus = { str: 2, con: 1 }; // 17 + 2 = 19 – erlaubt
    expect(validateBuild(b, { level: 4 })).toEqual([]);
    expect(validateBuild({ ...b, baseScores: { ...b.baseScores, str: 18 } }, { level: 4 }).length).toBeGreaterThan(0);
  });

  it("berechnet Stufe 5 richtig", () => {
    const b: CharacterBuild = { ...fighter(), hpGains: [6, 10, 6, 6], asi: { con: 2 }, weaponMasteries: ["greatsword", "flail", "javelin", "longbow"] };
    expect(validateBuild(b, { level: 5 })).toEqual([]);
    const s = computeSheet(b, 5);
    expect(s.proficiencyBonus).toBe(3);
    // KO 14 + 1 + 2 = 17 → +3, rückwirkend für alle Stufen; Zwerg +1 je Stufe
    expect(s.hpMax).toBe(10 + 3 + (6 + 3) + (10 + 3) + (6 + 3) + (6 + 3) + 5);
    expect(s.subclassName).toBe("Champion");
    expect(s.attackNotes.join(" ")).toContain("zwei Angriffe");
    expect(s.features.some((f) => f.name === "Verbesserter kritischer Treffer")).toBe(true);
    expect(s.checks["feature:breath"]).toBeUndefined();
    expect(s.features.find((f) => f.name === "Durchatmen")?.summary).toContain("Anwendungen: 3");
  });

  it("zeigt Merkmale erst ab ihrer Stufe", () => {
    const s = computeSheet({ ...fighter(), hpGains: [6] }, 2);
    expect(s.features.some((f) => f.name === "Tatendrang")).toBe(true);
    expect(s.features.some((f) => f.name === "Zusätzlicher Angriff")).toBe(false);
    expect(s.subclassName).toBeUndefined();
  });
});

describe("Stufenaufstieg Zauberwirker", () => {
  const wizard = (): CharacterBuild => ({
    ...emptyBuild("standard"),
    species: "gnome",
    speciesOption: "rock",
    speciesSpellAbility: "int",
    class: "wizard",
    classSkills: ["insight", "investigation"],
    cantrips: ["fire-bolt", "mage-hand", "light"],
    spellbook: ["magic-missile", "shield", "sleep", "mage-armor", "burning-hands", "feather-fall"],
    prepared: ["magic-missile", "shield", "sleep", "mage-armor"],
    background: "sage",
    backgroundFeat: { id: "magic-initiate", cantrips: ["message", "prestidigitation"], spell: "alarm", ability: "int" },
    languages: ["elvish", "draconic"],
    baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    backgroundBonus: { int: 2, con: 1 },
    classEquipment: "a",
    backgroundEquipment: "a",
  });

  it("verlangt Gelehrter, größeres Zauberbuch und Hervorrufungen", () => {
    const b2 = { ...wizard(), hpGains: [4] };
    const m2 = validateBuild(b2, { level: 2 }).map((i) => i.message).join(" ");
    expect(m2).toContain("Gelehrter");
    expect(m2).toContain("8 Zauber");

    const b5: CharacterBuild = {
      ...wizard(),
      hpGains: [4, 4, 4, 4],
      asi: { int: 2 },
      scholarSkill: "arcana",
      cantrips: ["fire-bolt", "mage-hand", "light", "ray-of-frost"],
      spellbook: [
        "magic-missile", "shield", "sleep", "mage-armor", "burning-hands", "feather-fall",
        "misty-step", "scorching-ray", "shatter", "invisibility", "web", "hold-person",
        "fireball", "counterspell", "lightning-bolt", "fly", "haste",
      ],
      prepared: ["magic-missile", "shield", "misty-step", "scorching-ray", "shatter", "fireball", "counterspell", "fly", "haste"],
    };
    expect(validateBuild(b5, { level: 5 })).toEqual([]);
    const s = computeSheet(b5, 5);
    expect(s.spellGroups[0].slots).toEqual([4, 3, 2]);
    expect(s.skills.find((x) => x.id === "arcana")!.expertise).toBe(true);
    // Zaubertricks: doppelte Würfel ab Stufe 5
    expect(s.spellGroups[0].cantrips.find((x) => x.id === "fire-bolt")!.damage).toBe("2W10");
  });

  it("gibt dem Lebens-Kleriker ab Stufe 3 Domänenzauber, die nicht mitzählen", () => {
    const cleric: CharacterBuild = {
      ...emptyBuild("standard"),
      species: "dwarf",
      class: "cleric",
      classSkills: ["medicine", "persuasion"],
      divineOrder: "protector",
      cantrips: ["guidance", "sacred-flame", "light"],
      prepared: ["guiding-bolt", "healing-word", "shield-of-faith", "sanctuary", "spiritual-weapon", "prayer-of-healing"],
      background: "acolyte",
      backgroundFeat: { id: "magic-initiate", cantrips: ["spare-the-dying", "thaumaturgy"], spell: "command", ability: "wis" },
      languages: ["dwarvish", "giant"],
      baseScores: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 },
      backgroundBonus: { wis: 2, cha: 1 },
      classEquipment: "a",
      backgroundEquipment: "b",
      hpGains: [5, 5],
    };
    expect(validateBuild(cleric, { level: 3 })).toEqual([]);
    const s = computeSheet(cleric, 3);
    const always = s.spellGroups[0].spells.filter((x) => x.always).map((x) => x.id);
    expect(always).toEqual(["aid", "bless", "cure-wounds", "lesser-restoration"]);
    expect(s.subclassName).toBe("Domäne des Lebens");
    expect(s.checks[s.spellGroups[0].spells.find((x) => x.id === "spiritual-weapon")!.checks.damage!].dice).toBe("1W8+3");
    // Domänenzauber dürfen nicht zusätzlich vorbereitet sein
    expect(validateBuild({ ...cleric, prepared: [...cleric.prepared.slice(1), "bless"] }, { level: 3 }).length).toBeGreaterThan(0);
  });
});

describe("Stufenaufstieg Schurke und Kleriker", () => {
  it("steigert den Hinterhältigen Angriff", () => {
    const rogue: CharacterBuild = {
      ...emptyBuild("standard"),
      species: "halfling",
      class: "rogue",
      classSkills: ["acrobatics", "perception", "deception", "investigation"],
      expertise: ["stealth", "perception"],
      weaponMasteries: ["dagger", "shortsword"],
      background: "criminal",
      backgroundFeat: { id: "alert" },
      languages: ["halfling", "elvish", "goblin"],
      baseScores: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 },
      backgroundBonus: { dex: 2, con: 1 },
      classEquipment: "a",
      backgroundEquipment: "a",
    };
    expect(computeSheet(rogue, 1).checks["feature:sneak-attack"].dice).toBe("1W6");
    expect(computeSheet({ ...rogue, hpGains: [5, 5] }, 3).checks["feature:sneak-attack"].dice).toBe("2W6");
    expect(computeSheet({ ...rogue, hpGains: [5, 5, 5, 5], asi: { dex: 1, con: 1 } }, 5).checks["feature:sneak-attack"].dice).toBe("3W6");
  });

  it("verlangt beim Kleriker auf Stufe 2 einen fünften vorbereiteten Zauber", () => {
    const cleric: CharacterBuild = {
      ...emptyBuild("standard"),
      species: "human",
      size: "medium",
      speciesSkills: ["perception"],
      speciesFeat: { id: "alert" },
      class: "cleric",
      classSkills: ["medicine", "persuasion"],
      divineOrder: "protector",
      cantrips: ["guidance", "sacred-flame", "light"],
      prepared: ["cure-wounds", "bless", "guiding-bolt", "healing-word"],
      background: "acolyte",
      backgroundFeat: { id: "magic-initiate", cantrips: ["spare-the-dying", "thaumaturgy"], spell: "sanctuary", ability: "wis" },
      languages: ["dwarvish", "giant"],
      baseScores: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 },
      backgroundBonus: { wis: 2, cha: 1 },
      classEquipment: "a",
      backgroundEquipment: "b",
      hpGains: [5],
    };
    expect(validateBuild(cleric, { level: 2 }).some((i) => i.message.includes("5 Zauber"))).toBe(true);
    const ok = { ...cleric, prepared: [...cleric.prepared, "shield-of-faith"] };
    expect(validateBuild(ok, { level: 2 })).toEqual([]);
    const s = computeSheet(ok, 2);
    expect(s.spellGroups[0].slots).toEqual([3]);
    expect(s.checks["feature:divine-spark"].dice).toBe("1W8+3");
  });
});
