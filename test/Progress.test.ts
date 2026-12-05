import assert from "assert";
import type { ColyseusTestServer } from "@colyseus/testing";

import type appConfig from "../src/app.config.js";
import { WorldState } from "../src/rooms/schema/WorldState.js";
import { __setPlayersForTest } from "../src/db.js";
import { fakePlayers, sleep } from "./fakePlayers.js";
import { testServer } from "./server.js";

describe("progress", () => {
  let colyseus: ColyseusTestServer<typeof appConfig>;
  before(async () => (colyseus = await testServer()));
  beforeEach(async () => await colyseus.cleanup());
  afterEach(() => __setPlayersForTest(null));

  it("sends a saved player their progress and saves what they send back", async () => {
    const fake = fakePlayers([{ _id: "u1", wins: 5000, dodge: 80, chips: { servo: 2 }, owned: ["mk0", "viper"], equipped: "viper", bestZone: 3, version: 1, updatedAt: new Date() }]);
    __setPlayersForTest(fake);
    const room = await colyseus.createRoom<WorldState>("world", {});
    const c = await colyseus.connectTo(room, { token: "u1", username: "Ann" });
    let got: any = null;
    c.onMessage("progress", (m: any) => (got = m));
    fake.release();
    await sleep(150);
    assert.strictEqual(got?.wins, 5000);
    assert.deepStrictEqual(got?.chips, { servo: 2 });
    assert.deepStrictEqual(got?.owned, ["mk0", "viper"]);
    assert.strictEqual(got?.equipped, "viper");

    c.send("saveProgress", { wins: 7000, dodge: 1234, chips: { servo: 3, coil: 1 }, bestZone: 1, owned: ["mk0", "viper", "volt"], equipped: "volt", hack: 1 });
    await sleep(150);
    const doc = fake.docs.get("u1")! as any;
    assert.strictEqual(doc.wins, 7000);
    assert.strictEqual(doc.dodge, 1234);
    assert.deepStrictEqual(doc.chips, { servo: 3, coil: 1 });
    assert.strictEqual(doc.equipped, "volt");
    assert.strictEqual(doc.bestZone, 3, "the deepest zone cleared never goes down");
    assert.strictEqual(doc.username, "Ann");
    assert.ok(!("hack" in doc));
  });

  it("gives a reloaded client back the Dodge save it sent (client state.js SERVER_KEYS)", async () => {
    const fake = fakePlayers();
    fake.release();
    __setPlayersForTest(fake);
    const room = await colyseus.createRoom<WorldState>("world", {});
    const first = await colyseus.connectTo(room, { token: "r1", username: "Cy" });
    first.onMessage("noProgress", () => {});
    await sleep(150);
    const snap = {
      dodge: 4200, wins: 310, level: 7, xp: 12.5, rebirths: 1, evolve: 2, owned: ["mk0", "viper"], equipped: "viper",
      ability: "shock_pulse", form: "auto", pets: [{ uid: 1, id: "scout", pod: "street", eq: true }], petSeq: 1, bestZone: 1,
      chips: { servo: 2, capacitor: 1 }, boosts: { dodge2x: 0, wins2x: 0 }, freeCrateAt: 0, freeGiftAt: 0, starter: false, cyber: false,
      auto: true, muted: true, music: false,
      stats: { dodges: 50, parries: 2, runs: 3, bosses: 0 },
    };
    first.send("saveProgress", snap);
    await sleep(150);
    await first.leave();
    await sleep(100);

    // A reload: the emptied room is gone, so this is a new room on the same database.
    const reloaded = fakePlayers([...fake.docs.values()]); // same docs, read gated again
    __setPlayersForTest(reloaded);
    const room2 = await colyseus.createRoom<WorldState>("world", {});
    const again = await colyseus.connectTo(room2, { token: "r1", username: "Cy" });
    let got: any = null;
    again.onMessage("progress", (m: any) => (got = m));
    reloaded.release();
    await sleep(150);
    const { serverTime, ...saved } = got ?? {};
    assert.ok(serverTime);
    assert.deepStrictEqual({ ...saved, lastSeen: undefined }, { ...snap, lastSeen: undefined });
  });

  it("creates a new account's save and never saves a guest", async () => {
    const fake = fakePlayers();
    __setPlayersForTest(fake);
    const room = await colyseus.createRoom<WorldState>("world", {});
    const c = await colyseus.connectTo(room, { token: "new1" });
    let none = false;
    c.onMessage("noProgress", () => (none = true));
    fake.release();
    await sleep(150);
    assert.ok(none);
    c.send("saveProgress", { wins: 10 });
    await sleep(150);
    assert.strictEqual(fake.docs.get("new1")?.wins, 10);

    const guest = await colyseus.connectTo(room, { userId: "guest-abc" });
    guest.onMessage("noProgress", () => {});
    await sleep(150);
    guest.send("saveProgress", { wins: 99 });
    await sleep(150);
    assert.strictEqual(fake.docs.size, 1, "a guest is never written");
    assert.strictEqual(room.state.players.get(guest.sessionId)?.signedIn, false);
  });

  it("loads the new identity when a guest signs in mid-session", async () => {
    const fake = fakePlayers([{ _id: "u2", wins: 42, version: 1, updatedAt: new Date() }]);
    __setPlayersForTest(fake);
    const room = await colyseus.createRoom<WorldState>("world", {});
    const c = await colyseus.connectTo(room, { userId: "guest-x" });
    let got: any = null;
    c.onMessage("noProgress", () => {});
    c.onMessage("progress", (m: any) => (got = m));
    fake.release();
    await sleep(150);
    c.send("identify", { token: "u2", username: "Bea" });
    await sleep(150);
    assert.strictEqual(got?.wins, 42);
    assert.strictEqual(room.state.players.get(c.sessionId)?.signedIn, true);
  });

  it("keeps saving off when the save could not be read", async () => {
    const fake = fakePlayers([{ _id: "u3", wins: 1e9, version: 1, updatedAt: new Date() }]);
    (fake as any).findOne = async () => {
      await fake.gate;
      throw new Error("down");
    };
    __setPlayersForTest(fake);
    const room = await colyseus.createRoom<WorldState>("world", {});
    const c = await colyseus.connectTo(room, { token: "u3" });
    let failed = false;
    c.onMessage("serverError", () => (failed = true));
    fake.release();
    await sleep(150);
    assert.ok(failed);
    c.send("saveProgress", { wins: 0 });
    await sleep(150);
    assert.strictEqual(fake.docs.get("u3")!.wins, 1e9, "the unread save is never overwritten");
  });
});
