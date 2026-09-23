# Webhead Website QA MVP Architecture

## Objective

Turn one SharePoint intake record into a safe, repeatable website quality run and return a visual report package without requiring paid connectors, paid AI, or production form submissions.

## System flow

1. A Webhead staff member creates or updates a row in the **Website Testing Intake** Microsoft List.
2. The no-premium worker polls the List through Microsoft Graph for `Status = Queued`.
3. The worker validates the target, writes an immutable intake snapshot, and starts the local runner.
4. The runner tests the approved public URLs in desktop and mobile profiles.
5. The reporting layer groups repeated findings and produces HTML, CSV, and JSON outputs.
6. The worker uploads the run folder to **Automated Website Testing** and updates the List with counts, result, and report link.
7. A human reviews accessibility impact and changes the record to `Complete`.

## Components

| Component | MVP implementation | Paid upgrade later |
|---|---|---|
| Intake and queue | SharePoint List already created | Power Apps form if needed |
| Queue trigger | Scheduled Microsoft Graph poller | Power Automate Premium HTTP/custom connector |
| Browser tests | Playwright local Chromium/mobile emulation | BrowserStack real browser/device matrix |
| Accessibility | `axe-core` plus DOM checks | BrowserStack Accessibility and axe DevTools Pro automation |
| Performance | Lighthouse CI when installed | Hosted performance history/service |
| Triage | Deterministic component/rule grouping | Approved AI API for summaries and remediation drafts |
| Reports | Local accessible HTML + CSV + JSON | Hosted dashboard/BI integration |
| Hosting | Existing workstation or existing CI allowance | Dedicated cloud runner |

## Safety boundaries

- Production runs are read-only unless an authorized intake record explicitly allows an action.
- Form submission, account creation, payments, publish/delete operations, and telephone/email actions are disabled by default.
- Localhost, link-local, and private IP targets are rejected unless an approved internal-runner policy is configured.
- Credentials are referenced by a profile name and remain in an approved secret store.
- Public and authenticated baselines are separate runs.
- Automated accessibility results are findings, not a legal or WCAG conformance declaration.
- AI cannot close findings or approve a release.

## Run folder contract

```text
runs/<run-id>/
├── intake.json
├── run.json
├── findings.json
├── screenshots/
├── raw/
├── executive-dashboard.html
├── detailed-report.html
├── findings.csv
├── summary.json
└── screenshots-manifest.json
```

## Status state machine

```text
New → Validating → Queued → Running → AI Review → Human Review → Complete
                    ↘ Blocked
                    ↘ Failed
```

The free MVP may skip `AI Review` when the optional provider is disabled and move directly from `Running` to `Human Review`.

## Definition of done

- Harris Center runs from the committed intake configuration.
- Six approved pages are tested without production changes.
- Results include desktop/mobile evidence and normalized findings.
- Visual HTML and CSV reports are created in one run folder.
- Mock SharePoint mode demonstrates queue-to-completion without credentials.
- Live SharePoint setup instructions use least-privilege selected permissions.
- Paid services remain disabled unless explicit credentials and feature flags are supplied.
