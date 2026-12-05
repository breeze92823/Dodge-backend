import assert from "assert";
import type { ColyseusTestServer } from "@colyseus/testing";

import type appConfig from "../src/app.config.js";
import { WorldState } from "../src/rooms/schema/WorldState.js";
import { __setPlayersForTest } from "../src/db.js";
import { fakePlayers, sleep } from "./fakePlayers.js";
import { testServer } from "./server.js";

describe("roster", () => {
  let colyseus: ColyseusTestServer<typeof appConfig>;
  before(async () => (colyseus = await testServer()));
  beforeEach(async () => await colyseus.cleanup());
  afterEach(() => __setPlayersForTest(null));

  it("relays each player's profile picture, bounded", async () => {
    const room = await colyseus.createRoom<WorldState>("world", {});
    const a = await colyseus.connectTo(room, { username: "Ann", pfp: "https://static.bloxity.io/img/pfps/3.png" });
    const b = await colyseus.connectTo(room, { username: "Bo", pfp: "javascript:alert(1)" });
    await sleep(80);
    assert.strictEqual(room.state.players.get(a.sessionId)!.pfp, "https://static.bloxity.io/img/pfps/3.png");
    assert.strictEqual(room.state.players.get(b.sessionId)!.pfp, "", "only http(s) pictures are relayed");
  });

  it("only gives an account to a verified token, never to a claimed id", async () => {
    const fake = fakePlayers([{ _id: "victim", wins: 5, version: 1, updatedAt: new Date() }]);
    fake.release();
    __setPlayersForTest(fake);
    const room = await colyseus.createRoom<WorldState>("world", {});
    const forged = await colyseus.connectTo(room, { userId: "victim" } as any);
    const refused = await colyseus.connectTo(room, { token: "bad", userId: "victim" } as any);
    await sleep(100);
    forged.send("saveProgress", { wins: 999 });
    refused.send("saveProgress", { wins: 999 });
    await sleep(100);
    assert.strictEqual(fake.docs.get("victim")!.wins, 5);
    for (const c of [forged, refused]) {
      const p = room.state.players.get(c.sessionId)!;
      assert.deepStrictEqual([p.signedIn, p.userId], [false, ""]);
    }
    const real = await colyseus.connectTo(room, { token: "victim" });
    await sleep(100);
    assert.strictEqual(room.state.players.get(real.sessionId)!.userId, "victim");
  });
});
