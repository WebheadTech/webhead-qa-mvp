import fs from "node:fs/promises";
import path from "node:path";

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows) {
  const columns = ["id", "ruleId", "severity", "category", "url", "viewport", "title", "description", "selector", "recommendation", "needsReview", "source", "status"];
  return [columns.join(","), ...rows.map((row) => columns.map((column) => csvEscape(row[column])).join(","))].join("\n") + "\n";
}

export async function writeReports(outputDir, report) {
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, "run.json"), `${JSON.stringify(report, null, 2)}\n`);
  await fs.writeFile(path.join(outputDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await fs.writeFile(path.join(outputDir, "findings.json"), `${JSON.stringify({ findings: report.findings }, null, 2)}\n`);
  await fs.writeFile(path.join(outputDir, "findings.csv"), toCsv(report.findings));
  return {
    run: path.join(outputDir, "run.json"),
    findingsJson: path.join(outputDir, "findings.json"),
    csv: path.join(outputDir, "findings.csv")
  };
}
