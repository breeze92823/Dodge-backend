import assert from "assert";

import { earnedBadges } from "../src/boxity.js";
import { BADGES } from "../src/constants.js";

describe("boxity ribbons", () => {
  it("earns ribbons from the save", () => {
    assert.deepStrictEqual(earnedBadges({}), []);
    assert.deepStrictEqual(earnedBadges({ stats: { dodges: 3 }, bestZone: 1 }), ["first_dodge", "zone_1"]);
    assert.strictEqual(earnedBadges({ stats: { dodges: 1, bosses: 1 }, bestZone: 20, rebirths: 2, evolve: 12 }).length, BADGES.length);
  });
});
