import { createHash } from "node:crypto";

const SEVERITY_RANK = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

export function normalizeSeverity(value) {
  const severity = String(value || "info").trim().toLowerCase();
  return Object.hasOwn(SEVERITY_RANK, severity) ? severity : "info";
}

function cleanKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/https?:\/\/[^/]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9#._:[\]="'\-/ ]+/g, "");
}

function firstPresent(...values) {
  return values.find((value) => String(value || "").trim()) || "unspecified";
}

export function findingKey(finding) {
  const rule = firstPresent(finding.ruleId, finding.rule, finding.title);
  const target = firstPresent(
    finding.component,
    finding.selector,
    finding.area,
    finding.category,
    "page"
  );
  return `${cleanKey(rule)}::${cleanKey(target)}`;
}

function unique(values) {
  return [...new Set(values.filter(Boolean).map((value) => String(value).trim()))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function compareGroups(a, b) {
  const severityDifference = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
  if (severityDifference) return severityDifference;
  return a.id.localeCompare(b.id, undefined, { numeric: true });
}

export function deduplicateFindings(findings = []) {
  const buckets = new Map();

  for (const rawFinding of findings) {
    const finding = {
      ...rawFinding,
      id: String(rawFinding.id || "UNASSIGNED"),
      issueId: String(rawFinding.issueId || rawFinding.id || "UNASSIGNED"),
      severity: normalizeSeverity(rawFinding.severity),
      pageUrl: rawFinding.pageUrl || rawFinding.url || "",
      source: rawFinding.source || "unknown",
      status: rawFinding.status || (rawFinding.needsReview ? "Needs review" : "Open"),
    };
    const key = findingKey(finding);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(finding);
  }

  return [...buckets.entries()]
    .map(([key, members]) => {
      const orderedMembers = [...members].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
      const strongest = [...orderedMembers].sort((a, b) => {
        const severityDifference = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
        return severityDifference || a.id.localeCompare(b.id, undefined, { numeric: true });
      })[0];
      const canonicalIds = unique(members.map((item) => item.issueId));
      const fallbackId = `GRP-${createHash("sha256").update(key).digest("hex").slice(0, 10).toUpperCase()}`;
      return {
        id: canonicalIds.length === 1 ? canonicalIds[0] : fallbackId,
        key,
        ruleId: firstPresent(strongest.ruleId, strongest.rule, strongest.title),
        title: strongest.title || strongest.description || "Untitled finding",
        description: strongest.description || strongest.title || "",
        severity: strongest.severity,
        category: firstPresent(strongest.category, strongest.area, "General"),
        component: firstPresent(strongest.component, strongest.selector, strongest.area, "Page"),
        status: orderedMembers.some((item) => String(item.status).toLowerCase() === "open")
          ? "Open"
          : strongest.status,
        needsReview: orderedMembers.some((item) => Boolean(item.needsReview)),
        recommendation: strongest.recommendation || "Review and remediate the underlying component.",
        evidence: unique(orderedMembers.flatMap((item) => Array.isArray(item.evidence) ? item.evidence : [item.evidence])),
        selectors: unique(orderedMembers.map((item) => item.selector)),
        affectedPages: unique(orderedMembers.map((item) => item.pageUrl)),
        sources: unique(orderedMembers.map((item) => item.source)),
        sourceFindingIds: unique(orderedMembers.map((item) => item.id)),
        screenshots: unique(orderedMembers.map((item) => item.screenshot || item.screenshotPath)),
        occurrences: orderedMembers.length,
      };
    })
    .sort(compareGroups);
}

export function countBySeverity(groups) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const group of groups) counts[normalizeSeverity(group.severity)] += 1;
  return counts;
}
