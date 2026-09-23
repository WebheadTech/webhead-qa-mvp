import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);

export function optionalCapabilities() {
  const available = { axe: false, lighthouse: false };
  try { require.resolve("@axe-core/playwright"); available.axe = true; } catch { /* optional */ }
  try { require.resolve("lighthouse"); available.lighthouse = true; } catch { /* optional */ }
  return available;
}

export async function runAxe(page, enabled) {
  if (!enabled) return { status: "disabled", violations: [] };
  try {
    const { AxeBuilder } = require("@axe-core/playwright");
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    return { status: "complete", violations: result.violations };
  } catch (error) {
    return { status: "unavailable", reason: error.message, violations: [] };
  }
}

export async function runLighthouse(url, outputDir, enabled) {
  if (!enabled) return { status: "disabled" };
  let cli;
  try { cli = require.resolve("lighthouse/cli/index.js"); } catch {
    return { status: "unavailable", reason: "Install the optional lighthouse package to enable this check." };
  }
  const outputPath = path.join(outputDir, "lighthouse.json");
  fs.mkdirSync(outputDir, { recursive: true });
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cli, url, "--quiet", "--chrome-flags=--headless=new --no-sandbox", "--output=json", `--output-path=${outputPath}`], { stdio: "pipe" });
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("close", (code) => resolve(code === 0 ? { status: "complete", outputPath } : { status: "failed", reason: stderr.slice(-1000) }));
  });
}
