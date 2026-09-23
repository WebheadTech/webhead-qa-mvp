import test from "node:test";
import assert from "node:assert/strict";
import { parseSitemapXml, parseRobotsSitemaps } from "../src/discover.mjs";

test("parses sitemap URLs and XML entities", () => {
  const xml = "<urlset><url><loc>https://example.org/a?x=1&amp;y=2</loc></url><url><loc>https://example.org/b</loc></url></urlset>";
  assert.deepEqual(parseSitemapXml(xml), ["https://example.org/a?x=1&y=2", "https://example.org/b"]);
});

test("parses robots sitemap directives", () => {
  assert.deepEqual(parseRobotsSitemaps("User-agent: *\nSitemap: https://example.org/sitemap.xml\n"), ["https://example.org/sitemap.xml"]);
});
