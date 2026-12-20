"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notifyLevelUnlocked } from "@/lib/notify";
import { publishCampaign } from "@/lib/realtime";
import { redirect } from "next/navigation";
import { and, eq, lt } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getMembership, isUuid } from "@/lib/campaign";
import { canManageCharacter } from "@/lib/character";
import { isGm } from "@/lib/visibility";
import { validateBuild, type CharacterBuild } from "@/rules/build";
import { CLASS_BY_ID, MAX_LEVEL, averageHitDie } from "@/rules/classes";
import { ABILITY_IDS } from "@/rules/core";
import { computeSheet } from "@/rules/sheet";
import type { AbilityId, SkillId } from "@/rules/types";

async function gm(campaignId: string) {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isGm(await getMembership(campaignId, user.id))) throw new Error("Nur die Spielleitung darf das.");
}

const sheetPath = (campaignId: string, characterId: string) => `/kampagnen/${campaignId}/charaktere/${characterId}`;

// ---------- Freigabe durch die Spielleitung ----------

// Gibt die nächste Stufe frei – für einen Charakter oder (characterId = "alle") für alle Charaktere der Kampagne
export async function unlockNextLevel(campaignId: string, characterId: string) {
  await gm(campaignId);
  const db = getDb();
  const where =
    characterId === "alle"
      ? and(eq(schema.characters.campaignId, campaignId), lt(schema.characters.level, MAX_LEVEL))
      : isUuid(characterId)
        ? and(eq(schema.characters.campaignId, campaignId), eq(schema.characters.id, characterId), lt(schema.characters.level, MAX_LEVEL))
        : undefined;
  if (!where) return;
  const rows = await db.select({ id: schema.characters.id, level: schema.characters.level }).from(schema.characters).where(where);
  for (const r of rows) {
    await db.update(schema.characters).set({ levelUnlocked: r.level + 1 }).where(eq(schema.characters.id, r.id));
  }
  void notifyLevelUnlocked(campaignId, rows.map((r) => r.id));
  publishCampaign(campaignId);
  revalidatePath(`/kampagnen/${campaignId}`);
  if (characterId !== "alle") revalidatePath(sheetPath(campaignId, characterId));
}

export async function revokeLevelUnlock(campaignId: string, characterId: string) {
  await gm(campaignId);
  if (!isUuid(characterId)) return;
  const db = getDb();
  const [c] = await db.select({ level: schema.characters.level }).from(schema.characters).where(and(eq(schema.characters.id, characterId), eq(schema.characters.campaignId, campaignId)));
  if (!c) return;
  await db.update(schema.characters).set({ levelUnlocked: c.level }).where(eq(schema.characters.id, characterId));
  publishCampaign(campaignId);
  revalidatePath(sheetPath(campaignId, characterId));
}

// ---------- Aufstieg durch Spieler (oder SL) ----------

export type LevelUpChoices = {
  hpMethod: "average" | "roll";
  asi?: Partial<Record<AbilityId, number>>;
  cantrips?: string[];
  spellbook?: string[];
  prepared?: string[];
  weaponMasteries?: string[];
  scholarSkill?: SkillId;
};
export type LevelUpState = { error?: string; issues?: string[] } | undefined;

const strings = (v: unknown, max = 40): string[] | undefined =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : undefined;

export async function levelUp(campaignId: string, characterId: string, _: LevelUpState, fd: FormData): Promise<LevelUpState> {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isUuid(characterId)) return { error: "Unbekannter Charakter." };
  const role = await getMembership(campaignId, user.id);
  if (!role) return { error: "Du bist kein Mitglied dieser Kampagne." };

  const db = getDb();
  const [c] = await db.select().from(schema.characters).where(and(eq(schema.characters.id, characterId), eq(schema.characters.campaignId, campaignId)));
  if (!c || !canManageCharacter(c, { userId: user.id, role })) return { error: "Diesen Charakter kannst du nicht bearbeiten." };
  if (c.level >= MAX_LEVEL) return { error: `Stufe ${MAX_LEVEL} ist im Moment das Maximum.` };
  if (c.levelUnlocked <= c.level) return { error: "Die Spielleitung hat noch keine neue Stufe freigegeben." };

  let raw: LevelUpChoices;
  try {
    raw = JSON.parse(String(fd.get("choices") ?? ""));
  } catch {
    return { error: "Die Auswahl konnte nicht gelesen werden. Lade die Seite neu." };
  }

  const old = c.build;
  const cls = CLASS_BY_ID[old.class];
  if (!cls) return { error: "Unvollständiger Charakter." };
  const next = c.level + 1;

  // Nur die Felder übernehmen, die sich beim Aufstieg ändern dürfen
  const asi = next === 4 && raw.asi ? Object.fromEntries(Object.entries(raw.asi).filter(([a, v]) => ABILITY_IDS.includes(a as AbilityId) && (v === 1 || v === 2))) : old.asi;
  const spellbook = strings(raw.spellbook) ?? old.spellbook;
  // Das Zauberbuch wächst nur – nichts darf verloren gehen
  if (!old.spellbook.every((id) => spellbook.includes(id))) return { error: "Zauber aus deinem Zauberbuch kannst du nicht entfernen." };

  // Trefferpunkte: Durchschnitt oder ein Wurf auf dem Server
  const gain = raw.hpMethod === "roll" ? randomInt(1, cls.hitDie + 1) : averageHitDie(cls.hitDie);

  const build: CharacterBuild = {
    ...old,
    hpGains: [...(old.hpGains ?? []), gain],
    asi,
    cantrips: strings(raw.cantrips) ?? old.cantrips,
    spellbook,
    prepared: strings(raw.prepared) ?? old.prepared,
    weaponMasteries: strings(raw.weaponMasteries) ?? old.weaponMasteries,
    scholarSkill: next >= 2 && cls.id === "wizard" ? (raw.scholarSkill ?? old.scholarSkill) : old.scholarSkill,
  };

  // Bei der Erstellung gewürfelte Werte wurden damals geprüft – hier zählt nur die Regelprüfung ohne Methodenvorgabe
  const issues = validateBuild(build, { level: next, rolledValues: old.abilityMethod === "roll" ? ABILITY_IDS.map((a) => old.baseScores[a]) : null });
  if (issues.length > 0) return { error: "Der Aufstieg ist noch nicht vollständig.", issues: issues.map((i) => i.message) };

  const before = computeSheet(old, c.level).hpMax;
  const after = computeSheet(build, next).hpMax;
  await db
    .update(schema.characters)
    .set({ level: next, build, hpCurrent: Math.max(0, c.hpCurrent + (after - before)), updatedAt: new Date() })
    .where(eq(schema.characters.id, c.id));

  publishCampaign(campaignId);
  revalidatePath(`/kampagnen/${campaignId}`);
  redirect(`${sheetPath(campaignId, c.id)}?aufgestiegen=${next}&tp=${after - before}${raw.hpMethod === "roll" ? `&wurf=${gain}` : ""}`);
}
