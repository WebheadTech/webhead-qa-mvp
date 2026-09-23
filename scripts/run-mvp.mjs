#!/usr/bin/env node

import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  return `Webhead integrated website QA run

Usage:
  node scripts/run-mvp.mjs --input config/harris.json --output runs/HARRIS-PILOT-001

Options:
  --input FILE         Intake JSON (required)
  --output DIR         Complete run folder (required)
  --run-id ID          Override the intake run ID
  --max-pages N        Override the intake page cap
  --no-axe             Skip the free axe-core checks
  --no-lighthouse      Skip the free Lighthouse check
  --help               Show this help

The workflow is read-only. It blocks form submissions and never changes CMS content.
`;
}

function parseArgs(argv) {
  const args = { axe: true, lighthouse: true };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (["--help", "-h"].includes(token)) args.help = true;
    else if (token === "--no-axe") args.axe = false;
    else if (token === "--no-lighthouse") args.lighthouse = false;
    else if (["--input", "--output", "--run-id", "--max-pages"].includes(token)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${token}`);
      args[token.slice(2).replace("-", "_")] = value;
      index += 1;
    } else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function first(input, ...names) {
  for (const name of names) {
    if (input[name] !== undefined && input[name] !== null && input[name] !== "") return input[name];
  }
  return undefined;
}

function listValue(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (!value) return [];
  return String(value).split(/[\n;,]+/).map((item) => item.trim()).filter(Boolean);
}

function normalizeIntake(raw, maxPagesOverride, runIdOverride) {
  const baseUrl = first(raw, "baseUrl", "website_url", "websiteUrl", "url");
  if (!baseUrl) throw new Error("The intake must include baseUrl or website_url.");
  const configuredLimit = maxPagesOverride || first(raw, "maxPages", "max_pages") || 10;
  return {
    runId: runIdOverride || first(raw, "runId", "run_id"),
    siteName: first(raw, "siteName", "site_name") || new URL(baseUrl).hostname,
    client: first(raw, "client") || "Webhead",
    baseUrl,
    cms: first(raw, "cms") || "Unknown",
    environment: first(raw, "environment") || "Production",
    scope: first(raw, "scope", "testingScope", "testing_scope") || "Baseline",
    sitemapUrl: first(raw, "sitemapUrl", "sitemap_url"),
    criticalPages: listValue(first(raw, "criticalPages", "critical_pages")),
    maxPages: Math.min(50, Math.max(1, Number.parseInt(configuredLimit, 10) || 10)),
    loginRequired: Boolean(first(raw, "loginRequired", "login_required")),
    credentialProfile: first(raw, "credentialProfile", "credential_profile") || "",
    formSubmissionAllowed: false,
    notes: [first(raw, "notes"), "Integrated runner safety override: forms and production mutations disabled."].filter(Boolean).join(" "),
  };
}

async function runNode(script, args, cwd) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd, stdio: "inherit", shell: false });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(script)} failed${signal ? ` with signal ${signal}` : ` with exit code ${code}`}`));
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(usage());
    return;
  }
  if (!args.input || !args.output) throw new Error("--input and --output are required.");

  const inputPath = path.resolve(args.input);
  const outputDir = path.resolve(args.output);
  const raw = JSON.parse(await fs.readFile(inputPath, "utf8"));
  const intake = normalizeIntake(raw, args.max_pages, args.run_id);
  await fs.mkdir(path.join(outputDir, "raw"), { recursive: true });
  const normalizedInput = path.join(outputDir, "intake.json");
  await fs.writeFile(normalizedInput, `${JSON.stringify(intake, null, 2)}\n`, "utf8");

  const runnerArgs = ["--config", normalizedInput, "--output", outputDir];
  if (args.axe) runnerArgs.push("--axe");
  if (args.lighthouse) runnerArgs.push("--lighthouse");
  await runNode(path.join(projectRoot, "runner", "src", "cli.mjs"), runnerArgs, path.join(projectRoot, "runner"));

  await Promise.all([
    fs.copyFile(path.join(outputDir, "findings.csv"), path.join(outputDir, "raw", "runner-findings.csv")),
    fs.copyFile(path.join(outputDir, "report.json"), path.join(outputDir, "raw", "runner-report.json")),
  ]);

  await runNode(path.join(projectRoot, "reporting", "cli.js"), [
    "--input", path.join(outputDir, "findings.json"),
    "--metadata", path.join(outputDir, "run.json"),
    "--output", outputDir,
  ], path.join(projectRoot, "reporting"));

  const summaryPath = path.join(outputDir, "summary.json");
  const summary = JSON.parse(await fs.readFile(summaryPath, "utf8"));
  const compatibleSummary = {
    ...summary,
    pages_tested: summary.run?.pagesTested || 0,
    counts: summary.counts || {},
    overall_result: summary.run?.overallStatus || "Review",
    report_file: "executive-dashboard.html",
  };
  await fs.writeFile(summaryPath, `${JSON.stringify(compatibleSummary, null, 2)}\n`, "utf8");
  process.stdout.write(`Webhead QA package ready: ${outputDir}\n`);
}

main().catch((error) => {
  process.stderr.write(`Integrated Webhead QA run failed: ${error.message}\n`);
  process.exitCode = 1;
});
