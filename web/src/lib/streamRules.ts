// Regeln für die Stream-Ansicht (ohne Datenbank, damit sie testbar sind).
// Grundsatz: Im Stream erscheint nur, was jeder Spieler der Runde ohnehin sehen darf – und nichts Geflüstertes.

import type { RollResult } from "./dice";
import { canSeePost, presentPost } from "./visibility";

type SceneLike = { id: string; mode: "live" | "async"; visibility: "all" | "restricted"; closedAt: Date | null; createdAt: Date };

// Ein Zuschauer ist wie ein Spieler ohne eigene Beiträge: Er sieht keine SL-Notizen, nichts Geflüstertes, keine verdeckten Würfe.
const AUDIENCE = { userId: "00000000-0000-0000-0000-000000000000", role: "player" as const };

export function audiencePosts<
  T extends { authorId: string; visibility: "all" | "gm" | "whisper"; whisperTo: string | null; roll: RollResult | null; rollHidden: boolean },
>(posts: T[]): T[] {
  return posts.filter((p) => p.visibility === "all" && canSeePost(p, AUDIENCE)).map((p) => presentPost(p, AUDIENCE));
}

// Welche Szene läuft im Stream? Die von der SL gewählte – sonst die neueste offene Live-Szene, sonst die neueste offene Szene.
// Private Szenen erscheinen nie.
export function pickStreamScene<T extends SceneLike>(scenes: T[], pinnedId: string | null): T | null {
  const open = scenes.filter((s) => s.visibility === "all");
  if (pinnedId) {
    const pinned = open.find((s) => s.id === pinnedId);
    if (pinned) return pinned;
  }
  const byNewest = [...open].filter((s) => !s.closedAt).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return byNewest.find((s) => s.mode === "live") ?? byNewest[0] ?? null;
}

// Natürliche 20 oder 1 beim ersten W20 des Wurfs (bei Vorteil/Nachteil der zählende Würfel)
export function rollHighlight(roll: RollResult): "crit" | "fumble" | null {
  const d20 = roll.terms.find((t) => t.sides === 20);
  if (!d20) return null;
  const value = d20.kept ? d20.rolls[d20.kept[0]] : d20.rolls[0];
  if (value === 20) return "crit";
  if (value === 1) return "fumble";
  return null;
}

// Wie lange ein neuer Wurf groß eingeblendet wird
export const ROLL_FLASH_MS = 12_000;
