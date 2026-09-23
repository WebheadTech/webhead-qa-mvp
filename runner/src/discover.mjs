import { assertPublicDestination, parsePublicHttpUrl, sameSite, safePageLimit } from "./safety.mjs";

const COMMON_SITEMAPS = ["/sitemap.xml", "/sitemap_index.xml"];

export function parseSitemapXml(xml) {
  const urls = [];
  const regex = /<loc\b[^>]*>([\s\S]*?)<\/loc>/gi;
  for (const match of xml.matchAll(regex)) {
    urls.push(match[1].trim().replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
  }
  return urls;
}

export function parseRobotsSitemaps(text) {
  return String(text).split(/\r?\n/).map((line) => line.match(/^\s*Sitemap\s*:\s*(.+?)\s*$/i)?.[1])
    .filter(Boolean);
}

async function safeFetch(url, { timeoutMs = 12_000, maxBytes = 5_000_000 } = {}) {
  await assertPublicDestination(url);
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "user-agent": "Webhead-QA/0.1 (+read-only website quality check)" }
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const length = Number(response.headers.get("content-length") || 0);
  if (length > maxBytes) throw new Error(`Response exceeds ${maxBytes} bytes`);
  const text = await response.text();
  if (Buffer.byteLength(text) > maxBytes) throw new Error(`Response exceeds ${maxBytes} bytes`);
  return text;
}

async function readSitemap(url, baseUrl, seen, collected, depth = 0) {
  if (depth > 2 || seen.has(url) || collected.length >= 500) return;
  seen.add(url);
  let xml;
  try { xml = await safeFetch(url); } catch { return; }
  const entries = parseSitemapXml(xml);
  const isIndex = /<sitemapindex\b/i.test(xml);
  if (isIndex) {
    for (const entry of entries.slice(0, 20)) {
      if (!sameSite(entry, baseUrl)) continue;
      await readSitemap(entry, baseUrl, seen, collected, depth + 1);
      if (collected.length >= 500) break;
    }
    return;
  }
  for (const entry of entries) {
    if (sameSite(entry, baseUrl) && collected.length < 500) collected.push(parsePublicHttpUrl(entry).href);
  }
}

function representativeUrls(urls, limit) {
  const buckets = [
    /\/contact\/?$/i, /\/search(?:\/|\?|$)/i, /\/locations?(?:\/|$)/i,
    /\/services?(?:\/|$)/i, /accessib|ada|508/i, /news|article|blog/i
  ];
  const selected = [];
  for (const pattern of buckets) {
    const found = urls.find((url) => pattern.test(url) && !selected.includes(url));
    if (found) selected.push(found);
  }
  for (const url of urls) {
    if (!selected.includes(url)) selected.push(url);
    if (selected.length >= limit) break;
  }
  return selected.slice(0, limit);
}

export async function discoverPages(config) {
  const base = await assertPublicDestination(config.baseUrl || config.url);
  const limit = safePageLimit(config.maxPages);
  const critical = (config.criticalPages || []).map((value) => parsePublicHttpUrl(value, base).href)
    .filter((value) => sameSite(value, base));
  const sitemapCandidates = [];
  if (config.sitemapUrl) sitemapCandidates.push(parsePublicHttpUrl(config.sitemapUrl, base).href);
  try {
    const robots = await safeFetch(new URL("/robots.txt", base).href, { maxBytes: 500_000 });
    sitemapCandidates.push(...parseRobotsSitemaps(robots).filter((url) => sameSite(url, base)));
  } catch { /* robots is optional */ }
  sitemapCandidates.push(...COMMON_SITEMAPS.map((path) => new URL(path, base).href));

  const collected = [];
  const seen = new Set();
  for (const sitemap of [...new Set(sitemapCandidates)]) {
    await readSitemap(sitemap, base.href, seen, collected);
    if (collected.length) break;
  }
  const candidates = [...new Set([base.href, ...critical, ...representativeUrls(collected, limit)])];
  return {
    baseUrl: base.href,
    pages: candidates.slice(0, limit),
    discoveredCount: collected.length,
    sitemapChecked: [...seen]
  };
}
