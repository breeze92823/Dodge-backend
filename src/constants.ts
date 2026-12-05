// Keep in step with the client's src/config.js by hand.
export const ROOM_MAX_CLIENTS = 50;

// Longest accepted strings.
export const NAME_MAX = 64;
// Profile picture URL (Bloxity `pfp`), relayed so other players can draw it.
export const PFP_MAX_LEN = 512;
// Presence (presence.ts): the Boxity look JSON relayed for the others to draw and the pose bounds (|x|, |y| and z up to `xy` m; z down to -`z` m: The Run's lane
// goes far down -Z; speed in m/s).
export const AVATAR_MAX_LEN = 3000;
export const PRESENCE_PETS_MAX = 3; // equipped pets drawn behind a player
export const POSE_BOUNDS = { xy: 5000, z: 1e6, speed: 200 };

// Colyseus drops the whole connection for a WebSocket message above this (default 4 KB).
export const MAX_PAYLOAD_BYTES = 128 * 1024;

// How long a dropped connection (WiFi blip, backgrounded tab) may reconnect with the same session.
export const RECONNECT_SECONDS = 20;

// Upper bounds for saved values, so a forged payload cannot store a bogus number. Generous
// ceilings, not game rules.
export const CURRENCY_MAX = 1e33; // Dodge, Wins, XP
export const REBIRTHS_MAX = 1e9;
export const LEVEL_MAX = 1e7;
export const STAT_MAX = 1e15; // lifetime counters (save.stats)
// Timestamps the client stores as "ready at" epoch ms (free crate / gift, boost ends): at most
// this far ahead of the server's clock (boosts stack 10-15 min per buy).
export const FUTURE_MS_MAX = 30 * 24 * 60 * 60 * 1000;

// Dodge catalog ids, copied from the client's src/config.js tables. Ids outside these lists are
// dropped from a save, so a table change goes in both projects (see CLAUDE.md).
export const POWER_UP_IDS = ["mk0", "viper", "volt", "ember", "neon", "cobalt", "glacier", "wraith", "sovereign", "apex"] as const; // POWER_UPS
export const EVOLVE_MAX = 12; // EVOLVES.length - 1
export const ABILITY_IDS = ["double_punch", "shock_pulse", "mantis_dash", "holo_decoy", "overclock", "piston_punch", "triple_strike"] as const; // ABILITIES
export const FORM_IDS = ["auto", "human", "augmented", "cyborg", "robot", "gold"] as const; // "auto" + FORMS
export const POD_IDS = ["street", "neon", "chrome", "orbital", "cyber"] as const; // PODS + the store's Cyber bundle ("cyber")
export const PET_IDS = [
  "scout", "buzz", "patch", "glitch", // PETS.street
  "neonfox", "pixel", "synth", "vapor", // PETS.neon
  "chromepup", "goldbug", "mercury", "titan", // PETS.chrome
  "comet", "nebula", "quasar", "singularity", // PETS.orbital
  "kitsune", // PETS.cyber
] as const;
export const CHIP_IDS = ["servo", "coil", "byte", "capacitor"] as const; // CHIPS (The Run's lane chips)
export const BOOST_IDS = ["dodge2x", "wins2x"] as const; // STORE.boosts
export const STAT_IDS = ["dodges", "parries", "runs", "bosses"] as const; // DEFAULTS.stats
export const ZONES_MAX = 20; // RUN.zones
export const PETS_EQUIPPED = 3; // PETS_EQUIPPED
// Owned pets (the client has no cap yet; generous) and chips of one kind.
export const PETS_MAX = 1000;
export const CHIP_COUNT_MAX = 1e9;
// Daily Reward (client DAILY.days): days in one calendar cycle.
export const DAILY_DAYS = 7;

// Spin wheel (client SPIN in config.js; spin.ts): one free spin every SPIN_EVERY_MS, stored up
// to SPIN_CAP; a new player starts with SPIN_START. SPINS_MAX bounds a saved count.
export const SPIN_EVERY_MS = 15 * 60 * 1000;
export const SPIN_CAP = 5;
export const SPIN_START = 1;
export const SPINS_MAX = 1e6;
// The wedges' prizes and odds (weights in %). Ids match the client's SPIN.wedges; the client
// decides what each prize is, the server only which one is won.
export const SPIN_WEDGES = [
  { id: "doubleWins", weight: 35 },
  { id: "wins50", weight: 25 },
  { id: "luck", weight: 35 },
  { id: "wins250", weight: 4.9 },
  { id: "hugePet", weight: 0.1 },
] as const;

// Leaderboards (leaderboard.ts; client src/game/boards.js): the saved doc fields ranked (the hub's
// TOP REBIRTHS / TOP WINS / TOP LEVEL boards), rows per board and how often the lists are re-read
// and re-sent.
export const LEADERBOARD_STATS = ["rebirths", "wins", "level"] as const;
export type LeaderboardStat = (typeof LEADERBOARD_STATS)[number];
export const LEADERBOARD_SIZE = 10;
export const LEADERBOARD_EVERY_MS = 60 * 1000;

// Ids relayed through the roster (presence.ts): plain slugs, so nothing odd is stored.
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

// Boxity (boxity.ts). The slug must match the client's GAME_SLUG; hosting may override it.
export const GAME_SLUG = "dodge";
// Boards declared to Boxity (ids match the client's BOXITY_BOARDS and the saved fields).
export const BOXITY_BOARDS = [
  { id: "wins", label: "Wins", order: "desc", mode: "best", format: "compact", reset: "none" },
  { id: "rebirths", label: "Rebirths", order: "desc", mode: "best", format: "number", reset: "none" },
  { id: "level", label: "Level", order: "desc", mode: "best", format: "number", reset: "none" },
] as const;
export const BOXITY_REPORT_EVERY_MS = 20 * 1000;
// Ribbons shown on the game's Boxity page; keys are permanent. Each is checked against the save.
type Save = { bestZone?: number; rebirths?: number; evolve?: number; stats?: Record<string, number> };
export const BADGES: { key: string; name: string; description: string; icon: string; rarity: string; earned: (s: Save) => boolean }[] = [
  { key: "first_dodge", name: "First Dodge", description: "Dodge your first shot.", icon: "\u26a1", rarity: "common", earned: (s) => (s.stats?.dodges ?? 0) >= 1 },
  { key: "zone_1", name: "Car Vaults", description: "Clear Zone 1 of The Run.", icon: "\ud83d\ude97", rarity: "common", earned: (s) => (s.bestZone ?? 0) >= 1 },
  { key: "first_rebirth", name: "Reborn", description: "Rebirth once.", icon: "\ud83d\udd01", rarity: "uncommon", earned: (s) => (s.rebirths ?? 0) >= 1 },
  { key: "boss", name: "Raid Breaker", description: "Beat the raid boss.", icon: "\ud83e\udd16", rarity: "rare", earned: (s) => (s.stats?.bosses ?? 0) >= 1 },
  { key: "zone_10", name: "Deep Runner", description: "Clear Zone 10 of The Run.", icon: "\ud83c\udfc3", rarity: "epic", earned: (s) => (s.bestZone ?? 0) >= 10 },
  { key: "apex", name: "Apex Chassis", description: "Reach the final evolve.", icon: "\ud83d\udc51", rarity: "legendary", earned: (s) => (s.evolve ?? 0) >= EVOLVE_MAX },
];
