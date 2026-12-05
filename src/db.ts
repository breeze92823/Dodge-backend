import { MongoClient, type Collection } from "mongodb";

import { LEADERBOARD_STATS } from "./constants.js";

// Bloxity Legion hosting injects MONGODB_URI per game+channel -- an isolated database with
// scoped credentials. A local `npm start` normally has no Mongo reachable, so a missing or
// unreachable URI must degrade to "no persistence" rather than crash the room.

// The persisted client state (what `saveProgress` carries, see sanitize.ts). The client keeps
// nothing in the browser: this document is the player's only save.
export interface PlayerDoc {
  _id: string; // Bloxity user id -- see WorldRoom.ts (guests are never saved)
  username?: string; // display name as of the last save
  // The client's src/game/state.js save (DEFAULTS).
  dodge?: number; // the Dodge stat (main currency of training)
  wins?: number; // Wins, the shop currency (every price is in Wins)
  level?: number; // >= 1
  xp?: number; // toward the next level
  rebirths?: number;
  evolve?: number; // EVOLVES index (implants)
  owned?: string[]; // owned power-up ids (client POWER_UPS)
  equipped?: string; // the equipped power-up (an owned one)
  ability?: string; // the E skill (client ABILITIES id)
  form?: string; // "auto" or a FORMS id
  pets?: SavedPet[]; // owned pets, at most PETS_MAX, PETS_EQUIPPED equipped
  petSeq?: number; // last pet uid handed out (>= every owned uid)
  bestZone?: number; // deepest Run zone cleared (`$max`: never drops)
  chips?: Record<string, number>; // banked lane chips, CHIPS id -> count
  boosts?: Record<string, number>; // STORE.boosts id -> end time (epoch ms)
  freeCrateAt?: number; // epoch ms the store's free crate is ready
  freeGiftAt?: number; // epoch ms the free gift is ready
  starter?: boolean; // Starter Pack bought
  cyber?: boolean; // Cyber bundle bought
  auto?: boolean; // AUTO (auto-punch) on
  muted?: boolean; // all sound off
  music?: boolean; // music on
  stats?: Record<string, number>; // lifetime counters: dodges, parries, runs, bosses
  lastSeen?: number; // epoch ms of the last activity
  // Spin wheel (spin.ts): written only by the server's `spin` handler, never by saveProgress.
  spins?: number; // spins ready to use
  spinAt?: number; // epoch ms the next free spin arrives
  // Daily Reward (daily.ts): written by the server only, never by saveProgress.
  dailyDay?: number; // days unlocked this cycle
  dailyLast?: number; // UTC day index of the last unlock
  dailyClaimed?: number[]; // claimed day indexes this cycle
  version: number;
  updatedAt: Date;
}

// One owned pet (client givePet): unique uid, PETS id, the pod it hatched from, equipped.
export interface SavedPet {
  uid: number;
  id: string;
  pod: string;
  eq: boolean;
}

let client: MongoClient | null = null;
let players: Collection<PlayerDoc> | null = null;

export async function connectDb(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn("[db] MONGODB_URI not set -- player progress will not persist");
    return;
  }
  try {
    client = new MongoClient(uri);
    await client.connect();
    // No dbName passed to .db() -- the injected URI already points at this game+channel's database.
    players = client.db().collection<PlayerDoc>("players");
    console.log("[db] connected to MongoDB");
    // The leaderboards sort and count by these (leaderboard.ts).
    for (const stat of LEADERBOARD_STATS) {
      players.createIndex({ [stat]: -1 }).catch((err) => console.warn(`[db] index on ${stat} failed`, err));
    }
  } catch (err) {
    console.warn("[db] connect failed -- player progress will not persist:", err);
    client = null;
    players = null;
  }
}

// Null whenever Mongo is unset/unreachable -- every caller must treat that as "skip persistence".
export function getPlayers(): Collection<PlayerDoc> | null {
  return players;
}

// Test-only seam: exercise the save/load logic against an in-memory fake collection.
export function __setPlayersForTest(fake: Collection<PlayerDoc> | null): void {
  players = fake;
}
