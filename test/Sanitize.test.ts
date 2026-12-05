import assert from "assert";

import { CURRENCY_MAX, FUTURE_MS_MAX, PETS_EQUIPPED, ZONES_MAX } from "../src/constants.js";
import { sanitizeProgress } from "../src/sanitize.js";

describe("sanitizeProgress", () => {
  it("rejects non-objects and bounds numbers", () => {
    assert.strictEqual(sanitizeProgress(null), null);
    assert.strictEqual(sanitizeProgress([1]), null);
    const out = sanitizeProgress({ dodge: 1e40, wins: -5, xp: NaN, rebirths: 3.7, level: 0, evolve: 99, bestZone: 50, starter: "yes", cyber: true, hack: "x" })!;
    assert.strictEqual(out.dodge, CURRENCY_MAX);
    assert.strictEqual(out.wins, 0);
    assert.strictEqual(out.xp, undefined);
    assert.strictEqual(out.rebirths, 3);
    assert.strictEqual(out.level, 1, "level starts at 1");
    assert.strictEqual(out.evolve, 12, "evolve is an EVOLVES index");
    assert.strictEqual(out.bestZone, ZONES_MAX);
    assert.strictEqual(out.starter, undefined);
    assert.strictEqual(out.cyber, true);
    assert.ok(!("hack" in out));
  });

  it("keeps known power-up / ability / form ids and only equips an owned power-up", () => {
    const out = sanitizeProgress({ owned: ["mk0", "volt", "volt", "Bad Id!", "boat", 7], equipped: "volt", ability: "overclock", form: "auto" })!;
    assert.deepStrictEqual(out.owned, ["mk0", "volt"]);
    assert.strictEqual(out.equipped, "volt");
    assert.strictEqual(out.ability, "overclock");
    assert.strictEqual(out.form, "auto");
    assert.strictEqual(sanitizeProgress({ owned: ["mk0"], equipped: "apex" })!.equipped, undefined, "not owned");
    assert.strictEqual(sanitizeProgress({ ability: "fly", form: "dragon" })!.ability, undefined);
    assert.strictEqual(sanitizeProgress({ form: "gold" })!.form, "gold");
  });

  it("keeps well-formed pets, caps the equipped ones and keeps petSeq past every uid", () => {
    const out = sanitizeProgress({
      petSeq: 2,
      pets: [
        { uid: 1, id: "scout", pod: "street", eq: true },
        { uid: 1, id: "buzz", pod: "street", eq: true }, // duplicate uid
        { uid: 2, id: "dragon", pod: "street" }, // unknown pet
        { uid: 3, id: "kitsune", pod: "cyber", eq: true },
        { uid: 4.5, id: "scout", pod: "street" },
        { uid: 7, id: "titan", pod: "chrome", eq: true },
        { uid: 9, id: "comet", pod: "orbital", eq: true },
        "x",
      ],
    })!;
    assert.deepStrictEqual(out.pets, [
      { uid: 1, id: "scout", pod: "street", eq: true },
      { uid: 3, id: "kitsune", pod: "cyber", eq: true },
      { uid: 7, id: "titan", pod: "chrome", eq: true },
      { uid: 9, id: "comet", pod: "orbital", eq: false },
    ]);
    assert.strictEqual(out.pets!.filter((p) => p.eq).length, PETS_EQUIPPED);
    assert.strictEqual(out.petSeq, 9);
  });

  it("bounds chips, boosts, timers and stats to the client's ids", () => {
    const now = 1_000_000;
    const out = sanitizeProgress(
      {
        chips: { servo: 3.9, capacitor: 1, ghost: 5, coil: "x" },
        boosts: { dodge2x: now + 60_000, wins2x: now + 1e12, hack2x: 5 },
        freeCrateAt: -1,
        freeGiftAt: now + 500,
        stats: { dodges: 12, parries: -3, runs: 2.5, hacks: 1 },
      },
      now,
    )!;
    assert.deepStrictEqual(out.chips, { servo: 3, capacitor: 1 });
    assert.deepStrictEqual(out.boosts, { dodge2x: now + 60_000, wins2x: now + FUTURE_MS_MAX });
    assert.strictEqual(out.freeCrateAt, 0);
    assert.strictEqual(out.freeGiftAt, now + 500);
    assert.deepStrictEqual(out.stats, { dodges: 12, parries: 0, runs: 2 });
  });
});
