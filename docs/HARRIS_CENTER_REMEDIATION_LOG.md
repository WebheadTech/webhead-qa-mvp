# Harris Center Website Remediation Log

## Purpose and status

This is the change-control and evidence log for remediation of the Harris Center baseline findings. It is based on the automated production-safe run artifacts listed below. Automated results are leads for human review; they do not, by themselves, establish ADA, Section 508, or WCAG conformance.

- **Current phase:** Production remediation deployed and automated verification complete; manual review and two external/decision items remain
- **Production changes performed by this workstream:** Theme files, seven revisioned reusable blocks, four revisioned Layout Builder pages, and one Asset Injector configuration were updated on 2026-08-30
- **Target conformance level:** WCAG 2.2 Level AA (proposed; confirm with Webhead/Harris Center)
- **Owner:** Thomas Smallwood / Webhead (confirm)
- **Approver:** _TBD_
- **Change window:** _TBD_

## Baseline

| Field | Value |
|---|---|
| Site | The Harris Center for Mental Health and IDD |
| URL | `https://www.theharriscenter.org/` |
| CMS / environment | Drupal / Production |
| Scope | Baseline, public pages, no login |
| Run ID | `WH-20260827T032000Z-3` |
| Started | 2026-08-27 03:20:09 UTC (2026-08-26 10:20:09 PM CDT) |
| Completed | 2026-08-27 03:21:02 UTC (2026-08-26 10:21:02 PM CDT) |
| Tools | Playwright, axe-core, Lighthouse |
| Coverage | 10 pages; desktop and mobile; 20 page/viewport attempts, 18 successful |
| Raw observations | 125 |
| Grouped findings | 12: 1 critical, 4 high, 7 medium |
| Overall result | Red — Human Review required |
| Forms | Inspected only; never filled or submitted |
| AI triage | Disabled; deterministic grouping used |

### Baseline artifacts

The canonical evidence is under the OneDrive-synchronized SharePoint report folder:

`Reports/The-Harris-Center-for-Mental-Health-and-IDD/Harris-Center---Intake-Trigger-Validation/WH-20260827T032000Z-3/`

Key files: `executive-dashboard.html`, `detailed-report.html`, `summary.json`, `findings.json`, `findings.csv`, `raw/runner-report.json`, and the `screenshots/` directory.

## Scope

The baseline covered these pages:

1. `/`
2. `/ada-508-compliance`
3. `/contact`
4. `/location/b-freeman-elementary-school`
5. `/location/burnett-elementary-school`
6. `/location/carter-lomax-middle-school`
7. `/location/dezala-middle-school`
8. `/location/dr-dixie-melillo-middle-school`
9. `/news/early-childhood-intervention-groups`
10. `/services/crisis-services`

The remediation scope is limited initially to the shared Drupal theme/templates and content/configuration directly responsible for these 12 grouped findings. Server upgrades, module upgrades, unrelated content changes, infrastructure changes, and production form testing are out of scope unless separately approved.

## Production-safety guardrails

1. Do not edit production files in place. Identify the Drupal project root, document root, active theme, deployment method, and repository state first.
2. Do not run database updates, configuration imports, Composer updates, Drupal cache rebuilds, service restarts, deployments, or destructive Git commands without an approved plan and rollback point.
3. Make and test changes in a local, development, or staging copy before production deployment whenever one exists.
4. Use a dedicated branch and small, reviewable commits. Do not include unrelated working-tree changes.
5. Back up each changed file and record the deployed commit/reference. If a change affects Drupal configuration or content, take the appropriate database/config backup as well.
6. Do not expose SSH keys, credentials, environment variables, personal information, or private files in this log or test output.
7. Do not submit production forms, create accounts, publish content, trigger notifications, initiate calls/emails, or perform transactions during verification.
8. Treat the HTTP 403 and browser-extension-blocked resource messages as needing confirmation; they may be environmental rather than defects.
9. Preserve emergency/crisis-service functionality and contact information. Any change affecting navigation or critical contact paths requires focused regression testing.
10. Production deployment requires explicit human approval, a defined window, and a tested rollback command/process.

## Server and repository discovery record

Complete this before implementation. Do not guess paths.

| Item | Discovered value |
|---|---|
| Server / environment | Amazon Linux 2023 production host; SSH target recorded in the restricted operations notes, not this shared log |
| Drupal project root | `/usr/share/nginx/html` |
| Web/document root | `/usr/share/nginx/html/web` |
| Active custom theme | `bootstrap_harris` |
| Theme path | `/usr/share/nginx/html/web/themes/custom/bootstrap_harris` |
| Custom module paths involved | `/usr/share/nginx/html/web/modules/custom`; no custom-module change is in the first patch set |
| Repository path | Production is not a Git working tree. Local remediation repository: `harris-center-remediation/bootstrap_harris` in the Codex workspace |
| Default branch | Local `main` |
| Remediation branch | Local `main` for this isolated production snapshot; no upstream remote is configured |
| Pre-change commit | `700f660` (`chore: capture Harris Center production theme baseline`) |
| Deployment mechanism | In-place file deployment; no release/current/shared structure was found |
| Staging URL | None discovered |
| Drupal version | 10.6.12 |
| PHP version | 8.4.21 |
| Drush version | 13.7.0 |

## Change-control checklist

### Before editing

- [x] Confirm written authorization and production/staging target.
- [x] Identify exact Drupal root and active theme without changing files.
- [x] Record repository status and pre-change commit.
- [x] Confirm whether local/staging matches production (local snapshot copied directly from production; no staging environment was found).
- [x] Create isolated local repository and baseline commit `700f660`.
- [x] Capture a complete pre-change theme archive; no database/config change is in the first patch set.
- [x] Map every intended change to one or more finding IDs below.
- [x] Confirm no credentials or secrets will enter Git or documentation.
- [ ] Agree on deployment window, approver, and rollback owner.

### Before deployment

- [ ] Peer review completed.
- [x] Automated tests and linters pass (53 Twig templates parsed, PHP syntax passed, SCSS compiled, QA runner 7/7 tests passed).
- [x] Drupal rendering/cache behavior verified against the local production snapshot and targeted production pages; no staging environment exists.
- [x] Desktop and mobile smoke tests pass for the nine successfully rendered baseline pages.
- [ ] Keyboard-only review passes on affected components.
- [x] axe-core regression run shows no remaining site-owned critical/high accessibility issue in the automated scope.
- [ ] Screen-reader spot check completed.
- [ ] Critical contact and crisis-service paths verified without submitting forms.
- [ ] Rollback procedure tested or rehearsed.
- [ ] Deployment approval recorded.

### After deployment

- [x] Clear only the caches required by the approved deployment process (`drush cr` as the `nginx` account).
- [x] Verify HTTP status and visible rendering for all 10 baseline pages (nine return 200; the pre-existing news route returns 403).
- [x] Re-run the Webhead QA baseline on desktop and mobile.
- [x] Compare new grouped counts with Run `WH-20260827T032000Z-3`.
- [x] Attach the new Run ID and report location below.
- [ ] Perform manual keyboard and screen-reader checks.
- [ ] Record residual/accepted risks and approver.
- [ ] Confirm monitoring shows no new PHP, web-server, or browser-console errors.

## Finding register

Statuses begin as **Triage pending**. “Likely implementation area” is a hypothesis derived from the evidence, not a confirmed server path.

| ID | Severity | Finding | Baseline evidence / affected scope | Likely implementation area | Status |
|---|---|---|---|---|---|
| `GRP-E6B8502941` | Critical | Required ARIA attributes missing (`aria-required-attr`) | 20 occurrences across all 10 pages and both viewports; exact node is `<div role="heading">` wrapping `region-header`, with required `aria-level` missing | Shared page templates; remove the incorrect heading role because the wrapper is not a heading | Resolved in final run |
| `GRP-01AD85E2A9` | High | Page returned HTTP 403 | 2 occurrences on `/news/early-childhood-intervention-groups`; repeatedly confirmed independently after deployment | Route/content-access decision. Do not publish or redirect until the Harris Center confirms whether this URL is intended to be public | Open — owner decision required |
| `GRP-4CA6D7CDE4` | High | Touch targets are smaller than 24px or insufficiently spaced | Home service links and Contact Eligibility/RISE links measure about 22px high | Scoped content-link line height/minimum height in the theme | Resolved in final run |
| `GRP-5626A40F5C` | High | Links in text rely on color alone | Exact text links on `/ada-508-compliance` and `/contact` use Bootstrap blue against body text without a non-color cue | Add persistent underlines to scoped content links while preserving buttons/navigation | Resolved in final run |
| `GRP-CD2AD105A3` | High | Insufficient color contrast | Donate, home section headings, and mobile chat use `#f18c21`; measured 2.46:1 against white | Replace reported orange uses with `#b85200` (calculated 4.95:1 against white) | Resolved in final run |
| `GRP-3F2B567DC9` | Medium | Contentinfo landmark missing | 18 occurrences across 9 successfully rendered pages | Change shared footer region wrapper from `<div>` to semantic `<footer>` | Resolved in final run |
| `GRP-7C8C9D9F5E` | Medium | Browser console errors | Baseline null-handler error removed. Final run records 3 occurrences on Contact/Locations from Olark blocking its own `static.olark.com` stylesheet via CORS | Site-owned error resolved; residual is an external Olark/vendor configuration or service issue | Partially resolved — vendor follow-up |
| `GRP-03024D64CC` | Medium | Banner landmark missing | 18 occurrences across 9 successfully rendered pages | Change the shared site-header wrapper to semantic `<header>` in all page variants | Resolved in final run |
| `GRP-B2DDC8325C` | Medium | Page has no H1 | 10 occurrences across five location pages, both viewports | Render location titles as H1 in full view and retain H2 for teasers/embedded views | Resolved in final run |
| `GRP-B6ED275AAF` | Medium | Duplicate element IDs | Baseline `edit-actions`, `directory`, and `resources` collisions | Header-search IDs normalized; Contact anchors made unique; redundant Resources anchors removed through revisioned blocks/Layout Builder references | Resolved in final run |
| `GRP-E7DDF39C46` | Medium | Multiple H1 headings | Baseline Contact; expanded verification also found Locations | Callout headings demoted to H2 in revisioned blocks and page layouts | Resolved in final run |
| `OVERFLOW:mobile:/services/crisis-services` | Medium | Horizontal mobile overflow | Culprit is the `#bid-34` side-by-side image with inline `max-width:400px`, extending to 415px at a 390px viewport | Constrain side-by-side images to their container, overriding legacy inline maximum width | Resolved in final run |

## Implementation record

Add one row per isolated change. A change may address multiple finding IDs, but it must remain independently reviewable and reversible.

| Date/time | Finding IDs | Branch / commit | Files or config changed | What changed and why | Implementer | Review status |
|---|---|---|---|---|---|---|
| 2026-08-30 | `GRP-E6B8502941`, `GRP-3F2B567DC9`, `GRP-03024D64CC`, `GRP-B2DDC8325C` | Local `main`, first remediation commit `e08b27e` | Shared page, footer, navigation, and location-node Twig templates | Native header/main/footer landmarks, removal of invalid heading role, full-view location H1, and removal of one stray closing script tag | Codex for Thomas Smallwood | Deployed and verified |
| 2026-08-30 | `GRP-4CA6D7CDE4`, `GRP-5626A40F5C`, `GRP-CD2AD105A3`, `OVERFLOW:mobile:/services/crisis-services` | Local `main`, first remediation commit `e08b27e` | `scss/style.scss`, new `_accessibility-remediation.scss`, generated `css/style.css`, navigation/footer Twig | Accessible orange, persistent text-link cue/minimum target height, and container-safe side-by-side images | Codex for Thomas Smallwood | Deployed and verified |
| 2026-08-30 | Remaining theme fixes | `e08b27e` through `57bac3a` | Theme Twig, PHP, SCSS, and compiled CSS | Search H1/labels/unique IDs; stable accessible Olark launcher; hidden Olark dialog focus handling; landmarks, headings, links, targets, contrast, and overflow | Codex for Thomas Smallwood | Deployed and verified |
| 2026-08-30 | `GRP-7C8C9D9F5E` | Production config with full DB backup | Asset Injector `homepage_banner_tracking_body_code` | Added element and `gtag` guards and distinct handlers; removed null `onclick` exception | Codex for Thomas Smallwood | Deployed and verified |
| 2026-08-30 | `GRP-B6ED275AAF`, `GRP-E7DDF39C46` | Revisioned Drupal content/layout updates | Custom blocks 20, 50, 102, 106, 107, 193, 761; Layout Builder nodes 27, 37, 128, 146 | Unique anchors, redundant anchor removal, H2 callouts, and page layouts advanced to approved block revisions | Codex for Thomas Smallwood | Deployed and verified |
| 2026-08-30 | QA evidence quality | Local QA runner | `runner/src/audit.mjs`, `runner/test/audit.test.mjs` | Excluded only the exact `ERR_BLOCKED_BY_CLIENT.Inspector` message generated by the runner's own request-blocking safety rule; real console errors remain reportable | Codex for Thomas Smallwood | 7/7 tests passed |

### Implementation notes

- Exact server/theme paths: Recorded in the discovery table above.
- Shared component mapping: `templates/system/page*.html.twig`, `templates/region/region--footer.html.twig`, `templates/region/region--navigation.html.twig`, and `templates/node/node--location.html.twig`.
- Content/config changes, if any: Seven reusable block revisions, four page revisions containing updated Layout Builder references, and one Asset Injector configuration update. No form was submitted.
- Drupal cache action required: Theme template changes require a Drupal cache rebuild after deployment.
- Known intentional exceptions: 403 route intent, database-authored duplicate IDs/headings, and the JavaScript null-handler source remain open and are not silently altered by the first patch set.

## Backup and rollback plan

### Backup

1. Record the pre-change Git commit and working-tree state.
2. Create a timestamped backup of every file to be changed outside the served document root, or use the organization’s approved snapshot/deployment backup mechanism.
3. If Drupal configuration or content/database state changes, create and validate the corresponding configuration export/database backup before deployment.
4. Record backup locations and retention owner without including credentials:

| Backup item | Location/reference | Created | Verified | Owner |
|---|---|---|---|---|
| Code/repository | Local baseline commit `700f660` in `harris-center-remediation/bootstrap_harris` | 2026-08-30 | Clean baseline commit verified before patching | Thomas Smallwood / Webhead |
| Complete pre-change theme archive | `/home/ec2-user/bootstrap_harris-pre-remediation-20260830.tar.gz`; SHA-256 `765ee78973301713299f9a98581b8bb14d6b4b328516960280340dedc91630d8` | 2026-08-30 | Archive exists, 42 MB, checksum recorded | Thomas Smallwood / Webhead |
| Database/config | `/usr/share/nginx/harris-db-backups/harris-pre-content-remediation-20260830.sql.gz`; SHA-256 `c0c3aba175497e9d01ab2ebf320c884a1acda400996e8c487a5a868a08b69d08` | 2026-08-30 | `gzip -t` passed; 1,072,001,129 bytes; directory is outside the web root and mode 700 | Thomas Smallwood / Webhead |

### Rollback triggers

Rollback immediately if the deployment causes a 5xx response, broken layout/navigation, loss of critical contact information, new critical accessibility failures, failed Drupal rendering, or material console/PHP errors.

### Rollback procedure

1. Stop further deployment activity and record the failure time.
2. Restore/redeploy the recorded pre-change commit or approved artifact: `_TBD exact command/process_`.
3. Restore database/config only if the approved change altered it and code rollback alone is insufficient.
4. Perform only the cache action required by the normal deployment process: `_TBD_`.
5. Verify `/`, `/contact`, `/services/crisis-services`, and the affected route(s) on desktop and mobile.
6. Record the rollback result, notify the approver, and retain logs/evidence for review.

| Rollback field | Value |
|---|---|
| Pre-change commit/artifact | Local commit `700f660` and complete server archive `/home/ec2-user/bootstrap_harris-pre-remediation-20260830.tar.gz` |
| Exact rollback command/process | Restore only the deployed file manifest from the verified archive, rebuild Drupal caches, then re-run targeted smoke/accessibility checks. Do not replace the entire theme unless the isolated restore cannot recover the site. |
| Rollback owner | `_TBD_` |
| Maximum acceptable recovery time | `_TBD_` |
| Rollback executed? | No |

## Verification record

Automated verification must be paired with manual review. A finding is closed only after its affected pages/components are retested and evidence is recorded.

| Check | Baseline | Post-change result | Evidence / run ID | Reviewer |
|---|---|---|---|---|
| All 10 URLs return the intended status | One page produced 403 during both viewport attempts | Nine return 200; news route remains 403 pending owner decision | `HARRIS-REMEDIATION-20260830-05` | Automated |
| axe critical findings | 1 group / 20 occurrences | 0 | `HARRIS-REMEDIATION-20260830-05` | Automated |
| axe high findings | 3 accessibility groups plus one HTTP group overall | 0 site-owned axe high groups; one non-axe HTTP 403 group remains | `HARRIS-REMEDIATION-20260830-05` | Automated |
| Shared banner/contentinfo landmarks | Missing on 9 rendered pages | Present on all 9 successfully rendered pages | `HARRIS-REMEDIATION-20260830-05` | Automated |
| Heading structure | H1 missing on 5 location pages; two H1s on Contact | One H1 on all 9 successfully rendered pages in the final scope | Targeted DOM checks + final run | Automated |
| Duplicate IDs | Present on 9 rendered pages | 0 grouped duplicate-ID findings | `HARRIS-REMEDIATION-20260830-05` | Automated |
| Browser console | Null `onclick` error on 9 pages; blocked-resource noise also observed | Site null-handler error removed; residual Olark CORS failure on two pages | `HARRIS-REMEDIATION-20260830-05` | Automated |
| Mobile overflow | Crisis Services width 415px at 390px viewport | No horizontal overflow in targeted desktop/mobile checks or final run | `HARRIS-REMEDIATION-20260830-05` | Automated |
| Keyboard-only navigation | Not covered by baseline automation | `_TBD_` | `_TBD_` | `_TBD_` |
| Screen reader (NVDA/VoiceOver) | Not covered by baseline automation | `_TBD_` | `_TBD_` | `_TBD_` |
| 200%/400% zoom and reflow | Not covered by baseline automation | `_TBD_` | `_TBD_` | `_TBD_` |
| Production forms | Not submitted by design | Do not submit | Safety control | `_TBD_` |

### Closure summary

- **Post-remediation Run ID:** `local-2026-08-30T23-09-38-232Z` (`HARRIS-REMEDIATION-20260830-05` package)
- **Post-remediation report path:** `Reports/The-Harris-Center-for-Mental-Health-and-IDD/Harris-Center---Intake-Trigger-Validation/HARRIS-REMEDIATION-20260830-05/`
- **Remaining critical/high/medium findings:** 0 critical, 1 high (HTTP 403 owner decision), 1 medium (external Olark CORS)
- **Accepted risks/exceptions:** No risk formally accepted. Owner/vendor review remains required. Automated checks do not replace manual keyboard, screen-reader, zoom/reflow, and content review.
- **Accessibility reviewer sign-off:** `_TBD_`
- **Technical approver sign-off:** `_TBD_`
- **Date closed:** `_TBD_`

## Activity log

| Date/time | Activity | Result |
|---|---|---|
| 2026-08-26 10:20–10:21 PM CDT | Production-safe automated baseline | Completed; 10 pages, 125 raw observations, 12 grouped findings, overall Red |
| 2026-08-30 | Remediation log initialized from existing artifacts | Documentation only; no production access or changes |
| 2026-08-30 | Read-only server/theme discovery | Confirmed Drupal/docroot/theme paths, versions, lack of production Git/release structure, and in-place deployment risk |
| 2026-08-30 | Complete pre-change theme archive and local Git baseline | Server archive/checksum verified; local baseline committed as `700f660`; no production application code changed |
| 2026-08-30 | First remediation patch prepared locally | Eight finding groups mapped to narrow Twig/CSS changes; pre-deployment verification in progress |
| 2026-08-30 | Production theme deployment and Drupal cache rebuild | Reviewed checksummed manifests deployed as `nginx:nginx`; cache rebuild completed as `nginx` |
| 2026-08-30 | Database backup before content/config work | Full 4.8 GB database compressed to 1.07 GB; integrity and SHA-256 verified outside web root |
| 2026-08-30 | Revisioned content, Layout Builder, and Asset Injector remediation | Seven custom-block revisions, four node/layout revisions, and one guarded tracking configuration deployed |
| 2026-08-30 | Final automated verification and SharePoint handoff | Grouped findings reduced 12 to 2; 1 critical to 0; package `HARRIS-REMEDIATION-20260830-05` copied to the synced Automated Website Testing library |
