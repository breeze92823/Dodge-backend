// Everything this server asks Boxity (docs.bloxity.io/#html5): who a player really
// is, leaderboard scores, ribbons (badges) and rewarded-ad proofs. Boxity hosting
// injects the BLOXITY_* variables; the URL falls back to prod only when none was
// told. Without a report token (local runs) reporting is simply off.
import { BADGES, BOXITY_BOARDS, BOXITY_REPORT_EVERY_MS, GAME_SLUG } from "./constants.js";
import type { PlayerDoc } from "./db.js";

export interface BoxityUser {
  _id: string;
  username?: string;
  displayName?: string;
  pfp?: string;
}

const apiUrl = () => process.env.BLOXITY_API_URL || "https://api.bloxity.io";
const gameSlug = () => process.env.BLOXITY_GAME_SLUG || GAME_SLUG;

async function post(path: string, body: unknown, token?: string): Promise<Response> {
  return fetch(`${apiUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
}

// --- Identity ----------------------------------------------------------------
// The account behind a player's token, null when the token is refused (a guest).
// Throws when Boxity can't be asked: the caller must not guess.
export type Verifier = (token: string) => Promise<BoxityUser | null>;

const verifyWithBoxity: Verifier = async (token) => {
  const res = await post("/v1/auth/game-token/verify", { gameSlug: gameSlug() }, token);
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`token verify: HTTP ${res.status}`);
  const body = (await res.json()) as { valid?: boolean; user?: BoxityUser };
  return body.valid !== false && typeof body.user?._id === "string" ? body.user : null;
};

let verifier: Verifier = verifyWithBoxity;
export const verifyToken: Verifier = (token) => verifier(token);
// Test-only seam.
export function __setVerifierForTest(fake: Verifier | null): void {
  verifier = fake ?? verifyWithBoxity;
}

// --- Hosted reporting (leaderboards, ribbons) ----------------------------------
const hosted = () => {
  const token = process.env.BLOXITY_REPORT_TOKEN;
  const id = process.env.BLOXITY_GAME_ID;
  return token && id ? { token, id } : null;
};
const legionId = (userId: string) => (userId.startsWith("legion_") ? userId : `legion_${userId}`);

async function report(path: (id: string) => string, body: Record<string, unknown>): Promise<unknown> {
  const h = hosted();
  if (!h) return null;
  const res = await post(path(h.id), body, h.token);
  if (!res.ok) throw new Error(`${path(h.id)}: HTTP ${res.status}`);
  return res.json();
}

// Scores waiting to be sent: user -> latest values.
const pending = new Map<string, Record<string, number>>();
let timer: NodeJS.Timeout | null = null;

export async function flushScores(): Promise<void> {
  if (!pending.size) return;
  const batch = [...pending].slice(0, Math.floor(200 / BOXITY_BOARDS.length));
  for (const [userId] of batch) pending.delete(userId);
  const scores = batch.flatMap(([userId, values]) => Object.entries(values).map(([board, score]) => ({ board, userId: legionId(userId), score })));
  try {
    await report((id) => `/v1/leaderboards/hosted/${id}/report`, { boards: BOXITY_BOARDS, scores });
  } catch (err) {
    console.warn("[boxity] leaderboard report failed", err);
  }
}

function queueScores(userId: string, doc: Partial<PlayerDoc>): void {
  const values: Record<string, number> = {};
  for (const b of BOXITY_BOARDS) {
    const v = Number(doc[b.id]);
    if (v > 0) values[b.id] = v;
  }
  if (!Object.keys(values).length) return;
  pending.set(userId, { ...pending.get(userId), ...values });
  if (!timer) {
    timer = setInterval(() => void flushScores(), BOXITY_REPORT_EVERY_MS);
    timer.unref();
  }
}

// The ribbons a save has earned.
export function earnedBadges(doc: Partial<PlayerDoc>): string[] {
  return BADGES.filter((b) => b.earned(doc)).map((b) => b.key);
}

let declared: Promise<unknown> | null = null;
const declareBadges = () =>
  (declared ??= report((id) => `/v1/game-badges/hosted/${id}/declare`, {
    gameSlug: process.env.BLOXITY_GAME_SLUG || undefined,
    badges: BADGES.map(({ key, name, description, icon, rarity }) => ({ key, name, description, icon, rarity })),
  }).catch((err) => {
    declared = null; // try again with the next player
    throw err;
  }));

// What each player is known to have (this process).
const owned = new Map<string, Set<string>>();

// On join (`fresh`) and after every save: reports scores and gives new ribbons.
export async function reportProgress(userId: string, doc: Partial<PlayerDoc>, fresh = false): Promise<void> {
  if (!hosted() || !userId) return;
  queueScores(userId, doc);
  const uid = legionId(userId);
  try {
    await declareBadges();
    if (fresh || !owned.has(uid)) {
      const res = (await report((id) => `/v1/game-badges/hosted/${id}/owned`, { userIds: [uid] })) as { owned?: Record<string, string[]> } | null;
      owned.set(uid, new Set(res?.owned?.[uid] ?? res?.owned?.[userId] ?? []));
    }
    const has = owned.get(uid)!;
    const awards = earnedBadges(doc).filter((k) => !has.has(k));
    if (!awards.length) return;
    for (const k of awards) has.add(k);
    await report((id) => `/v1/game-badges/hosted/${id}/award`, { awards: awards.map((key) => ({ userId: uid, key })) }).catch((err) => {
      for (const k of awards) has.delete(k);
      throw err;
    });
  } catch (err) {
    console.warn("[boxity] ribbons failed", err);
  }
}

// --- Rewarded ads --------------------------------------------------------------
// Boxity's single-use proof that an ad was watched. False when refused or unreachable.
export async function verifyAdReward(rewardToken: unknown): Promise<boolean> {
  if (typeof rewardToken !== "string" || !rewardToken || rewardToken.length > 2048) return false;
  try {
    const res = await post("/v1/ads/reward/verify", { gameSlug: gameSlug(), rewardToken });
    return res.ok && ((await res.json()) as { valid?: boolean }).valid === true;
  } catch (err) {
    console.warn("[boxity] ad reward verify failed", err);
    return false;
  }
}
