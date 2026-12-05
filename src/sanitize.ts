import {
  ABILITY_IDS, BOOST_IDS, CHIP_COUNT_MAX, CHIP_IDS, CURRENCY_MAX, EVOLVE_MAX, FORM_IDS, FUTURE_MS_MAX, LEVEL_MAX,
  PET_IDS, PETS_EQUIPPED, PETS_MAX, POD_IDS, POWER_UP_IDS, REBIRTHS_MAX, STAT_IDS, STAT_MAX, ZONES_MAX,
} from "./constants.js";
import type { PlayerDoc, SavedPet } from "./db.js";

export function finite(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
export function clampNum(v: number, max: number): number {
  return Math.min(max, Math.max(0, v));
}
export function clampInt(v: number, max: number, min = 0): number {
  return Math.min(max, Math.max(min, Math.floor(v)));
}
function isObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
const oneOf = <T extends string>(list: readonly T[]) => (v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);
const isPowerUp = oneOf(POWER_UP_IDS);
const isAbility = oneOf(ABILITY_IDS);
const isForm = oneOf(FORM_IDS);
const isPet = oneOf(PET_IDS);
const isPod = oneOf(POD_IDS);

// Owned power-up ids: known ids only, no duplicates.
export function sanitizeOwned(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isPowerUp))];
}

// Owned pets { uid, id, pod, eq }: known pet / pod ids, unique positive integer uids, at most
// PETS_MAX, and no more than PETS_EQUIPPED equipped (the extra ones are unequipped, never dropped).
export function sanitizePets(raw: unknown): SavedPet[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedPet[] = [];
  const uids = new Set<number>();
  let equipped = 0;
  for (const p of raw) {
    if (out.length >= PETS_MAX) break;
    if (!isObject(p) || !isPet(p.id) || !isPod(p.pod)) continue;
    const uid = p.uid;
    if (!Number.isInteger(uid) || (uid as number) < 1 || (uid as number) > Number.MAX_SAFE_INTEGER || uids.has(uid as number)) continue;
    uids.add(uid as number);
    const eq = p.eq === true && equipped < PETS_EQUIPPED;
    if (eq) equipped++;
    out.push({ uid: uid as number, id: p.id, pod: p.pod, eq });
  }
  return out;
}

// { id: n } maps over a fixed id list: whole, bounded, non-negative numbers; unknown ids dropped.
function countMap(raw: unknown, ids: readonly string[], max: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObject(raw)) return out;
  for (const id of ids) if (finite(raw[id])) out[id] = clampInt(raw[id] as number, max);
  return out;
}

// An epoch-ms "ready at" / "ends at" time: not negative, at most FUTURE_MS_MAX past the server's clock.
const futureMs = (v: number, now: number) => clampInt(v, now + FUTURE_MS_MAX);

// The game is client-authoritative -- no server-side gameplay validation. What IS enforced:
// shape and bounds (the ids from the client's config.js tables), so a malformed payload can never
// corrupt this player's own Mongo document. A forged number can only ever affect the sender's own save.
// The shape is the client's src/game/state.js DEFAULTS (SERVER_KEYS): the client stores nothing itself.
export function sanitizeProgress(raw: unknown, now = Date.now()): Partial<PlayerDoc> | null {
  if (!isObject(raw)) return null;
  const out: Partial<PlayerDoc> = {};

  if (finite(raw.dodge)) out.dodge = clampNum(raw.dodge, CURRENCY_MAX);
  if (finite(raw.wins)) out.wins = clampNum(raw.wins, CURRENCY_MAX);
  if (finite(raw.level)) out.level = clampInt(raw.level, LEVEL_MAX, 1);
  if (finite(raw.xp)) out.xp = clampNum(raw.xp, CURRENCY_MAX);
  if (finite(raw.rebirths)) out.rebirths = clampInt(raw.rebirths, REBIRTHS_MAX);
  if (finite(raw.evolve)) out.evolve = clampInt(raw.evolve, EVOLVE_MAX);

  // Power-ups: the equipped one must be owned (when this save carries the list).
  if (raw.owned !== undefined) out.owned = sanitizeOwned(raw.owned);
  if (isPowerUp(raw.equipped) && (!out.owned || out.owned.includes(raw.equipped))) out.equipped = raw.equipped;
  if (isAbility(raw.ability)) out.ability = raw.ability;
  if (isForm(raw.form)) out.form = raw.form;

  if (raw.pets !== undefined) out.pets = sanitizePets(raw.pets);
  if (finite(raw.petSeq)) out.petSeq = clampInt(raw.petSeq, Number.MAX_SAFE_INTEGER);
  // The next pet uid must never reuse an owned one.
  if (out.pets?.length) out.petSeq = Math.max(out.petSeq ?? 0, ...out.pets.map((p) => p.uid));

  if (finite(raw.bestZone)) out.bestZone = clampInt(raw.bestZone, ZONES_MAX);
  if (raw.chips !== undefined) out.chips = countMap(raw.chips, CHIP_IDS, CHIP_COUNT_MAX);

  if (raw.boosts !== undefined) {
    const boosts: Record<string, number> = {};
    const b = isObject(raw.boosts) ? raw.boosts : {};
    for (const id of BOOST_IDS) boosts[id] = finite(b[id]) ? futureMs(b[id] as number, now) : 0;
    out.boosts = boosts;
  }
  if (finite(raw.freeCrateAt)) out.freeCrateAt = futureMs(raw.freeCrateAt, now);
  if (finite(raw.freeGiftAt)) out.freeGiftAt = futureMs(raw.freeGiftAt, now);
  if (typeof raw.starter === "boolean") out.starter = raw.starter;
  if (typeof raw.cyber === "boolean") out.cyber = raw.cyber;
  if (typeof raw.auto === "boolean") out.auto = raw.auto;
  if (typeof raw.muted === "boolean") out.muted = raw.muted;
  if (typeof raw.music === "boolean") out.music = raw.music;
  if (raw.stats !== undefined) out.stats = countMap(raw.stats, STAT_IDS, STAT_MAX);
  if (finite(raw.lastSeen)) out.lastSeen = clampInt(raw.lastSeen, now + 10 * 60 * 1000);
  return out;
}
