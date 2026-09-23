#!/usr/bin/env node

import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JOB_SUFFIX = ".job.json";

function usage() {
  return `Webhead SharePoint/OneDrive queue worker

Usage:
  node scripts/sync-queue-worker.mjs --root "/path/to/Automated Website Testing" [options]

Options:
  --root DIR             Locally synced SharePoint document library (required)
  --once                 Process the current queue, then exit
  --poll-seconds N       Watch interval; default 15 seconds
  --max-jobs N           Maximum jobs per poll; default 3
  --minimum-age N        Ignore files newer than N seconds; default 3
  --no-axe               Skip axe-core checks
  --no-lighthouse        Skip Lighthouse checks
  --help                 Show this help

The worker reads Queue/Pending/*.job.json and writes Results/*.result.json.
It never fills or submits forms and never changes CMS content.
`;
}

function parseArgs(argv) {
  const args = {
    once: false,
    axe: true,
    lighthouse: true,
    pollSeconds: 15,
    maxJobs: 3,
    minimumAge: 3,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (["--help", "-h"].includes(token)) args.help = true;
    else if (token === "--once") args.once = true;
    else if (token === "--no-axe") args.axe = false;
    else if (token === "--no-lighthouse") args.lighthouse = false;
    else if (["--root", "--poll-seconds", "--max-jobs", "--minimum-age"].includes(token)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${token}`);
      const key = token.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      args[key] = value;
      index += 1;
    } else throw new Error(`Unknown argument: ${token}`);
  }
  for (const key of ["pollSeconds", "maxJobs", "minimumAge"]) {
    args[key] = Number.parseInt(args[key], 10);
    if (!Number.isInteger(args[key]) || args[key] < 0) throw new Error(`--${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)} must be a non-negative integer`);
  }
  if (args.maxJobs < 1) throw new Error("--max-jobs must be at least 1");
  return args;
}

function safeName(value, fallback = "item") {
  const cleaned = String(value || "").trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "");
  return cleaned.slice(0, 80) || fallback;
}

function first(input, ...names) {
  for (const name of names) {
    if (input[name] !== undefined && input[name] !== null && input[name] !== "") return input[name];
  }
  return undefined;
}

function booleanValue(value) {
  if (typeof value === "boolean") return value;
  return ["true", "yes", "1"].includes(String(value || "").trim().toLowerCase());
}

function normalizeJob(raw, fallbackRunId = "") {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Job must contain one JSON object");
  const listItemId = first(raw, "listItemId", "list_item_id", "itemId", "item_id", "ID", "Id");
  const websiteUrl = first(raw, "websiteUrl", "website_url", "baseUrl", "url", "field_1");
  if (!listItemId) throw new Error("Job is missing listItemId");
  if (!websiteUrl) throw new Error("Job is missing websiteUrl");
  let target;
  try {
    target = new URL(websiteUrl);
  } catch {
    throw new Error("websiteUrl must be a valid URL");
  }
  if (target.protocol !== "https:") throw new Error("websiteUrl must use HTTPS");

  const requestedRunId = first(raw, "runId", "run_id", "field_16") || fallbackRunId;
  const runId = safeName(requestedRunId || `WH-${new Date().toISOString().replace(/[-:.]/g, "").replace("Z", "Z")}-${listItemId}`, "run");
  return {
    ...raw,
    listItemId: String(listItemId),
    runId,
    siteName: first(raw, "siteName", "site_name", "Title") || target.hostname,
    client: first(raw, "client", "field_2") || "Webhead",
    websiteUrl: target.href,
    baseUrl: target.href,
    cms: first(raw, "cms", "field_3") || "Unknown",
    environment: first(raw, "environment", "field_4") || "Production",
    testingScope: first(raw, "testingScope", "testing_scope", "scope", "field_6") || "Baseline",
    criticalPages: first(raw, "criticalPages", "critical_pages", "field_7") || [],
    sitemapUrl: first(raw, "sitemapUrl", "sitemap_url", "field_5") || "",
    loginRequired: booleanValue(first(raw, "loginRequired", "login_required", "field_8")),
    credentialProfile: first(raw, "credentialProfile", "credential_profile", "field_9") || "",
    schedule: first(raw, "schedule", "field_11") || "",
    requestedBrowsers: first(raw, "requestedBrowsers", "requested_browsers", "field_12") || [],
    notes: first(raw, "notes", "field_14") || "",
    formSubmissionAllowed: false,
  };
}

function layout(root) {
  return {
    root,
    pending: path.join(root, "Queue", "Pending"),
    processing: path.join(root, "Queue", "Processing"),
    done: path.join(root, "Queue", "Done"),
    failed: path.join(root, "Queue", "Failed"),
    results: path.join(root, "Results"),
    reports: path.join(root, "Reports"),
    status: path.join(root, "Status"),
  };
}

async function ensureLayout(paths) {
  await Promise.all(Object.entries(paths).filter(([key]) => key !== "root").map(([, value]) => fs.mkdir(value, { recursive: true })));
}

async function writeJsonAtomic(destination, value) {
  const temporary = `${destination}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await fs.rename(temporary, destination);
}

function runCommand(script, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd, stdio: ["ignore", "pipe", "pipe"], shell: false });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; process.stdout.write(chunk); });
    child.stderr.on("data", (chunk) => { stderr += chunk; process.stderr.write(chunk); });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`QA runner failed${signal ? ` with signal ${signal}` : ` with exit code ${code}`}: ${stderr.trim().slice(-1200)}`));
    });
  });
}

async function eligibleJobs(pendingDir, minimumAgeSeconds) {
  const entries = await fs.readdir(pendingDir, { withFileTypes: true });
  const cutoff = Date.now() - minimumAgeSeconds * 1000;
  const jobs = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(JOB_SUFFIX) || entry.name.startsWith(".")) continue;
    const candidate = path.join(pendingDir, entry.name);
    const stats = await fs.stat(candidate);
    if (minimumAgeSeconds === 0 || stats.mtimeMs <= cutoff) jobs.push({ name: entry.name, mtimeMs: stats.mtimeMs });
  }
  return jobs.sort((left, right) => left.mtimeMs - right.mtimeMs || left.name.localeCompare(right.name));
}

async function claimJob(paths, name) {
  const source = path.join(paths.pending, name);
  const destination = path.join(paths.processing, name);
  try {
    await fs.rename(source, destination);
    return destination;
  } catch (error) {
    if (["ENOENT", "EEXIST", "EPERM"].includes(error.code)) return null;
    throw error;
  }
}

function resultBase(job, status) {
  return {
    schemaVersion: 1,
    status,
    listItemId: job?.listItemId || "",
    runId: job?.runId || "",
    siteName: job?.siteName || "",
    websiteUrl: job?.websiteUrl || "",
    completedAt: new Date().toISOString(),
  };
}

async function processJob(paths, processingPath, options) {
  const jobName = path.basename(processingPath);
  let job;
  let rawJob;
  try {
    rawJob = JSON.parse(await fs.readFile(processingPath, "utf8"));
    const fallbackRunId = path.basename(jobName, JOB_SUFFIX);
    job = normalizeJob(rawJob, fallbackRunId);
    const resultPath = path.join(paths.results, `${job.runId}.result.json`);
    try {
      await fs.access(resultPath);
      await fs.rename(processingPath, path.join(paths.done, jobName));
      return { outcome: "duplicate-skipped", runId: job.runId, listItemId: job.listItemId };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const clientPart = safeName(job.client, "Webhead");
    const sitePart = safeName(job.siteName, "site");
    const outputDir = path.join(paths.reports, clientPart, sitePart, job.runId);
    const inputPath = path.join(paths.processing, `${job.runId}.intake.json`);
    await writeJsonAtomic(inputPath, job);

    const args = ["--input", inputPath, "--output", outputDir];
    if (!options.axe) args.push("--no-axe");
    if (!options.lighthouse) args.push("--no-lighthouse");
    await runCommand(path.join(projectRoot, "scripts", "run-mvp.mjs"), args, projectRoot);

    const summary = JSON.parse(await fs.readFile(path.join(outputDir, "summary.json"), "utf8"));
    const counts = summary.counts || {};
    const reportRelativePath = path.relative(paths.root, path.join(outputDir, "executive-dashboard.html")).split(path.sep).join("/");
    const result = {
      ...resultBase(job, "Human Review"),
      pagesTested: Number(summary.pages_tested ?? summary.run?.pagesTested ?? 0),
      criticalCount: Number(counts.critical || 0),
      highCount: Number(counts.high || 0),
      mediumCount: Number(counts.medium || 0),
      lowCount: Number(counts.low || 0),
      overallResult: String(summary.overall_result ?? summary.run?.overallStatus ?? "Amber"),
      reportRelativePath,
      reportFolderRelativePath: path.posix.dirname(reportRelativePath),
      manualReviewRequired: true,
      automatedComplianceClaim: false,
    };
    await writeJsonAtomic(resultPath, result);
    await fs.rename(processingPath, path.join(paths.done, jobName));
    await fs.rm(inputPath, { force: true });
    return { outcome: "completed", runId: job.runId, listItemId: job.listItemId };
  } catch (error) {
    const fallbackName = safeName(path.basename(jobName, JOB_SUFFIX), "failed-job");
    const fallbackJob = rawJob && typeof rawJob === "object" && !Array.isArray(rawJob) ? {
      listItemId: String(first(rawJob, "listItemId", "list_item_id", "itemId", "item_id", "ID", "Id") || ""),
      runId: safeName(first(rawJob, "runId", "run_id", "field_16") || fallbackName, fallbackName),
      siteName: String(first(rawJob, "siteName", "site_name", "Title") || ""),
      websiteUrl: String(first(rawJob, "websiteUrl", "website_url", "baseUrl", "url", "field_1") || ""),
    } : undefined;
    const resultJob = job || fallbackJob;
    const runId = resultJob?.runId || fallbackName;
    const result = {
      ...resultBase(resultJob, "Failed"),
      runId,
      errorMessage: error.message.slice(0, 3000),
      manualReviewRequired: true,
      automatedComplianceClaim: false,
    };
    await writeJsonAtomic(path.join(paths.results, `${runId}.result.json`), result);
    try {
      await fs.rename(processingPath, path.join(paths.failed, jobName));
    } catch (moveError) {
      if (moveError.code !== "ENOENT") throw moveError;
    }
    return { outcome: "failed", runId, listItemId: resultJob?.listItemId || "", error: error.message };
  }
}

export async function pollOnce(root, options = {}) {
  const settings = { axe: true, lighthouse: true, maxJobs: 3, minimumAge: 3, ...options };
  const paths = layout(path.resolve(root));
  await ensureLayout(paths);
  const jobs = (await eligibleJobs(paths.pending, settings.minimumAge)).slice(0, settings.maxJobs);
  const outcomes = [];
  for (const candidate of jobs) {
    const claimed = await claimJob(paths, candidate.name);
    if (claimed) outcomes.push(await processJob(paths, claimed, settings));
  }
  const heartbeat = {
    schemaVersion: 1,
    timestamp: new Date().toISOString(),
    healthy: true,
    pendingSeen: jobs.length,
    processed: outcomes.length,
    outcomes,
  };
  await writeJsonAtomic(path.join(paths.status, "worker-heartbeat.json"), heartbeat);
  return heartbeat;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(usage());
    return;
  }
  if (!args.root) throw new Error("--root is required");

  let stopping = false;
  process.on("SIGINT", () => { stopping = true; });
  process.on("SIGTERM", () => { stopping = true; });
  do {
    const heartbeat = await pollOnce(args.root, args);
    process.stdout.write(`[${heartbeat.timestamp}] processed=${heartbeat.processed}\n`);
    if (args.once || stopping) break;
    await new Promise((resolve) => setTimeout(resolve, Math.max(1, args.pollSeconds) * 1000));
  } while (!stopping);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`SharePoint sync worker failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
