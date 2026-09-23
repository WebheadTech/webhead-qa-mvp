#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { discoverPages } from "./discover.mjs";
import { auditSite } from "./audit.mjs";
import { normalizePageFindings, dedupeFindings, finding } from "./findings.mjs";
import { writeReports } from "./reporters.mjs";
import { optionalCapabilities, runLighthouse } from "./optional.mjs";
import { sanitizeSlug, safePageLimit } from "./safety.mjs";

function help() {
  return `Webhead Website QA Runner (read-only)\n\nUsage:\n  node src/cli.mjs https://example.org\n  node src/cli.mjs --config config/harris.example.json\n\nOptions:\n  --output DIR       Artifact directory (default: artifacts/<site>-<timestamp>)\n  --max-pages N      Maximum pages, hard capped at 50 (default: 10)\n  --axe               Run axe when optional package is installed\n  --lighthouse        Run Lighthouse on the base URL when installed\n  --timeout-ms N      Navigation timeout (default: 30000)\n  --settle-ms N       Wait after DOM ready (default: 750)\n  --help              Show this help\n\nSafety: localhost/private IPs are blocked; forms are never submitted.\n`;
}

function parseArgs(argv) {
  const options = { axe: false, lighthouse: false };
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i];
    if (value === "--help" || value === "-h") options.help = true;
    else if (value === "--axe") options.axe = true;
    else if (value === "--lighthouse") options.lighthouse = true;
    else if (value === "--config") options.config = argv[++i];
    else if (value === "--output") options.output = argv[++i];
    else if (value === "--max-pages") options.maxPages = argv[++i];
    else if (value === "--timeout-ms") options.timeoutMs = argv[++i];
    else if (value === "--settle-ms") options.settleMs = argv[++i];
    else if (!value.startsWith("--") && !options.url) options.url = value;
    else throw new Error(`Unknown argument: ${value}`);
  }
  return options;
}

async function loadConfig(args) {
  let config = {};
  if (args.config) config = JSON.parse(await fs.readFile(path.resolve(args.config), "utf8"));
  if (args.url) config.baseUrl = args.url;
  if (args.maxPages) config.maxPages = args.maxPages;
  if (!config.baseUrl && !config.url) throw new Error("Provide a URL or --config file.");
  return config;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { process.stdout.write(help()); return; }
  const config = await loadConfig(args);
  config.maxPages = safePageLimit(config.maxPages);
  const discovered = await discoverPages(config);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outputDir = path.resolve(args.output || path.join("artifacts", `${sanitizeSlug(new URL(discovered.baseUrl).hostname)}-${timestamp}`));
  const capabilities = optionalCapabilities();
  const startedAt = new Date().toISOString();
  process.stdout.write(`Auditing ${discovered.pages.length} page(s) at desktop and mobile viewports...\n`);
  const pageResults = await auditSite(discovered.pages, {
    outputDir,
    timeoutMs: Number.parseInt(args.timeoutMs || "30000", 10),
    settleMs: Number.parseInt(args.settleMs || "750", 10),
    axe: args.axe && capabilities.axe
  });
  const lighthouse = await runLighthouse(
    discovered.baseUrl,
    path.join(outputDir, "lighthouse"),
    args.lighthouse && capabilities.lighthouse
  );
  const findings = dedupeFindings(pageResults.flatMap(normalizePageFindings));
  if (args.axe && capabilities.axe) {
    for (const result of pageResults) {
      for (const violation of result.axe.violations || []) {
        findings.push(finding({
          id: `axe:${violation.id}:${result.viewport}:${new URL(result.url).pathname}`,
          ruleId: violation.id,
          severity: violation.impact === "critical" ? "critical" : violation.impact === "serious" ? "high" : violation.impact === "moderate" ? "medium" : "low",
          category: "accessibility", page: result.url, viewport: result.viewport,
          title: violation.help, evidence: `${violation.nodes.length} node(s): ${violation.description}`,
          recommendation: violation.helpUrl, source: "axe-core"
        }));
      }
    }
  }
  const report = {
    schemaVersion: "1.0", runId: config.runId || `local-${timestamp}`, startedAt, completedAt: new Date().toISOString(),
    intake: { ...config, formSubmissionAllowed: false }, discovery: discovered, capabilities,
    requestedOptionalChecks: { axe: args.axe, lighthouse: args.lighthouse },
    limitations: [
      !args.axe ? "axe was not requested" : !capabilities.axe ? "axe package is not installed" : null,
      !args.lighthouse ? "Lighthouse was not requested" : !capabilities.lighthouse ? "Lighthouse package is not installed" : lighthouse.status !== "complete" ? `Lighthouse did not complete: ${lighthouse.reason || lighthouse.status}` : null,
      "Automated checks do not establish legal or WCAG conformance; manual keyboard and screen-reader review remains required.",
      "Forms were inspected but never filled or submitted."
    ].filter(Boolean),
    summary: {
      pages: discovered.pages.length,
      pageViewportRuns: pageResults.length,
      successfulRuns: pageResults.filter((result) => result.ok).length,
      findings: findings.length,
      bySeverity: findings.reduce((groups, item) => {
        groups[item.severity] = (groups[item.severity] || 0) + 1;
        return groups;
      }, {})
    },
    optionalResults: { lighthouse },
    findings,
    pageResults
  };
  const files = await writeReports(outputDir, report);
  process.stdout.write(`Complete. Run: ${files.run}\nFindings: ${files.findingsJson}\nCSV: ${files.csv}\n`);
}

main().catch((error) => {
  process.stderr.write(`Webhead QA failed: ${error.message}\n`);
  process.exitCode = 1;
});
