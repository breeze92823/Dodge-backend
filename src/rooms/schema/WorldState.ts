import { schema, t, type SchemaType } from "@colyseus/schema";

// The live roster: who is in the room. Durable progress lives in Mongo (src/db.ts).
// To sync something new about a player, add a field here and accept it in a WorldRoom message.
export const PlayerState = schema(
  {
    username: t.string().default(""), // verified Boxity name, a guest's is client-reported
    signedIn: t.boolean().default(false), // token verified: only these players are saved
    userId: t.string().default(""), // verified Boxity id ("" = guest), to match chat messages
    pfp: t.string().default(""), // Boxity profile picture URL ("" = none)
    // Presence (presence.ts, `pose` / `look` / `emote`): what the others draw.
    x: t.float64().default(0), // feet position, m
    y: t.float64().default(0),
    z: t.float64().default(0),
    yaw: t.float32().default(0), // heading, rad (PI = facing the gate)
    speed: t.float32().default(0), // m/s
    air: t.boolean().default(false), // jumping / falling
    avatar: t.string().default(""), // Boxity look JSON, "" = default
    form: t.string().default(""), // Dodge form id shown (client FORMS)
    evolve: t.uint8().default(0), // evolve level (implants)
    pets: t.string().default(""), // equipped pet ids "a,b,c"
    emote: t.string().default(""), // playing Boxity emote id, "" = none
    emoteSeq: t.uint16().default(0),
  },
  "PlayerState",
);
export type PlayerState = SchemaType<typeof PlayerState>;

export const WorldState = schema(
  {
    players: t.map(PlayerState), // keyed by sessionId
  },
  "WorldState",
);
export type WorldState = SchemaType<typeof WorldState>;
