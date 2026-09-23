import assert from "node:assert/strict";
import test from "node:test";

import { shouldRecordConsoleError } from "../src/audit.mjs";

test("filters only the runner-generated blocked-request inspector message", () => {
  assert.equal(
    shouldRecordConsoleError("Failed to load resource: net::ERR_BLOCKED_BY_CLIENT.Inspector"),
    false,
  );
  assert.equal(
    shouldRecordConsoleError("Cannot set properties of null (setting 'onclick')"),
    true,
  );
  assert.equal(
    shouldRecordConsoleError("Failed to load resource: net::ERR_FAILED"),
    true,
  );
});
