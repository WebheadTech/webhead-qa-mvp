import test from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "../src/reporters.mjs";
import { finding } from "../src/findings.mjs";

test("writes RFC-style escaped CSV cells", () => {
  const csv = toCsv([{ id: "one", ruleId: "one", severity: "high", category: "a11y", url: "https://example.org", viewport: "mobile", title: "A, B", description: "uses \"quotes\"", recommendation: "fix", needsReview: true, source: "dom", status: "open" }]);
  assert.match(csv, /"A, B"/);
  assert.match(csv, /"uses ""quotes"""/);
});

test("preserves an explicit accessibility rule identifier", () => {
  const item = finding({
    id: "axe:color-contrast:desktop:/",
    ruleId: "color-contrast",
    severity: "high",
    category: "accessibility",
    page: "https://example.org/",
    title: "Color contrast",
    evidence: "Example",
    recommendation: "Increase contrast",
    source: "axe-core"
  });
  assert.equal(item.ruleId, "color-contrast");
});
