function csvCell(value) {
  const text = Array.isArray(value) ? value.join(" | ") : String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function findingsCsv(groups) {
  const columns = [
    "ID",
    "Severity",
    "Status",
    "Category",
    "Rule",
    "Component",
    "Title",
    "Description",
    "Occurrences",
    "Affected Pages",
    "Selectors",
    "Sources",
    "Needs Review",
    "Evidence",
    "Recommended Action",
  ];
  const rows = groups.map((group) => [
    group.id,
    group.severity,
    group.status,
    group.category,
    group.ruleId,
    group.component,
    group.title,
    group.description,
    group.occurrences,
    group.affectedPages,
    group.selectors,
    group.sources,
    group.needsReview ? "Yes" : "No",
    group.evidence,
    group.recommendation,
  ]);
  return `${[columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
