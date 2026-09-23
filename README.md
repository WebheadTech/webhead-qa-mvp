# Webhead Website QA MVP

This project implements the first no-cost-first version of Webhead's centralized Drupal and WordPress testing workflow.

## Current target

```text
SharePoint intake → safe test runner → normalized findings → visual report package → SharePoint handoff
```

The Harris Center is the first pilot. Production form submission and CMS modification remain disabled.

## Project areas

- `runner/` — public-site discovery and Playwright/axe/Lighthouse checks.
- `reporting/` — deterministic triage, accessible dashboards, CSV and JSON outputs.
- `sharepoint/` — mock/live queue worker and Microsoft Graph handoff.
- `scripts/sync-queue-worker.mjs` — no-admin SharePoint/OneDrive queue bridge for the pilot.
- `config/` — site intake configurations.
- `scripts/` — integrated run commands.
- `docs/` — architecture, safety, setup, cost, and approval guidance.

## Quick start

Install the free runner packages once, then run the Harris pilot:

```sh
cd runner && npm install && cd ..
node scripts/run-mvp.mjs --input config/harris.json --output runs/HARRIS-PILOT-001
```

The complete visual package is written under `runs/<run-id>/`. The command requests free axe-core and Lighthouse checks when their packages are available, and records a visible limitation when either capability is unavailable.

## No-cost rule

The default path must run without Power Automate Premium, BrowserStack Accessibility, a paid AI API, or new hosted infrastructure. Paid integrations are optional adapters and remain disabled until Webhead approval.

## GitHub Actions cloud runner

The repository includes GitHub Actions for automated tests, manual website scans, and a five-site weekly scan. These scans run on GitHub-hosted Ubuntu workers, so the QA Mac does not need to be online. Each run produces a downloadable visual report package retained for seven days.

The cloud runner is read-only and never submits forms or changes CMS content. SharePoint queue pickup and report return still require an approved Microsoft workload identity; until then, GitHub Actions artifacts are the cloud output.

See [GitHub Actions operations](docs/GITHUB_ACTIONS.md) for the schedule, manual-run instructions, safety controls, and SharePoint handoff limitation.

## No-admin SharePoint pilot

The preferred pilot connection uses two standard Power Automate flows and the locally synced **Automated Website Testing** library. A five-minute scheduled flow claims one new intake at a time; a second flow returns the completed result. It does not need Power Automate Premium or Entra application permission while the pilot computer is signed in to OneDrive:

```sh
node scripts/sync-queue-worker.mjs --root "/absolute/path/to/Automated Website Testing"
```

See [Power Automate + OneDrive Pilot](docs/POWER_AUTOMATE_NO_ADMIN_SETUP.md) for the Copilot prompts, JSON contracts, safety settings, and acceptance test.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Cost and approval gates](docs/COST_AND_APPROVAL_GATES.md)
- [Operations and rollout](docs/OPERATIONS.md)
- [IT connection worksheet](docs/IT_CONNECTION_WORKSHEET.md)
- [Power Automate + OneDrive pilot](docs/POWER_AUTOMATE_NO_ADMIN_SETUP.md)
- [GitHub Actions operations](docs/GITHUB_ACTIONS.md)
