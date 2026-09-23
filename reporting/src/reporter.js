import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DisabledAIProvider } from "./ai-provider.js";
import { countBySeverity, deduplicateFindings } from "./dedupe.js";
import { findingsCsv } from "./csv.js";
import { renderDetailed, renderExecutive } from "./render.js";

function normalizeRun(metadata = {}, groups = []) {
  const intake = metadata.intake || metadata;
  const choiceValue = (value, fallback) => {
    if (value && typeof value === "object") return value.Value || value.value || fallback;
    return value || fallback;
  };
  const pageCount = new Set(groups.flatMap((group) => group.affectedPages)).size;
  const suppliedCounts = metadata.summary?.bySeverity || {};
  const inferredStatus = suppliedCounts.critical > 0
    ? "Red"
    : (suppliedCounts.high > 0 || suppliedCounts.medium > 0) ? "Amber" : "Green";
  const capabilityTools = metadata.capabilities
    ? [
        "Playwright",
        metadata.requestedOptionalChecks?.axe && metadata.capabilities.axe ? "axe-core" : null,
        metadata.requestedOptionalChecks?.lighthouse && metadata.capabilities.lighthouse ? "Lighthouse" : null,
      ].filter(Boolean)
    : [];
  return {
    runId: metadata.runId || metadata.id || "UNASSIGNED",
    siteName: intake.siteName || intake.name || "Unnamed website",
    baseUrl: intake.baseUrl || intake.url || metadata.discovery?.baseUrl || "",
    cms: choiceValue(intake.cms, "Unknown"),
    environment: choiceValue(intake.environment, "Unknown"),
    scope: choiceValue(intake.scope, "Baseline"),
    startedAt: metadata.startedAt || "",
    completedAt: metadata.completedAt || "",
    pagesTested: metadata.pagesTested ?? metadata.summary?.pages ?? pageCount,
    overallStatus: metadata.overallStatus || metadata.result || (metadata.summary?.bySeverity ? inferredStatus : "Review"),
    overallMessage: metadata.overallMessage || (typeof metadata.summary === "string" ? metadata.summary : "Review the grouped findings and required human checks."),
    tools: Array.isArray(metadata.tools) ? metadata.tools : capabilityTools,
    limitations: Array.isArray(metadata.limitations) ? metadata.limitations : [],
    readiness: Array.isArray(metadata.readiness) ? metadata.readiness : [],
  };
}

export function screenshotsFromRunner(metadata = {}) {
  if (!Array.isArray(metadata.pageResults)) return [];
  return metadata.pageResults
    .filter((result) => result.screenshotPath)
    .map((result, index) => ({
      id: `SHOT-${String(index + 1).padStart(3, "0")}`,
      path: result.screenshotPath,
      pageUrl: result.url,
      viewport: result.viewport,
      description: `${result.viewport || "Page"} capture for ${result.url || "audited page"}`,
    }));
}

function screenshotManifest(input, runId) {
  const source = Array.isArray(input) ? input : [];
  const items = source.map((item, index) => ({
    id: item.id || `SHOT-${String(index + 1).padStart(3, "0")}`,
    path: item.path || item.file || "",
    pageUrl: item.pageUrl || item.url || "",
    viewport: typeof item.viewport === "string"
      ? item.viewport
      : item.viewport ? `${item.viewport.width}x${item.viewport.height}` : "",
    description: item.description || item.alt || "",
    findingIds: Array.isArray(item.findingIds) ? item.findingIds : [],
    sha256: item.sha256 || "",
  }));
  return { schemaVersion: 1, runId, count: items.length, items };
}

export async function buildReport({ metadata = {}, findings = [], screenshots = [], outputDir, aiProvider = new DisabledAIProvider(), generatedAt } = {}) {
  if (!outputDir) throw new Error("outputDir is required");
  if (!Array.isArray(findings)) throw new TypeError("findings must be an array");

  const groups = deduplicateFindings(findings);
  const run = normalizeRun(metadata, groups);
  const counts = countBySeverity(groups);
  const manifest = screenshotManifest(screenshots, run.runId);
  const generated = generatedAt || new Date().toISOString();
  const uniquePages = new Set(groups.flatMap((group) => group.affectedPages)).size;

  let aiEnrichment = null;
  if (aiProvider?.enabled) {
    aiEnrichment = await aiProvider.enrich({ run: structuredClone(run), groups: structuredClone(groups) });
  }

  const summary = {
    schemaVersion: 1,
    generatedAt: generated,
    run,
    rawFindingCount: findings.length,
    groupCount: groups.length,
    uniquePages,
    needsReviewCount: groups.filter((group) => group.needsReview).length,
    counts,
    triage: {
      mode: "deterministic-rule-component",
      aiEnabled: Boolean(aiProvider?.enabled),
      aiProvider: aiProvider?.name || "disabled",
      aiEnrichment,
    },
    groups,
  };

  await mkdir(outputDir, { recursive: true });
  const files = {
    executive: path.join(outputDir, "executive-dashboard.html"),
    detailed: path.join(outputDir, "detailed-report.html"),
    csv: path.join(outputDir, "findings.csv"),
    summary: path.join(outputDir, "summary.json"),
    screenshots: path.join(outputDir, "screenshots-manifest.json"),
  };
  await Promise.all([
    writeFile(files.executive, renderExecutive(summary), "utf8"),
    writeFile(files.detailed, renderDetailed(summary, manifest), "utf8"),
    writeFile(files.csv, findingsCsv(groups), "utf8"),
    writeFile(files.summary, `${JSON.stringify(summary, null, 2)}\n`, "utf8"),
    writeFile(files.screenshots, `${JSON.stringify(manifest, null, 2)}\n`, "utf8"),
  ]);
  return { files, summary, screenshotManifest: manifest };
}
