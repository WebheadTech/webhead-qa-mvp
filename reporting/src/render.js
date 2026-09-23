const STATUS_CLASS = {
  green: "good",
  pass: "good",
  amber: "warn",
  conditional: "warn",
  partial: "warn",
  review: "warn",
  red: "bad",
  "at risk": "bad",
  blocked: "bad",
};

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeUrl(value) {
  try {
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "#";
  } catch {
    return "#";
  }
}

function displaySeverity(value) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function badge(label, kind = "neutral") {
  return `<span class="badge badge-${kind}">${escapeHtml(label)}</span>`;
}

function statusKind(status) {
  return STATUS_CLASS[String(status || "").toLowerCase()] || "neutral";
}

function baseStyles() {
  return `
    :root { color-scheme: light; --ink:#172033; --muted:#5b6475; --line:#d7dce5; --surface:#fff; --soft:#f4f6f9; --brand:#154c79; --brand2:#067a78; --good:#177245; --good-bg:#e9f6ef; --warn:#8a4b00; --warn-bg:#fff3db; --bad:#a1202e; --bad-bg:#fdecef; --neutral:#4c5565; --shadow:0 8px 26px rgba(23,32,51,.08); }
    * { box-sizing:border-box; }
    html { scroll-behavior:smooth; }
    body { margin:0; font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif; color:var(--ink); background:var(--soft); line-height:1.55; }
    a { color:var(--brand); text-underline-offset:3px; }
    a:focus-visible, button:focus-visible { outline:3px solid #ffbf47; outline-offset:3px; }
    .skip { position:absolute; left:-999px; top:0; padding:.7rem 1rem; background:var(--ink); color:#fff; z-index:100; }
    .skip:focus { left:.75rem; top:.75rem; }
    .wrap { width:min(1180px, calc(100% - 2rem)); margin-inline:auto; }
    .hero { background:linear-gradient(135deg,var(--brand),#103352); color:#fff; padding:2.4rem 0 2rem; }
    .eyebrow { text-transform:uppercase; letter-spacing:.09em; font-weight:750; font-size:.76rem; opacity:.9; }
    h1,h2,h3 { line-height:1.2; }
    h1 { margin:.35rem 0 .55rem; font-size:clamp(2rem,4vw,3.25rem); }
    h2 { margin:0 0 1rem; font-size:clamp(1.3rem,2.2vw,1.8rem); }
    h3 { font-size:1.08rem; }
    .hero p { max-width:72ch; margin:.4rem 0; }
    main { padding:1.5rem 0 3rem; }
    section { margin:0 0 1.5rem; }
    .grid { display:grid; gap:1rem; }
    .metrics { grid-template-columns:repeat(5,minmax(0,1fr)); }
    .two { grid-template-columns:1fr 1fr; }
    .card { background:var(--surface); border:1px solid var(--line); border-radius:14px; padding:1.15rem; box-shadow:var(--shadow); }
    .metric strong { display:block; font-size:1.7rem; line-height:1.1; }
    .metric span { color:var(--muted); font-size:.88rem; }
    .badge { display:inline-block; border-radius:999px; padding:.2rem .62rem; font-size:.78rem; font-weight:750; white-space:nowrap; }
    .badge-good { color:var(--good); background:var(--good-bg); }
    .badge-warn { color:var(--warn); background:var(--warn-bg); }
    .badge-bad { color:var(--bad); background:var(--bad-bg); }
    .badge-neutral { color:var(--neutral); background:#eef0f4; }
    .severity-list { display:grid; grid-template-columns:repeat(5,1fr); gap:.65rem; }
    .severity-list div { border-left:5px solid var(--line); padding:.5rem .65rem; background:var(--soft); border-radius:6px; }
    .severity-list .critical,.severity-list .high { border-left-color:var(--bad); }
    .severity-list .medium { border-left-color:var(--warn); }
    .severity-list .low,.severity-list .info { border-left-color:var(--brand2); }
    .severity-list strong { display:block; font-size:1.35rem; }
    .table-wrap { overflow-x:auto; }
    table { border-collapse:collapse; width:100%; background:var(--surface); }
    caption { text-align:left; font-weight:750; font-size:1.05rem; padding:0 0 .65rem; }
    th,td { border-bottom:1px solid var(--line); padding:.7rem .65rem; text-align:left; vertical-align:top; }
    th { background:var(--soft); font-size:.82rem; }
    td { font-size:.9rem; }
    .finding { border-left:6px solid var(--line); }
    .finding.severity-critical,.finding.severity-high { border-left-color:var(--bad); }
    .finding.severity-medium { border-left-color:var(--warn); }
    .finding.severity-low,.finding.severity-info { border-left-color:var(--brand2); }
    .finding header { display:flex; gap:.6rem; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; }
    .finding h3 { margin:.25rem 0 .65rem; }
    .finding dl { display:grid; grid-template-columns:9rem 1fr; gap:.35rem .7rem; margin:.75rem 0; }
    dt { font-weight:750; }
    dd { margin:0; overflow-wrap:anywhere; }
    .muted { color:var(--muted); }
    .callout { border-left:5px solid var(--brand2); }
    .compact { margin:.4rem 0; padding-left:1.25rem; }
    footer { border-top:1px solid var(--line); color:var(--muted); padding:1.2rem 0 2rem; font-size:.84rem; }
    @media (max-width:850px) { .metrics { grid-template-columns:repeat(2,1fr); } .two { grid-template-columns:1fr; } .severity-list { grid-template-columns:repeat(3,1fr); } }
    @media (max-width:560px) { .wrap { width:min(100% - 1rem,1180px); } .metrics,.severity-list { grid-template-columns:1fr 1fr; } .card { padding:.9rem; } .finding dl { grid-template-columns:1fr; } th,td { padding:.55rem .45rem; } }
    @media print { body { background:#fff; } .hero { background:#fff; color:#000; border-bottom:2px solid #000; } .card { box-shadow:none; break-inside:avoid; } a { color:#000; } }
  `;
}

function documentStart(title, run, subtitle) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>${baseStyles()}</style>
</head>
<body>
  <a class="skip" href="#main-content">Skip to report content</a>
  <header class="hero">
    <div class="wrap">
      <div class="eyebrow">Webhead website quality assurance</div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(run.siteName)} · ${escapeHtml(run.baseUrl)} · Run ${escapeHtml(run.runId)}</p>
      <p>${escapeHtml(subtitle)}</p>
    </div>
  </header>`;
}

function documentEnd(summary) {
  return `<footer><div class="wrap">Generated ${escapeHtml(summary.generatedAt)} by the free deterministic Webhead reporting layer. Automated findings support review; they do not establish legal or WCAG conformance.</div></footer></body></html>`;
}

function metric(label, value) {
  return `<div class="card metric"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`;
}

function renderReadiness(readiness = []) {
  if (!readiness.length) return `<p class="muted">No workstream readiness data was supplied.</p>`;
  return `<div class="table-wrap"><table><caption>Workstream status</caption><thead><tr><th scope="col">Workstream</th><th scope="col">Result</th><th scope="col">Evidence</th></tr></thead><tbody>${readiness.map((item) => `<tr><th scope="row">${escapeHtml(item.name)}</th><td>${badge(item.status, statusKind(item.status))}</td><td>${escapeHtml(item.evidence)}</td></tr>`).join("")}</tbody></table></div>`;
}

const FIX_GUIDANCE = {
  "image-alt": "Add accurate alternative text to informative images. Use an empty alt attribute for images that are purely decorative.",
  "img-alt": "Add accurate alternative text to informative images. Use an empty alt attribute for images that are purely decorative.",
  "button-name": "Give every button a clear accessible name using visible text or an appropriate aria-label.",
  "link-name": "Give every link descriptive visible text or another accessible name that explains its destination or purpose.",
  "frame-title": "Add a concise, descriptive title attribute to every iframe so screen-reader users know what it contains.",
  "color-contrast": "Adjust the foreground and background colors so text meets WCAG AA contrast requirements in every state.",
  "dup-id": "Make every HTML id value unique and update labels, controls, and scripts that reference the duplicated ids.",
  "js-console": "Review the recorded console errors, identify the responsible theme, plugin, script, or request, and correct the underlying failure.",
  overflow: "Identify the element extending beyond the mobile viewport and correct its responsive width, spacing, wrapping, or overflow rules.",
};

function recommendedFix(group) {
  const mapped = FIX_GUIDANCE[String(group.ruleId || "").toLowerCase()];
  if (mapped) return mapped;
  if (group.recommendation && safeUrl(group.recommendation) === "#") return group.recommendation;
  return "Review the affected component, reproduce the finding, and correct the reported rule before closing the issue.";
}

function executiveIssueCard(group) {
  const pages = group.affectedPages || [];
  const visiblePages = pages.slice(0, 5);
  const extraPages = Math.max(0, pages.length - visiblePages.length);
  const pageList = visiblePages.length
    ? `<ul class="compact">${visiblePages.map((url) => `<li><a href="${escapeHtml(safeUrl(url))}">${escapeHtml(url)}</a></li>`).join("")}${extraPages ? `<li>+ ${extraPages} additional affected page${extraPages === 1 ? "" : "s"}</li>` : ""}</ul>`
    : `<p class="muted">No affected page was supplied.</p>`;
  const guidanceUrl = safeUrl(group.recommendation);
  const guidanceLink = guidanceUrl === "#" ? "" : ` <a href="${escapeHtml(guidanceUrl)}">Open rule guidance</a>.`;
  const kind = ["critical", "high"].includes(group.severity) ? "bad" : group.severity === "medium" ? "warn" : "neutral";
  return `<article class="card finding severity-${escapeHtml(group.severity)}">
    <header><div>${badge(displaySeverity(group.severity), kind)} ${group.needsReview ? badge("Human review", "warn") : ""}</div><span>${escapeHtml(group.occurrences)} occurrence${group.occurrences === 1 ? "" : "s"}</span></header>
    <h3>${escapeHtml(group.title)}</h3>
    <p><strong>What this means:</strong> ${escapeHtml(group.description || "The automated check detected a problem that requires review.")}</p>
    <p><strong>Recommended fix:</strong> ${escapeHtml(recommendedFix(group))}${guidanceLink}</p>
    <div><strong>Where it was found (${pages.length} page${pages.length === 1 ? "" : "s"}):</strong>${pageList}</div>
    <p class="muted"><strong>Tracking ID:</strong> ${escapeHtml(group.id)} · <strong>Rule:</strong> ${escapeHtml(group.ruleId)}</p>
  </article>`;
}

export function renderExecutive(summary) {
  const { run, counts, groups } = summary;
  return `${documentStart("Executive QA dashboard", run, run.overallMessage || "Automated website testing summary")}
  <main id="main-content" class="wrap" tabindex="-1">
    <section aria-labelledby="outcome"><div class="card callout"><h2 id="outcome">Release signal ${badge(run.overallStatus || "Review", statusKind(run.overallStatus))}</h2><p>${escapeHtml(run.overallMessage || "Review the findings and complete required human verification before release.")}</p></div></section>
    <section aria-labelledby="metrics"><h2 id="metrics">Run at a glance</h2><div class="grid metrics">
      ${metric("Pages tested", run.pagesTested ?? summary.uniquePages)}
      ${metric("Raw observations", summary.rawFindingCount)}
      ${metric("Grouped findings", summary.groupCount)}
      ${metric("High or critical", counts.critical + counts.high)}
      ${metric("Needs human review", summary.needsReviewCount)}
    </div></section>
    <section class="grid two" aria-label="Risk and readiness">
      <div class="card"><h2>Severity distribution</h2><div class="severity-list">${Object.entries(counts).map(([severity,count]) => `<div class="${severity}"><strong>${count}</strong><span>${displaySeverity(severity)}</span></div>`).join("")}</div></div>
      <div class="card"><h2>Test boundaries</h2><ul class="compact">${(run.limitations?.length ? run.limitations : ["No limitations were supplied."]).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>
    </section>
    <section class="card" aria-labelledby="readiness"><h2 id="readiness">Readiness by workstream</h2>${renderReadiness(run.readiness)}</section>
    <section aria-labelledby="issues"><h2 id="issues">Issues requiring action</h2><p>Findings are ordered by severity. Each card explains the issue, the affected pages, and the recommended next step.</p><div class="grid">${groups.map(executiveIssueCard).join("") || `<div class="card"><p>No findings were reported.</p></div>`}</div></section>
    <section class="card" aria-labelledby="follow-up"><h2 id="follow-up">Technical follow-up</h2><p><a href="detailed-report.html">Open the detailed technical report</a> for evidence, selectors, and source records. The <a href="findings.csv">CSV issue log</a> can be opened in Excel or imported into a work tracker.</p></section>
  </main>${documentEnd(summary)}`;
}

function findingCard(group) {
  const pageLinks = group.affectedPages.length
    ? group.affectedPages.map((url) => `<a href="${escapeHtml(safeUrl(url))}">${escapeHtml(url)}</a>`).join("<br>")
    : "Not supplied";
  return `<article class="card finding severity-${escapeHtml(group.severity)}" aria-labelledby="finding-${escapeHtml(group.id)}">
    <header><div>${badge(displaySeverity(group.severity), ["critical","high"].includes(group.severity) ? "bad" : group.severity === "medium" ? "warn" : "neutral")} ${badge(group.status, "neutral")}${group.needsReview ? ` ${badge("Human review", "warn")}` : ""}</div><span>${group.occurrences} observation${group.occurrences === 1 ? "" : "s"}</span></header>
    <h3 id="finding-${escapeHtml(group.id)}">${escapeHtml(group.id)} — ${escapeHtml(group.title)}</h3>
    <p>${escapeHtml(group.description)}</p>
    <dl>
      <dt>Rule</dt><dd>${escapeHtml(group.ruleId)}</dd>
      <dt>Category</dt><dd>${escapeHtml(group.category)}</dd>
      <dt>Component</dt><dd>${escapeHtml(group.component)}</dd>
      <dt>Affected pages</dt><dd>${pageLinks}</dd>
      <dt>Selectors</dt><dd>${escapeHtml(group.selectors.join(", ") || "Not supplied")}</dd>
      <dt>Evidence</dt><dd>${escapeHtml(group.evidence.join(" | ") || "Not supplied")}</dd>
      <dt>Sources</dt><dd>${escapeHtml(group.sources.join(", "))}</dd>
      <dt>Recommendation</dt><dd>${escapeHtml(group.recommendation)}</dd>
    </dl>
  </article>`;
}

export function renderDetailed(summary, screenshotManifest) {
  const { run, groups } = summary;
  return `${documentStart("Detailed QA report", run, `${summary.groupCount} grouped findings from ${summary.rawFindingCount} observations`)}
  <main id="main-content" class="wrap" tabindex="-1">
    <section class="card" aria-labelledby="scope"><h2 id="scope">Scope and method</h2><dl>
      <dt>Site</dt><dd><a href="${escapeHtml(safeUrl(run.baseUrl))}">${escapeHtml(run.baseUrl)}</a></dd>
      <dt>CMS</dt><dd>${escapeHtml(run.cms || "Unknown")}</dd>
      <dt>Environment</dt><dd>${escapeHtml(run.environment || "Not supplied")}</dd>
      <dt>Scope</dt><dd>${escapeHtml(run.scope || "Baseline")}</dd>
      <dt>Completed</dt><dd>${escapeHtml(run.completedAt || "Not supplied")}</dd>
      <dt>Tools</dt><dd>${escapeHtml((run.tools || []).join(", ") || "Not supplied")}</dd>
    </dl><h3>Limitations</h3><ul class="compact">${(run.limitations || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("") || "<li>None supplied.</li>"}</ul></section>
    <section aria-labelledby="findings"><h2 id="findings">Grouped findings</h2><div class="grid">${groups.map(findingCard).join("") || `<div class="card"><p>No findings were reported.</p></div>`}</div></section>
    <section class="card" aria-labelledby="shots"><h2 id="shots">Screenshot evidence</h2><p>${screenshotManifest.count} screenshot record${screenshotManifest.count === 1 ? "" : "s"} supplied.</p>${screenshotManifest.count ? `<div class="table-wrap"><table><caption>Screenshot manifest</caption><thead><tr><th scope="col">File</th><th scope="col">Page</th><th scope="col">Viewport</th><th scope="col">Description</th></tr></thead><tbody>${screenshotManifest.items.map((item) => `<tr><td>${escapeHtml(item.path)}</td><td>${escapeHtml(item.pageUrl)}</td><td>${escapeHtml(item.viewport)}</td><td>${escapeHtml(item.description)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No screenshots were included with this run.</p>`}</section>
  </main>${documentEnd(summary)}`;
}
