import { ColyseusTestServer, boot } from "@colyseus/testing";

import appConfig from "../src/app.config.js";
import { __setVerifierForTest } from "../src/boxity.js";

// Tests never call Boxity: a token is the user id it stands for ("bad" is refused).
__setVerifierForTest(async (token) => (token === "bad" ? null : { _id: token }));

// One test server for every test file: booting appConfig twice in one mocha run breaks the second
// boot. Mocha's --exit tears it down at the end.
let server: Promise<ColyseusTestServer<typeof appConfig>> | null = null;
export const testServer = () => (server ??= boot(appConfig));
