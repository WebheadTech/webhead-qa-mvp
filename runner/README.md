# Webhead Website QA Runner

This is the free, read-only automation engine for the Webhead SharePoint website intake MVP. It accepts a URL or JSON intake record, discovers a capped set of same-origin pages, opens each page at desktop and mobile sizes, saves screenshots, and produces normalized JSON and CSV findings.

## What it checks

- HTTP/navigation success and document titles
- H1 count and a heading inventory
- `main`, banner, footer, and navigation landmarks
- missing image `alt` attributes
- duplicate IDs
- form controls missing accessible names
- horizontal overflow
- browser console errors
- desktop and mobile screenshots
- optional axe-core scans when the free package is installed
- optional Lighthouse audit of the base URL when the free package is installed

The runner never fills or submits forms. It does not log in, publish content, click destructive controls, or claim legal/ADA/WCAG compliance.

## Install

Requirements: Node.js 20 or newer and Chrome/Chromium. All listed packages are free/open source.

```sh
cd webhead-qa-mvp/runner
npm install
npx playwright install chromium
```

If your machine already has Google Chrome, the runner automatically tries it when the bundled Playwright browser is unavailable.

## Run

Audit a URL:

```sh
npm run audit -- https://example.org --max-pages 5
```

Run the Harris pilot configuration:

```sh
npm run audit -- --config config/harris.example.json
```

Enable the optional free axe integration:

```sh
npm run audit -- --config config/harris.example.json --axe
```

Enable the optional free Lighthouse audit (base URL only):

```sh
npm run audit -- --config config/harris.example.json --lighthouse
```

Choose a predictable artifact folder for a SharePoint/Power Automate job:

```sh
npm run audit -- --config intake.json --output artifacts/RUN-1234
```

Outputs:

```text
artifacts/<site>-<timestamp>/
├── report.json
├── run.json
├── findings.json
├── findings.csv
└── screenshots/
    ├── 01-desktop.png
    └── 01-mobile.png
```

## Intake JSON

See [`config/harris.example.json`](config/harris.example.json). Recognized keys are:

- `runId`, `siteName`, `client`
- `baseUrl` (required unless a CLI URL is supplied)
- `cms`, `environment`, `scope`
- `sitemapUrl`
- `criticalPages` (relative or absolute, same origin only)
- `maxPages` (default 10, hard cap 50)
- `formSubmissionAllowed` (always forced to `false` by this MVP)

## Safety controls

- Only HTTP/HTTPS destinations are allowed.
- `localhost`, `.local`, private IPv4/IPv6, link-local, loopback, reserved, and multicast destinations are blocked.
- Every page and sitemap destination is checked before access.
- Sitemap traversal stays on the submitted origin, is depth-limited, and caps downloaded content.
- Redirects are rejected during sitemap discovery.
- Browser navigation is read-only and time-bounded.
- Browser requests using POST, PUT, PATCH, DELETE, or other non-read methods are blocked before they leave the browser.
- Every top-level document navigation, including redirects, is checked against the public-destination policy.
- Page count is hard-capped at 50; the recommended pilot cap is 5–10.
- Screenshots may contain visible public-page information; apply SharePoint access and retention controls.

DNS rebinding protection in a long-running hostile environment should additionally be enforced at the runner network/firewall layer. An allowlist of Webhead-owned client domains is recommended before production deployment.

## Free-tool approach

The core uses Node.js and Playwright. axe-core and Lighthouse are optional free dependencies. If they are unavailable, the run finishes with an explicit limitation instead of silently claiming those checks ran. BrowserStack and axe DevTools Pro are not required for this MVP; they can be added after budget approval.

## Tests

```sh
npm test
```

The current tests cover URL safety, page caps, sitemap/robots parsing, and CSV escaping. A production pipeline should add a local fixture site and end-to-end browser tests.

## SharePoint handoff

The intended free/low-cost sequence is:

1. Export or send one Microsoft List record as JSON.
2. Run `webhead-qa --config intake.json --output artifacts/<Run ID>` on an existing Webhead machine or existing CI runner.
3. Upload `run.json`, `findings.json`, `findings.csv`, and `screenshots/` to the run folder in the Automated Website Testing document library.
4. Update the List record with status, counts, and the report folder link.

Power Automate Premium is avoidable during the pilot by having a scheduled local job poll/export queued records through an approved standard process, or by manually downloading the JSON/CSV and running the command. Direct custom HTTP API triggering can be added after licensing approval.
