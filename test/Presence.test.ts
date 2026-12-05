import assert from "assert";
import type { ColyseusTestServer } from "@colyseus/testing";

import type appConfig from "../src/app.config.js";
import { WorldState } from "../src/rooms/schema/WorldState.js";
import { AVATAR_MAX_LEN, POSE_BOUNDS, PRESENCE_PETS_MAX } from "../src/constants.js";
import { sleep } from "./fakePlayers.js";
import { testServer } from "./server.js";

describe("presence", () => {
  let colyseus: ColyseusTestServer<typeof appConfig>;
  before(async () => (colyseus = await testServer()));
  beforeEach(async () => await colyseus.cleanup());

  it("takes the pose and look from the join options", async () => {
    const room = await colyseus.createRoom<WorldState>("world", {});
    const a = await colyseus.connectTo(room, {
      pose: { x: 3, y: 0.5, z: -900, yaw: Math.PI, speed: 4, air: true },
      look: { avatar: '{"equipped":{}}', form: "robot", evolve: 8, pets: ["scout", "buzz"] },
    });
    await sleep(80);
    const p = room.state.players.get(a.sessionId)!;
    assert.deepStrictEqual([p.x, p.y, p.z, p.speed, p.air], [3, 0.5, -900, 4, true]);
    assert.ok(Math.abs(Math.abs(p.yaw) - Math.PI) < 1e-5);
    assert.deepStrictEqual([p.avatar, p.form, p.evolve, p.pets], ['{"equipped":{}}', "robot", 8, "scout,buzz"]);
  });

  it("bounds poses, looks and emotes and relays them to the others", async () => {
    const room = await colyseus.createRoom<WorldState>("world", {});
    const a = await colyseus.connectTo(room, {});
    const b = await colyseus.connectTo(room, {});
    await sleep(80);
    a.send("pose", { x: 1e9, y: "high", z: -1e12, yaw: 7, speed: -3 });
    a.send("look", { avatar: "x".repeat(AVATAR_MAX_LEN + 1), form: "Bad Id!", pets: ["a", "Bad Id!", "b", "c", "d", "e"] });
    a.send("emote", { id: "000000000000000000000e01" });
    a.send("emote", { id: "Bad Id!" });
    await sleep(120);
    const p = room.state.players.get(a.sessionId)!;
    assert.strictEqual(p.x, POSE_BOUNDS.xy);
    assert.strictEqual(p.y, 0, "a non-number is ignored");
    assert.strictEqual(p.z, -POSE_BOUNDS.z);
    assert.ok(Math.abs(p.yaw - Math.atan2(Math.sin(7), Math.cos(7))) < 1e-5, "yaw wrapped to -PI..PI");
    assert.strictEqual(p.speed, 0);
    assert.deepStrictEqual([p.avatar, p.form], ["", ""], "oversized / malformed values are ignored");
    assert.strictEqual(p.pets.split(",").length, PRESENCE_PETS_MAX);
    assert.deepStrictEqual([p.emote, p.emoteSeq], ["000000000000000000000e01", 1]);

    // b's synced copy of the roster sees a's presence.
    const seen = (b.state as any).players.get(a.sessionId);
    assert.strictEqual(seen.emote, "000000000000000000000e01");
    assert.strictEqual(seen.x, POSE_BOUNDS.xy);
  });
});
