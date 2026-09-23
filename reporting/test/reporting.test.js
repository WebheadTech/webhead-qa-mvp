import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CallbackAIProvider } from "../src/ai-provider.js";
import { deduplicateFindings } from "../src/dedupe.js";
import { buildReport, screenshotsFromRunner } from "../src/reporter.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.join(currentDir, "..", "samples", "harris-baseline.json");

async function fixture() {
  return JSON.parse(await readFile(fixturePath, "utf8"));
}

test("groups the Harris baseline into the known 12 findings", async () => {
  const input = await fixture();
  const groups = deduplicateFindings(input.findings);
  assert.equal(groups.length, 12);
  assert.deepEqual(
    groups.reduce((counts, group) => ({ ...counts, [group.severity]: (counts[group.severity] || 0) + 1 }), {}),
    { high: 2, medium: 8, low: 2 }
  );
  assert.equal(groups.find((group) => group.id === "HC-003").occurrences, 6);
  assert.equal(groups.find((group) => group.id === "HC-008").occurrences, 3);
});

test("deduplication is stable when observation order changes", async () => {
  const input = await fixture();
  const forward = deduplicateFindings(input.findings);
  const reverse = deduplicateFindings([...input.findings].reverse());
  assert.deepEqual(reverse, forward);
});

test("writes the complete accessible reporting bundle without paid services", async (context) => {
  const input = await fixture();
  const outputDir = await mkdtemp(path.join(os.tmpdir(), "webhead-report-"));
  context.after(() => rm(outputDir, { recursive: true, force: true }));

  const result = await buildReport({
    metadata: input.run,
    findings: input.findings,
    screenshots: input.screenshots,
    outputDir,
    generatedAt: "2026-08-26T20:00:00.000Z",
  });

  const expectedFiles = [
    "executive-dashboard.html",
    "detailed-report.html",
    "findings.csv",
    "summary.json",
    "screenshots-manifest.json",
  ];
  const contents = Object.fromEntries(await Promise.all(expectedFiles.map(async (name) => [name, await readFile(path.join(outputDir, name), "utf8")])));

  assert.equal(result.summary.groupCount, 12);
  assert.equal(result.summary.triage.aiEnabled, false);
  assert.equal(result.summary.triage.aiProvider, "disabled");
  assert.match(contents["executive-dashboard.html"], /^<!doctype html>/);
  assert.match(contents["executive-dashboard.html"], /<html lang="en">/);
  assert.match(contents["executive-dashboard.html"], /href="#main-content"/);
  assert.match(contents["executive-dashboard.html"], /<main id="main-content"/);
  assert.match(contents["executive-dashboard.html"], /Issues requiring action/);
  assert.match(contents["executive-dashboard.html"], /What this means:/);
  assert.match(contents["executive-dashboard.html"], /Recommended fix:/);
  assert.match(contents["executive-dashboard.html"], /Where it was found/);
  assert.match(contents["executive-dashboard.html"], /href="detailed-report\.html"/);
  assert.match(contents["detailed-report.html"], /semantic &lt;header&gt; and &lt;footer&gt;/);
  assert.doesNotMatch(contents["detailed-report.html"], /<script\b/i);
  assert.equal(JSON.parse(contents["summary.json"]).counts.medium, 8);
  assert.equal(JSON.parse(contents["screenshots-manifest.json"]).count, 0);
  assert.equal(contents["findings.csv"].split("\r\n").filter(Boolean).length, 13);
});

test("an explicitly injected local callback can add optional AI enrichment", async (context) => {
  const input = await fixture();
  const outputDir = await mkdtemp(path.join(os.tmpdir(), "webhead-report-ai-"));
  context.after(() => rm(outputDir, { recursive: true, force: true }));
  const provider = new CallbackAIProvider(async ({ groups }) => ({ reviewedGroups: groups.length }), { name: "test-local" });
  const result = await buildReport({ metadata: input.run, findings: input.findings, outputDir, aiProvider: provider });
  assert.equal(result.summary.triage.aiEnabled, true);
  assert.equal(result.summary.triage.aiProvider, "test-local");
  assert.deepEqual(result.summary.triage.aiEnrichment, { reviewedGroups: 12 });
});

test("accepts the nested metadata and screenshot shape emitted by the Webhead runner", async (context) => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), "webhead-report-runner-"));
  context.after(() => rm(outputDir, { recursive: true, force: true }));
  const runnerMetadata = {
    runId: "RUNNER-1",
    intake: { siteName: "Runner Site", baseUrl: "https://example.org", cms: "Drupal", environment: "Production", scope: "Baseline" },
    summary: { pages: 2, bySeverity: { medium: 1 } },
    capabilities: { axe: false, lighthouse: false },
    requestedOptionalChecks: { axe: false, lighthouse: false },
    limitations: ["axe was not requested"],
    pageResults: [{ url: "https://example.org", viewport: "mobile", screenshotPath: "/artifacts/screenshots/01-mobile.png" }]
  };
  const screenshots = screenshotsFromRunner(runnerMetadata);
  const result = await buildReport({
    metadata: runnerMetadata,
    findings: [{ id: "BANNER:mobile:/", ruleId: "BANNER", severity: "medium", category: "accessibility", url: "https://example.org", title: "Banner missing", description: "No banner", source: "dom" }],
    screenshots,
    outputDir,
  });
  assert.equal(result.summary.run.siteName, "Runner Site");
  assert.equal(result.summary.run.pagesTested, 2);
  assert.equal(result.summary.run.overallStatus, "Amber");
  assert.deepEqual(result.summary.run.tools, ["Playwright"]);
  assert.equal(result.screenshotManifest.count, 1);
});

test("escapes imported text and blocks unsafe link schemes", async (context) => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), "webhead-report-escape-"));
  context.after(() => rm(outputDir, { recursive: true, force: true }));
  const result = await buildReport({
    metadata: { runId: "X", siteName: "<img src=x onerror=alert(1)>", baseUrl: "javascript:alert(1)" },
    findings: [{ id: "X-1", ruleId: "x", component: "x", title: "<script>alert(1)</script>", severity: "high", url: "javascript:alert(2)" }],
    outputDir,
  });
  const html = await readFile(result.files.detailed, "utf8");
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert/);
  assert.match(html, /href="#"/);
});
