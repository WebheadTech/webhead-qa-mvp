export function finding({ id, ruleId: suppliedRuleId, severity, category, page, viewport = "all", title, evidence, recommendation, source = "dom" }) {
  const ruleId = suppliedRuleId || String(id).split(":", 1)[0];
  return {
    id,
    ruleId,
    severity,
    category,
    url: page,
    page,
    viewport,
    title,
    description: evidence,
    evidence,
    selector: null,
    recommendation,
    needsReview: true,
    source,
    status: "open"
  };
}

export function normalizePageFindings(result) {
  const rows = [];
  const add = (rule, severity, category, title, evidence, recommendation) => rows.push(finding({
    id: `${rule}:${result.viewport}:${new URL(result.url).pathname}`,
    severity, category, page: result.url, viewport: result.viewport, title, evidence, recommendation
  }));

  if (!result.ok) {
    add("HTTP", "high", "functional", "Page did not load successfully", `HTTP ${result.status || "navigation failure"}`, "Investigate the route, redirects, and server response.");
    return rows;
  }
  if (!result.title) add("TITLE", "medium", "content", "Document title is missing", "The title element was empty.", "Add a unique, descriptive page title.");
  if (result.h1Count === 0) add("H1-MISSING", "medium", "accessibility", "Page has no H1", "No level-one heading was found.", "Add one descriptive page-level H1.");
  if (result.h1Count > 1) add("H1-MULTIPLE", "medium", "accessibility", "Page has multiple H1 headings", `${result.h1Count} H1 elements were found.`, "Review the heading outline and keep a clear page-level heading.");
  if (result.landmarks.main === 0) add("MAIN", "high", "accessibility", "Main landmark is missing", "No main element or main role was found.", "Wrap primary content in one main landmark.");
  if (result.landmarks.header === 0) add("BANNER", "medium", "accessibility", "Banner landmark is missing", "No header element or banner role was found.", "Use a semantic site header/banner landmark.");
  if (result.landmarks.footer === 0) add("CONTENTINFO", "medium", "accessibility", "Content information landmark is missing", "No footer element or contentinfo role was found.", "Use a semantic site footer/contentinfo landmark.");
  if (result.images.missingAlt > 0) add("IMG-ALT", "medium", "accessibility", "Images are missing alt attributes", `${result.images.missingAlt} image(s) have no alt attribute.`, "Provide meaningful alt text or alt=\"\" for decorative images.");
  if (result.duplicateIds.length) add("DUP-ID", "medium", "accessibility", "Duplicate element IDs detected", result.duplicateIds.join(", "), "Make every rendered element ID unique.");
  if (result.controls.missingLabels > 0) add("FORM-LABEL", "high", "accessibility", "Form controls lack accessible names", `${result.controls.missingLabels} control(s) lack an associated label or accessible name.`, "Associate visible labels or accessible names with every control.");
  if (result.horizontalOverflow) add("OVERFLOW", "medium", "responsive", "Horizontal overflow detected", `Document width ${result.dimensions.scrollWidth}px exceeds viewport ${result.dimensions.clientWidth}px.`, "Identify and constrain the overflowing component at this viewport.");
  if (result.consoleErrors.length) add("JS-CONSOLE", "medium", "reliability", "Browser console errors detected", result.consoleErrors.slice(0, 3).join(" | "), "Investigate uncaught errors and failed client-side behavior.");
  return rows;
}

export function dedupeFindings(findings) {
  const seen = new Set();
  return findings.filter((item) => {
    const key = [item.title, item.page, item.viewport, item.evidence].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
