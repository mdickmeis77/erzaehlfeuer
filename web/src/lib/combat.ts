import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { computeSheet } from "@/rules/sheet";
import { presentCombatants, turnOrder, type CombatantLike } from "./combatRules";

// Laufender Kampf einer Szene mit allen Teilnehmern in Zugreihenfolge
export async function loadEncounter(sceneId: string) {
  const db = getDb();
  const [encounter] = await db
    .select()
    .from(schema.encounters)
    .where(and(eq(schema.encounters.sceneId, sceneId), isNull(schema.encounters.endedAt)));
  if (!encounter) return null;

  const rows = await db
    .select({
      c: schema.combatants,
      charName: schema.characters.name,
      charHp: schema.characters.hpCurrent,
      charLevel: schema.characters.level,
      charBuild: schema.characters.build,
      ownerId: schema.characters.ownerId,
    })
    .from(schema.combatants)
    .leftJoin(schema.characters, eq(schema.characters.id, schema.combatants.characterId))
    .where(eq(schema.combatants.encounterId, encounter.id));

  const list: CombatantLike[] = rows.map(({ c, charName, charHp, charLevel, charBuild, ownerId }) => {
    if (c.kind === "character" && charBuild) {
      let hpMax = charHp ?? 0;
      let ac: number | null = null;
      try {
        const sheet = computeSheet(charBuild, charLevel ?? 1);
        hpMax = sheet.hpMax;
        ac = sheet.ac;
      } catch {
        // unvollständiger Charakter
      }
      return { ...c, name: charName ?? c.name, hpCurrent: charHp ?? 0, hpMax, ac, ownerId: ownerId ?? null, defeated: c.defeated };
    }
    return { ...c, ownerId: null };
  });

  const order = turnOrder(list);
  return { encounter, order };
}

export type LoadedEncounter = NonNullable<Awaited<ReturnType<typeof loadEncounter>>>;

// Sicht eines Betrachters: Reihenfolge, wer dran ist (falls sichtbar), Runde
export function viewEncounter(data: LoadedEncounter, viewer: { gm: boolean; userId: string | null }) {
  const visible = presentCombatants(data.order, viewer);
  // Am Zug ist erst jemand, wenn die Initiative gewürfelt wurde
  const current = data.encounter.currentId;
  return {
    id: data.encounter.id,
    round: data.encounter.round,
    started: data.order.some((c) => c.initiative !== null),
    currentId: visible.some((c) => c.id === current) ? current : null,
    combatants: visible,
  };
}

export type EncounterView = ReturnType<typeof viewEncounter>;

// Beim Initiative-Wurf vom Charakterbogen: den Wurf in einen laufenden Kampf der Szene eintragen (nur wenn noch keiner steht).
// Aufrufer prüft vorher, dass der Würfelnde den Charakter führen darf.
export async function recordCharacterInitiative(sceneId: string, characterId: string, total: number) {
  const db = getDb();
  const [enc] = await db
    .select({ id: schema.encounters.id })
    .from(schema.encounters)
    .where(and(eq(schema.encounters.sceneId, sceneId), isNull(schema.encounters.endedAt)));
  if (!enc) return;
  await db
    .update(schema.combatants)
    .set({ initiative: total })
    .where(and(eq(schema.combatants.encounterId, enc.id), eq(schema.combatants.characterId, characterId), isNull(schema.combatants.initiative)));
}