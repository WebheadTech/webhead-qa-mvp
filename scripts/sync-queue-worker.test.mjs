import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { pollOnce } from "./sync-queue-worker.mjs";

async function temporaryLibrary() {
  return fs.mkdtemp(path.join(os.tmpdir(), "webhead-sync-worker-"));
}

test("creates the complete synced-library folder layout", async (t) => {
  const root = await temporaryLibrary();
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  const heartbeat = await pollOnce(root, { minimumAge: 0 });

  assert.equal(heartbeat.processed, 0);
  for (const folder of ["Queue/Pending", "Queue/Processing", "Queue/Done", "Queue/Failed", "Results", "Reports", "Status"]) {
    assert.equal((await fs.stat(path.join(root, folder))).isDirectory(), true);
  }
});

test("rejects an invalid job exactly once and emits a result", async (t) => {
  const root = await temporaryLibrary();
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await pollOnce(root, { minimumAge: 0 });
  await fs.writeFile(path.join(root, "Queue", "Pending", "bad.job.json"), JSON.stringify({
    listItemId: 42,
    runId: "INVALID-001",
    websiteUrl: "http://localhost:3000",
  }));

  const first = await pollOnce(root, { minimumAge: 0 });
  const second = await pollOnce(root, { minimumAge: 0 });

  assert.equal(first.outcomes[0].outcome, "failed");
  assert.equal(second.processed, 0);
  const result = JSON.parse(await fs.readFile(path.join(root, "Results", "INVALID-001.result.json"), "utf8"));
  assert.equal(result.status, "Failed");
  assert.match(result.errorMessage, /HTTPS/);
  assert.equal((await fs.stat(path.join(root, "Queue", "Failed", "bad.job.json"))).isFile(), true);
});

test("skips a duplicate run ID that already has a result", async (t) => {
  const root = await temporaryLibrary();
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await pollOnce(root, { minimumAge: 0 });
  const job = {
    listItemId: "77",
    runId: "ALREADY-DONE",
    websiteUrl: "https://example.com/",
  };
  await fs.writeFile(path.join(root, "Results", "ALREADY-DONE.result.json"), JSON.stringify({ status: "Human Review" }));
  await fs.writeFile(path.join(root, "Queue", "Pending", "duplicate.job.json"), JSON.stringify(job));

  const heartbeat = await pollOnce(root, { minimumAge: 0 });

  assert.equal(heartbeat.outcomes[0].outcome, "duplicate-skipped");
  assert.equal((await fs.stat(path.join(root, "Queue", "Done", "duplicate.job.json"))).isFile(), true);
});

test("accepts the live SharePoint trigger body and derives the run ID from the file name", async (t) => {
  const root = await temporaryLibrary();
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await pollOnce(root, { minimumAge: 0 });
  const rawTriggerBody = {
    ID: 88,
    Title: "Harris Center",
    field_1: "https://www.theharriscenter.org/",
    field_2: "The Harris Center",
    field_3: "Drupal",
    field_4: "Production",
    field_6: "Baseline",
    field_7: "/\n/services",
    field_8: false,
    field_10: true,
    field_12: "Desktop Chrome, Mobile",
    field_14: "Pilot",
    field_16: "",
  };
  const runId = "WH-FLOW-88";
  await fs.writeFile(path.join(root, "Results", `${runId}.result.json`), JSON.stringify({ status: "Human Review" }));
  await fs.writeFile(path.join(root, "Queue", "Pending", `${runId}.job.json`), JSON.stringify(rawTriggerBody));

  const heartbeat = await pollOnce(root, { minimumAge: 0 });

  assert.deepEqual(heartbeat.outcomes[0], {
    outcome: "duplicate-skipped",
    runId,
    listItemId: "88",
  });
  assert.equal((await fs.stat(path.join(root, "Queue", "Done", `${runId}.job.json`))).isFile(), true);
});
