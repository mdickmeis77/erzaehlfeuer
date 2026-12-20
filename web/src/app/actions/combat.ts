"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notifyTurn } from "@/lib/notify";
import { publishCampaign } from "@/lib/realtime";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getMembership, isUuid } from "@/lib/campaign";
import { loadEncounter } from "@/lib/combat";
import { advanceTurn, numberedNames } from "@/lib/combatRules";
import { DiceError, rollDice } from "@/lib/dice";
import { isGm } from "@/lib/visibility";
import { CONDITION_BY_ID, ZONE_IDS, type ZoneId } from "@/rules/conditions";
import { computeSheet } from "@/rules/sheet";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const int = (v: string, min: number, max: number) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};

// Nur die Spielleitung steuert den Kampf. Prüft Kampagne und Szene.
async function requireGmScene(campaignId: string, sceneId: string) {
  const user = await requireUser();
  if (!isUuid(campaignId) || !isUuid(sceneId)) throw new Error("Unbekannte Szene.");
  if (!isGm(await getMembership(campaignId, user.id))) throw new Error("Nur die Spielleitung darf das.");
  const [scene] = await getDb()
    .select()
    .from(schema.scenes)
    .where(and(eq(schema.scenes.id, sceneId), eq(schema.scenes.campaignId, campaignId)));
  if (!scene) throw new Error("Unbekannte Szene.");
  return { user, scene };
}

async function requireEncounter(sceneId: string) {
  const data = await loadEncounter(sceneId);
  if (!data) throw new Error("In dieser Szene läuft kein Kampf.");
  return data;
}

const done = (campaignId: string, sceneId: string) => {
  revalidatePath(`/kampagnen/${campaignId}/szenen/${sceneId}`);
  publishCampaign(campaignId);
};

async function gmPost(sceneId: string, authorId: string, body: string) {
  await getDb().insert(schema.posts).values({ sceneId, authorId, asGm: true, body });
}

// Charaktere der Runde, die diese Szene sehen dürfen, in den Kampf holen (fehlende werden ergänzt)
async function addMissingCharacters(campaignId: string, scene: typeof schema.scenes.$inferSelect, encounterId: string) {
  const db = getDb();
  let chars = await db.select().from(schema.characters).where(eq(schema.characters.campaignId, campaignId));
  if (scene.visibility === "restricted") {
    const parts = await db.select({ userId: schema.sceneParticipants.userId }).from(schema.sceneParticipants).where(eq(schema.sceneParticipants.sceneId, scene.id));
    const allowed = new Set(parts.map((p) => p.userId));
    chars = chars.filter((c) => allowed.has(c.ownerId));
  }
  const existing = await db.select({ characterId: schema.combatants.characterId }).from(schema.combatants).where(eq(schema.combatants.encounterId, encounterId));
  const have = new Set(existing.map((e) => e.characterId));
  const missing = chars.filter((c) => !have.has(c.id));
  if (missing.length === 0) return 0;
  await db.insert(schema.combatants).values(
    missing.map((c) => {
      let initBonus = 0;
      try {
        initBonus = computeSheet(c.build, c.level).initiative;
      } catch {
        // unvollständiger Charakter
      }
      return { encounterId, kind: "character" as const, characterId: c.id, name: c.name, initBonus, tiebreak: randomInt(0, 1000), zone: "near" as const };
    }),
  );
  return missing.length;
}

export async function startCombat(campaignId: string, sceneId: string) {
  const { user, scene } = await requireGmScene(campaignId, sceneId);
  const db = getDb();
  const running = await loadEncounter(sceneId);
  if (!running) {
    const [enc] = await db.insert(schema.encounters).values({ campaignId, sceneId }).returning({ id: schema.encounters.id });
    await addMissingCharacters(campaignId, scene, enc.id);
    await gmPost(sceneId, user.id, "⚔️ Ein Kampf beginnt!");
  }
  done(campaignId, sceneId);
}

export async function syncCharacters(campaignId: string, sceneId: string) {
  const { scene } = await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  await addMissingCharacters(campaignId, scene, data.encounter.id);
  done(campaignId, sceneId);
}

export type AddNpcState = { error?: string; addedAt?: number } | undefined;

// NSC hinzufügen. Trefferpunkte als Zahl oder Würfelausdruck (z. B. 2W6+2) – dann für jeden einzeln gewürfelt.
export async function addNpcs(campaignId: string, sceneId: string, _: AddNpcState, fd: FormData): Promise<AddNpcState> {
  await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  const name = str(fd, "name").slice(0, 40);
  if (name.length < 2) return { error: "Gib dem Gegner einen Namen." };
  const count = int(str(fd, "count") || "1", 1, 12) ?? 1;
  const hpInput = str(fd, "hp") || "1";
  const ac = int(str(fd, "ac"), 0, 40);
  const initBonus = int(str(fd, "initBonus") || "0", -10, 20) ?? 0;
  const zoneRaw = str(fd, "zone") as ZoneId;
  const zone = ZONE_IDS.includes(zoneRaw) ? zoneRaw : "near";
  const hidden = fd.get("hidden") === "on";

  const hps: number[] = [];
  for (let i = 0; i < count; i++) {
    if (/^\d+$/.test(hpInput)) hps.push(Math.min(999, Number(hpInput)));
    else {
      try {
        hps.push(Math.max(1, Math.min(999, rollDice(hpInput).total)));
      } catch (e) {
        if (e instanceof DiceError) return { error: `Trefferpunkte: ${e.message}` };
        throw e;
      }
    }
  }
  const names = numberedNames(name, count, data.order.map((c) => c.name));
  await getDb()
    .insert(schema.combatants)
    .values(names.map((n, i) => ({ encounterId: data.encounter.id, kind: "npc" as const, name: n, hpCurrent: hps[i], hpMax: hps[i], ac, initBonus, zone, hidden, tiebreak: randomInt(0, 1000) })));
  done(campaignId, sceneId);
  return { addedAt: Date.now() };
}

// Würfelt die Initiative für alle, die noch keine haben, und startet die erste Runde
export async function rollInitiative(campaignId: string, sceneId: string) {
  const { user } = await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  const db = getDb();
  for (const c of data.order.filter((x) => x.initiative === null)) {
    await db.update(schema.combatants).set({ initiative: randomInt(1, 21) + c.initBonus }).where(eq(schema.combatants.id, c.id));
  }
  const fresh = await requireEncounter(sceneId);
  if (!fresh.encounter.currentId && fresh.order.length > 0) {
    await db.update(schema.encounters).set({ currentId: fresh.order[0].id, round: 1 }).where(eq(schema.encounters.id, fresh.encounter.id));
    void notifyTurn(campaignId, sceneId, fresh.order[0].characterId);
    const visible = fresh.order.filter((c) => !c.hidden);
    await gmPost(sceneId, user.id, `Initiative: ${visible.map((c) => `${c.name} ${c.initiative}`).join(" · ")}`);
  }
  done(campaignId, sceneId);
}

export async function setInitiative(campaignId: string, sceneId: string, combatantId: string, fd: FormData) {
  await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  if (!data.order.some((c) => c.id === combatantId)) return;
  const raw = str(fd, "initiative");
  const value = raw === "" ? null : int(raw, -10, 50);
  await getDb().update(schema.combatants).set({ initiative: value }).where(eq(schema.combatants.id, combatantId));
  done(campaignId, sceneId);
}

export async function nextTurn(campaignId: string, sceneId: string) {
  await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  const order = data.order;
  if (order.length === 0) return;
  const idx = Math.max(0, order.findIndex((c) => c.id === data.encounter.currentId));
  const nextState = data.encounter.currentId ? advanceTurn(order, idx, data.encounter.round) : { turnIndex: 0, round: data.encounter.round };
  await getDb()
    .update(schema.encounters)
    .set({ currentId: order[nextState.turnIndex].id, round: nextState.round })
    .where(eq(schema.encounters.id, data.encounter.id));
  done(campaignId, sceneId);
  void notifyTurn(campaignId, sceneId, order[nextState.turnIndex].characterId);
}

async function combatantOf(sceneId: string, combatantId: string) {
  if (!isUuid(combatantId)) throw new Error("Unbekannter Teilnehmer.");
  const data = await requireEncounter(sceneId);
  const c = data.order.find((x) => x.id === combatantId);
  if (!c) throw new Error("Unbekannter Teilnehmer.");
  return c;
}

export async function moveZone(campaignId: string, sceneId: string, combatantId: string, zone: ZoneId) {
  await requireGmScene(campaignId, sceneId);
  await combatantOf(sceneId, combatantId);
  if (!ZONE_IDS.includes(zone)) return;
  await getDb().update(schema.combatants).set({ zone }).where(eq(schema.combatants.id, combatantId));
  done(campaignId, sceneId);
}

// Schaden oder Heilung. Bei Charakteren ändert sich der Charakterbogen (temporäre TP fangen Schaden zuerst ab).
export async function adjustHp(campaignId: string, sceneId: string, combatantId: string, fd: FormData) {
  await requireGmScene(campaignId, sceneId);
  const c = await combatantOf(sceneId, combatantId);
  const amount = int(str(fd, "amount"), 0, 999) ?? 0;
  const op = str(fd, "op");
  if (amount === 0 || (op !== "damage" && op !== "heal")) return;
  const db = getDb();
  if (c.kind === "character" && c.characterId) {
    const [ch] = await db.select().from(schema.characters).where(eq(schema.characters.id, c.characterId));
    if (!ch) return;
    let { hpCurrent, hpTemp } = ch;
    if (op === "damage") {
      const absorbed = Math.min(hpTemp, amount);
      hpTemp -= absorbed;
      hpCurrent = Math.max(0, hpCurrent - (amount - absorbed));
    } else {
      hpCurrent = Math.min(c.hpMax, hpCurrent + amount);
    }
    await db.update(schema.characters).set({ hpCurrent, hpTemp, updatedAt: new Date() }).where(eq(schema.characters.id, ch.id));
    revalidatePath(`/kampagnen/${campaignId}/charaktere/${ch.id}`);
  } else {
    const hpCurrent = op === "damage" ? Math.max(0, c.hpCurrent - amount) : Math.min(c.hpMax, c.hpCurrent + amount);
    await db.update(schema.combatants).set({ hpCurrent, defeated: hpCurrent <= 0 }).where(eq(schema.combatants.id, c.id));
  }
  done(campaignId, sceneId);
}

export async function toggleCondition(campaignId: string, sceneId: string, combatantId: string, conditionId: string) {
  await requireGmScene(campaignId, sceneId);
  const c = await combatantOf(sceneId, combatantId);
  if (!CONDITION_BY_ID[conditionId]) return;
  const conditions = c.conditions.includes(conditionId) ? c.conditions.filter((x) => x !== conditionId) : [...c.conditions, conditionId];
  await getDb().update(schema.combatants).set({ conditions }).where(eq(schema.combatants.id, c.id));
  done(campaignId, sceneId);
}

export async function setCombatantFlag(campaignId: string, sceneId: string, combatantId: string, flag: "reveal" | "defeated" | "remove") {
  const { user } = await requireGmScene(campaignId, sceneId);
  const c = await combatantOf(sceneId, combatantId);
  const db = getDb();
  if (flag === "reveal") {
    await db.update(schema.combatants).set({ hidden: false }).where(eq(schema.combatants.id, c.id));
    await gmPost(sceneId, user.id, `${c.name} taucht auf!`);
  } else if (flag === "defeated") {
    await db.update(schema.combatants).set({ defeated: !c.defeated }).where(eq(schema.combatants.id, c.id));
  } else {
    await db.delete(schema.combatants).where(eq(schema.combatants.id, c.id));
  }
  done(campaignId, sceneId);
}

export async function endCombat(campaignId: string, sceneId: string) {
  const { user } = await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  await getDb().update(schema.encounters).set({ endedAt: new Date() }).where(eq(schema.encounters.id, data.encounter.id));
  await gmPost(sceneId, user.id, `Der Kampf ist vorbei (${data.encounter.round} ${data.encounter.round === 1 ? "Runde" : "Runden"}).`);
  done(campaignId, sceneId);
}

// Für mehrere auf einmal: verdeckte NSC aufdecken
export async function revealAll(campaignId: string, sceneId: string) {
  const { user } = await requireGmScene(campaignId, sceneId);
  const data = await requireEncounter(sceneId);
  const hidden = data.order.filter((c) => c.hidden);
  if (hidden.length === 0) return;
  await getDb().update(schema.combatants).set({ hidden: false }).where(inArray(schema.combatants.id, hidden.map((c) => c.id)));
  await gmPost(sceneId, user.id, `${hidden.map((c) => c.name).join(", ")} ${hidden.length === 1 ? "taucht" : "tauchen"} auf!`);
  done(campaignId, sceneId);
}
