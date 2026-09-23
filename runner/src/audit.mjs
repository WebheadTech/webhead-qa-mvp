import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { assertPublicDestination } from "./safety.mjs";
import { runAxe } from "./optional.mjs";

const require = createRequire(import.meta.url);

const DEVICES = [
  { name: "desktop", viewport: { width: 1440, height: 900 } },
  { name: "mobile", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
];

const RUNNER_GENERATED_CONSOLE_ERRORS = new Set([
  "Failed to load resource: net::ERR_BLOCKED_BY_CLIENT.Inspector",
]);

export function shouldRecordConsoleError(message) {
  return !RUNNER_GENERATED_CONSOLE_ERRORS.has(String(message).trim());
}

function loadPlaywright() {
  try { return require("playwright"); } catch {
    throw new Error("Playwright is required. Run `npm install` in the runner directory.");
  }
}

export async function auditSite(pages, options) {
  const { chromium } = loadPlaywright();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch {
    browser = await chromium.launch({ headless: true, channel: "chrome" });
  }
  const results = [];
  try {
    for (const device of DEVICES) {
      const context = await browser.newContext({
        viewport: device.viewport,
        isMobile: device.isMobile || false,
        hasTouch: device.hasTouch || false,
        userAgent: `Webhead-QA/0.1 Playwright ${device.name}`,
        javaScriptEnabled: true,
        acceptDownloads: false
      });
      await context.route("**/*", async (route) => {
        const request = route.request();
        if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
          await route.abort("blockedbyclient");
          return;
        }
        if (request.resourceType() === "document") {
          try { await assertPublicDestination(request.url()); }
          catch { await route.abort("blockedbyclient"); return; }
        }
        await route.continue();
      });
      for (let index = 0; index < pages.length; index += 1) {
        const target = pages[index];
        await assertPublicDestination(target);
        const page = await context.newPage();
        const consoleErrors = [];
        page.on("console", (message) => {
          if (message.type() === "error" && shouldRecordConsoleError(message.text())) {
            consoleErrors.push(message.text());
          }
        });
        page.on("pageerror", (error) => consoleErrors.push(error.message));
        let response;
        let navigationError;
        try {
          response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: options.timeoutMs });
          await page.waitForTimeout(options.settleMs);
        } catch (error) {
          navigationError = error.message;
        }
        const safeName = `${String(index + 1).padStart(2, "0")}-${device.name}.png`;
        const screenshotPath = path.join(options.outputDir, "screenshots", safeName);
        await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
        try { await page.screenshot({ path: screenshotPath, fullPage: true }); } catch { /* preserve audit result */ }

        let dom = {
          title: "", h1Count: 0, headings: [], landmarks: { main: 0, header: 0, footer: 0, nav: 0 },
          images: { total: 0, missingAlt: 0, emptyAlt: 0 }, duplicateIds: [],
          controls: { total: 0, missingLabels: 0 }, horizontalOverflow: false,
          dimensions: { scrollWidth: 0, clientWidth: device.viewport.width }
        };
        if (!navigationError) {
          dom = await page.evaluate(() => {
            const controls = [...document.querySelectorAll("input:not([type=hidden]), select, textarea, button")];
            const missingLabels = controls.filter((element) => {
              const id = element.id && CSS.escape(element.id);
              const labelled = id && document.querySelector(`label[for="${id}"]`);
              const wrapping = element.closest("label");
              const named = element.getAttribute("aria-label") || element.getAttribute("aria-labelledby") || element.getAttribute("title") || element.getAttribute("alt") || element.textContent?.trim();
              return !labelled && !wrapping && !named;
            }).length;
            const idCounts = [...document.querySelectorAll("[id]")].filter((element) => element.id).reduce((map, element) => map.set(element.id, (map.get(element.id) || 0) + 1), new Map());
            const images = [...document.images];
            return {
              title: document.title.trim(),
              h1Count: document.querySelectorAll("h1").length,
              headings: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].slice(0, 50).map((heading) => ({ level: Number(heading.tagName[1]), text: heading.textContent.trim().replace(/\s+/g, " ").slice(0, 200) })),
              landmarks: {
                main: document.querySelectorAll("main,[role=main]").length,
                header: document.querySelectorAll("header,[role=banner]").length,
                footer: document.querySelectorAll("footer,[role=contentinfo]").length,
                nav: document.querySelectorAll("nav,[role=navigation]").length
              },
              images: { total: images.length, missingAlt: images.filter((image) => !image.hasAttribute("alt")).length, emptyAlt: images.filter((image) => image.getAttribute("alt") === "").length },
              duplicateIds: [...idCounts].filter(([, count]) => count > 1).map(([id, count]) => `${id} (${count})`).slice(0, 30),
              controls: { total: controls.length, missingLabels },
              horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
              dimensions: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }
            };
          });
        }
        const axe = await runAxe(page, options.axe && !navigationError);
        results.push({
          url: target, finalUrl: page.url(), viewport: device.name,
          ok: Boolean(response?.ok()) && !navigationError, status: response?.status() || null,
          navigationError, consoleErrors: [...new Set(consoleErrors)].slice(0, 20), screenshotPath, axe, ...dom
        });
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  return results;
}
