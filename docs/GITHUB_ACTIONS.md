# GitHub Actions operations

GitHub Actions runs the public-site QA workload on disposable GitHub-hosted Ubuntu runners. The automated test and scheduled scan paths no longer require the QA Mac to be online.

## Workflows

### CI

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests. It verifies:

- the Playwright runner;
- report grouping and rendering;
- the synchronized queue bridge; and
- the SharePoint adapter.

### Website QA scans

`.github/workflows/website-qa.yml` supports:

- a manual **Run workflow** action for one site or all configured sites; and
- an automatic weekly run at 8:17 AM Monday in `America/Chicago`.

The fixed matrix covers the Harris Center, NTBHA, Harris Center Foundation, Harris Family Center, and Webhead Technologies. Each scan is read-only, tests desktop and mobile viewports, blocks private-network targets, and never fills or submits forms.

Each site receives its own downloadable `qa-report-*` artifact containing the executive dashboard, detailed report, CSV, JSON, Lighthouse output, and supporting evidence. Artifacts expire after seven days to control storage usage.

## Manual run

1. Open the repository's **Actions** tab.
2. Choose **Website QA scans**.
3. Select **Run workflow**.
4. Choose one site or `all` and select the page cap.
5. Open the completed run to review its summary and download the report artifact.

## Safety and permissions

The workflows declare read-only repository access. They use only official GitHub actions pinned to reviewed commit SHAs. Website configurations must contain public HTTP or HTTPS targets; the runner blocks localhost and private-network destinations.

Do not place credentials, SharePoint identifiers, certificates, or tokens in workflow YAML or committed configuration. Use GitHub environment secrets only after the corresponding Webhead and IT approvals.

## SharePoint handoff limitation

The weekly and manual cloud scans are independent of the QA Mac, but they do not currently claim items from the SharePoint intake List or return reports to its document library. That final handoff requires an approved non-interactive Microsoft identity, preferably workload identity federation or a certificate-backed application restricted to the two approved SharePoint Lists.

Until that identity is approved, GitHub Actions artifacts are the authoritative cloud output for these runs. The existing Power Automate and OneDrive bridge may remain paused or be used separately for SharePoint-only intake testing.

## Cost controls

- Use standard `ubuntu-latest` runners only.
- Keep the scan matrix at no more than two simultaneous sites.
- Retain artifacts for seven days.
- Keep the normal schedule weekly rather than hourly.
- Configure a GitHub Actions budget before changing the repository to private or increasing frequency.

Public repositories receive free standard GitHub-hosted runner minutes, but public scheduled workflows can be disabled after long repository inactivity. Webhead should keep this repository private for company use and confirm the organization's included Actions allowance and budget.
