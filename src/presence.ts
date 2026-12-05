import { AVATAR_MAX_LEN, ID_PATTERN, POSE_BOUNDS, PRESENCE_PETS_MAX } from "./constants.js";
import type { PlayerState } from "./rooms/schema/WorldState.js";

// Presence: what the other clients need to draw a player (client src/game/remotePlayers.js).
// Relayed through the roster as sent, only bounded here -- like the rest of the game it is
// client-authoritative and purely cosmetic.

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const isId = (v: unknown): v is string => typeof v === "string" && ID_PATTERN.test(v);
const record = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);

// `pose` { x, y, z, yaw, speed, air }: feet position (m), heading (rad), ground speed (m/s).
export function applyPose(p: PlayerState, msg: unknown): void {
  const m = record(msg);
  if (!m) return;
  const b = POSE_BOUNDS;
  if (finite(m.x)) p.x = clamp(m.x, -b.xy, b.xy);
  if (finite(m.y)) p.y = clamp(m.y, -b.xy, b.xy);
  if (finite(m.z)) p.z = clamp(m.z, -b.z, b.xy);
  if (finite(m.yaw)) p.yaw = Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw));
  if (finite(m.speed)) p.speed = clamp(m.speed, 0, b.speed);
  if (typeof m.air === "boolean") p.air = m.air;
}

// `look` { avatar, form, evolve, pets }: the Boxity look as an opaque JSON string (ids and
// proportions, never parsed here; "" = default), the Dodge form + evolve level, equipped pet ids.
export function applyLook(p: PlayerState, msg: unknown): void {
  const m = record(msg);
  if (!m) return;
  if (typeof m.avatar === "string" && m.avatar.length <= AVATAR_MAX_LEN) p.avatar = m.avatar;
  if (m.form === "" || isId(m.form)) p.form = m.form as string;
  if (finite(m.evolve)) p.evolve = clamp(Math.floor(m.evolve), 0, 255);
  if (Array.isArray(m.pets)) p.pets = m.pets.filter(isId).slice(0, PRESENCE_PETS_MAX).join(",");
}

// `emote` { id }: a Boxity emote catalogue id ("" = stop). The counter restarts a repeat.
export function applyEmote(p: PlayerState, msg: unknown): void {
  const id = record(msg)?.id;
  if (id !== "" && !isId(id)) return;
  p.emote = id;
  p.emoteSeq = (p.emoteSeq + 1) % 65536;
}
