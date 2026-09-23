#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { buildReport, screenshotsFromRunner } from "./src/reporter.js";

function usage() {
  return `Usage: node cli.js --input <findings.json> [--metadata <run.json>] --output <directory>

The input can be either:
  1. an array of normalized findings (use --metadata for run details), or
  2. an object with { run|metadata, findings, screenshots }.

AI enrichment is intentionally disabled in this no-cost CLI.`;
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (["--help", "-h"].includes(token)) args.help = true;
    else if (token.startsWith("--")) {
      const key = token.slice(2);
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${token}`);
      args[key] = value;
      index += 1;
    } else throw new Error(`Unexpected argument: ${token}`);
  }
  return args;
}

async function readJson(filename) {
  return JSON.parse(await readFile(filename, "utf8"));
}

try {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    process.exit(0);
  }
  if (!args.input || !args.output) throw new Error("--input and --output are required");
  const input = await readJson(path.resolve(args.input));
  const suppliedMetadata = args.metadata ? await readJson(path.resolve(args.metadata)) : null;
  const findings = Array.isArray(input) ? input : input.findings;
  const metadata = suppliedMetadata || input.run || input.metadata || {};
  const screenshots = Array.isArray(input)
    ? screenshotsFromRunner(suppliedMetadata)
    : input.screenshots || screenshotsFromRunner(suppliedMetadata || input);
  const result = await buildReport({
    metadata,
    findings,
    screenshots,
    outputDir: path.resolve(args.output),
  });
  console.log(`Generated ${result.summary.groupCount} grouped findings in ${path.resolve(args.output)}`);
} catch (error) {
  console.error(error.message);
  console.error(usage());
  process.exitCode = 1;
}
