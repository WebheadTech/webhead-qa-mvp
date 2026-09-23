# Webhead Website QA Operations

## Intake process

1. Add one row to **Website Testing Intake**.
2. Keep production form submission set to **No**.
3. Add representative paths under **Critical Pages**, one per line.
4. Leave credentials blank for a public test. For a future authenticated test, enter only an approved secret profile name—never a password or token.
5. Set **Status** to `New`. The worker validates and advances the row; humans own the final `Complete` decision.

The controlled SharePoint choices cover Drupal and WordPress, Production/Staging/Development, test scope, schedule, approval state, workflow status and final result.

## Local pilot

```sh
cd runner
npm install
cd ..
node scripts/run-mvp.mjs --input config/harris.json --output runs/HARRIS-PILOT-001
```

Open `executive-dashboard.html` for the manager view and `detailed-report.html` for triage. `findings.csv` is the importable issue log. Screenshots and machine-readable evidence remain in the same run folder.

## SharePoint connection

For the pilot, use the standard Power Automate + OneDrive bridge in `POWER_AUTOMATE_NO_ADMIN_SETUP.md`. It uses the flow owner's existing SharePoint permissions and does not require Entra application consent or Premium connectors. The QA computer must remain on, signed in to OneDrive, and running `scripts/sync-queue-worker.mjs`.

The original no-Premium Graph poller remains available in `sharepoint/` as the stronger long-term service identity. Robert or IT must provide an Entra application with selected access to only the existing intake List and report library before that path can be enabled. Follow `sharepoint/SETUP.md` and test mock mode before enabling Graph mode.

The library created by Robert is named **Automated Website Testing**. The worker uploads each run into `Client/Site/Run ID/` and updates the intake row with counts, result, timestamp and report link.

## ADA/accessibility interpretation

Automated axe and Lighthouse findings catch many repeatable problems but do not prove ADA or WCAG conformance. Every release still needs a human keyboard journey, zoom/reflow check, focus review, and a short NVDA screen-reader pass on the critical pages. The report labels automated results and limitations accordingly.

## AI policy

The default triage is deterministic and free. It groups duplicate findings by rule and shared component/selector. The optional AI interface remains disabled until Webhead approves a provider, budget, data-handling terms and human-review rules. AI may draft summaries or remediation suggestions; it cannot close an issue or approve a release.

## Routine cadence

- Per run: review Red/Amber results and anything marked for human review.
- Weekly during the pilot: check failed/blocked queue items and storage growth.
- Monthly: review false positives, recurring shared-component defects and tool coverage.
- After approval: add BrowserStack real-device sessions and axe DevTools Pro results without changing the intake/report contracts.
