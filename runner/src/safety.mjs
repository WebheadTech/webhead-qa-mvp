import dns from "node:dns/promises";
import net from "node:net";

export const MAX_PAGE_CAP = 50;

export function isPrivateIp(address) {
  if (net.isIPv4(address)) {
    const [a, b, c] = address.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0 && (c === 0 || c === 2)) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (net.isIPv6(address)) {
    const value = address.toLowerCase();
    const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
    if (mapped) return isPrivateIp(mapped);
    return value === "::" || value === "::1" || value.startsWith("fc") ||
      value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") ||
      value.startsWith("fea") || value.startsWith("feb") || value.startsWith("ff") ||
      value.startsWith("2001:db8");
  }
  return true;
}

export function parsePublicHttpUrl(input, base) {
  let url;
  try {
    url = base ? new URL(input, base) : new URL(input);
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error(`Only http/https URLs are allowed: ${url.href}`);
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error(`Local hostnames are blocked: ${host}`);
  }
  if (net.isIP(host) && isPrivateIp(host)) {
    throw new Error(`Private or reserved IPs are blocked: ${host}`);
  }
  url.hash = "";
  return url;
}

export async function assertPublicDestination(input, { lookup = dns.lookup } = {}) {
  const url = parsePublicHttpUrl(input);
  if (net.isIP(url.hostname)) return url;
  const records = await lookup(url.hostname, { all: true, verbatim: true });
  if (!records.length) throw new Error(`No DNS addresses found for ${url.hostname}`);
  const privateRecord = records.find((record) => isPrivateIp(record.address));
  if (privateRecord) {
    throw new Error(`Blocked destination: ${url.hostname} resolves to ${privateRecord.address}`);
  }
  return url;
}

export function sameSite(candidate, baseUrl) {
  const a = parsePublicHttpUrl(candidate, baseUrl);
  const b = parsePublicHttpUrl(baseUrl);
  return a.origin === b.origin;
}

export function safePageLimit(value) {
  const number = Number.parseInt(value ?? "10", 10);
  if (!Number.isFinite(number) || number < 1) return 10;
  return Math.min(number, MAX_PAGE_CAP);
}

export function sanitizeSlug(value) {
  const slug = String(value || "site").toLowerCase().replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug.slice(0, 80) || "site";
}
