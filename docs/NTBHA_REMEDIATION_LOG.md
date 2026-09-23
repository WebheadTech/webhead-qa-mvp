# NTBHA WordPress Remediation Log

## Scope and safety

- Site: `https://ntbha.org/`
- CMS: WordPress 7.1 with Hello Elementor and Elementor Pro
- Baseline run: `WH-20260827T033001Z-4`
- Baseline date: August 26, 2026 (America/Chicago)
- Administrative review date: August 30, 2026
- Production forms were not filled or submitted.
- Contact-form entries and other visitor data were not opened.
- No plugin, theme, license, account, or server configuration was changed during discovery.

## Baseline result

The pilot tested 10 public URLs at desktop and mobile sizes. It produced 96 raw observations grouped into nine findings: two critical, three high, and four medium.

| Group | Severity | Baseline evidence | Ownership | Proposed disposition |
|---|---:|---|---|---|
| OhMD chat button has no accessible name | Critical | One button inside the OhMD cross-domain iframe on eight pages | OhMD vendor | Request corrected embed/widget; do not hide the patient chat service |
| Elementor preloader image lacks `alt` | Critical | Decorative favicon preloader on Events | NTBHA | Add empty alternative text with the remediation script |
| OhMD iframe lacks a title | High | OhMD widget iframe on nine pages | NTBHA wrapper | Add descriptive titles to the button, chat, and prompt frames |
| About Us card link has no accessible name | High | Post 3142 thumbnail link | NTBHA | Add an `aria-label` matching the linked article |
| Events call-to-action contrast is 1.05:1 | High | White text on `#f9f9f9`; 4.5:1 required | NTBHA | Use white text on `#005a8d` and a darker hover/focus color |
| Duplicate IDs | Medium | Sticky-header spacer repeats header, translation, menu, and SVG IDs | Elementor-generated clone | Mark the spacer clone hidden and remove IDs only from that clone |
| Horizontal overflow | Medium | Four to 20 pixels across the tested pages | NTBHA Elementor layout | Correct known margins and clip residual non-content overflow |
| Missing image `alt` DOM check | Medium | Same Elementor decorative preloader on all tested pages | NTBHA | Resolved by the empty-alt remediation above |
| Browser console error | Medium | `ERR_BLOCKED_BY_CLIENT.Inspector` | QA runner | False positive from the runner's own safety block; already excluded in the current runner |

## WordPress administrative health review

WordPress Site Health reports one critical issue and six recommended improvements.

| Item | Current evidence | Next action | Change owner |
|---|---|---|---|
| Theme updates | Hello Elementor and Twenty Twenty-Five have updates | Back up, stage, update, and regression-test | WordPress administrator |
| Plugin updates | 12 updates available | Back up, update in dependency-aware batches, and regression-test | WordPress administrator |
| Inactive plugin | Akismet 5.7 is inactive and has an automatic update scheduled | Confirm it is unused, then remove it | WordPress administrator |
| Public debug logging | `WP_DEBUG_LOG` is enabled in site configuration | Disable production debug logging and protect/remove the log | Server administrator |
| Missing PHP modules | `imagick`, `zip`, and `intl` are unavailable | Enable supported modules after compatibility review | Hosting/server administrator |
| Outdated database | MariaDB is below the recommended 10.11 version | Plan a tested database upgrade | Hosting/server administrator |
| Persistent object cache | Not enabled | Confirm Redis/Memcached availability and configure if justified | Hosting/server administrator |
| Page cache | No cache plugin/header detected; median response is 407 ms | Treat as optimization, not an outage; evaluate host/CDN caching | Hosting/server administrator |

Additional administrative observations:

- The Elementor Web Accessibility scanner shows a domain/license mismatch. Its scan list is empty until the connected URL is updated.
- Modern Events Calendar recommends a geographic timezone instead of a fixed UTC offset. `America/Chicago` is the expected NTBHA setting, but changing it can move displayed event times and requires event-owner validation.
- OhMD's loaded widget bundle identifies the current integration method as deprecated. A current embed from the OhMD account is the preferred long-term fix.
- accessiBe and Elementor Web Accessibility are both active. Overlays and widgets do not replace WCAG remediation or manual keyboard/screen-reader testing.

## Production remediation status

Approval to activate the two reviewed remediations was confirmed on August 30, 2026. The following site-wide WPCode Lite snippets are active:

| WPCode ID | Snippet | Type | Status | Rollback |
|---:|---|---|---|---|
| 3909 | NTBHA – Accessibility DOM Remediations v1 | JavaScript | Active | Deactivate the snippet in WPCode |
| 3910 | NTBHA – Responsive and Contrast Remediations v1 | CSS | Active | Deactivate the snippet in WPCode |

Canonical reviewed source files:

- `remediations/ntbha/accessibility-fixes.js`
- `remediations/ntbha/accessibility-fixes.css`

Before activation, each snippet was saved inactive, reloaded from WordPress, and compared character-for-character with its reviewed source. The JavaScript's visible award-label punctuation was normalized from an en dash to an ASCII hyphen during entry; this does not change its accessible meaning. JavaScript was activated and smoke-tested before CSS was entered or activated.

The live post-remediation regression used `runner/config/ntbha-remediation.json` and produced evidence in `runner/artifacts/NTBHA-REMEDIATION-20260830-01/`. Results:

- 10 public URLs at desktop and mobile sizes: 20/20 successful runs.
- axe-core completed on all 20 runs.
- No tested run had missing image `alt` attributes, duplicate IDs, horizontal overflow, missing control labels, or browser console errors.
- The only remaining automated finding was `button-name` inside the cross-domain OhMD chat widget: 18 occurrences across nine pages/viewports.
- Forms were not filled or submitted.

The OhMD button is inside a vendor-controlled cross-domain iframe, so WordPress cannot safely rename that internal button. The correct next step is to ask OhMD for an accessible current embed/widget. The NTBHA wrapper now supplies meaningful titles to the three OhMD frames.

Activation and verification sequence completed:

1. Saved and verified the JavaScript snippet while inactive.
2. Activated JavaScript and confirmed frame titles, empty preloader alt, removal of cloned IDs, and the About Us card link label on the live site.
3. Saved and verified the CSS snippet while inactive.
4. Activated CSS and ran the full 20-run public regression.
5. Restored the administrator's syntax-highlighting preference after editing.

## Approval and change log

| Date | Action | Status | Evidence / rollback |
|---|---|---|---|
| 2026-08-30 | Reconciled baseline automated findings with live WordPress admin | Complete | Baseline run plus live Site Health, Plugins, Themes, Accessibility, and WPCode screens |
| 2026-08-30 | Prepared accessibility and responsive remediation snippets | Complete | Local files listed above; rollback is WPCode deactivation |
| 2026-08-30 | Ran isolated before-activation preview on 10 URLs at desktop and mobile sizes | Complete | 20/20 HTTP successes; only the OhMD internal `button-name` rule remained |
| 2026-08-30 | Activated WPCode JavaScript snippet 3909 | Complete | Live DOM smoke test passed; rollback is snippet deactivation |
| 2026-08-30 | Activated WPCode CSS snippet 3910 | Complete | Exact saved-code comparison passed; rollback is snippet deactivation |
| 2026-08-30 | Ran live post-remediation regression | Complete | `NTBHA-REMEDIATION-20260830-01`: 20/20 successful; only 18 third-party OhMD `button-name` occurrences remain |
| 2026-08-30 | Restored WordPress syntax-highlighting preference | Complete | “Disable syntax highlighting when editing code” returned to unchecked |
| 2026-08-30 | Theme/plugin updates | Not performed | Requires verified backup and explicit approval |
| 2026-08-30 | Accessibility scanner URL reconnection | Not performed | Requires Elementor account/license decision |
| 2026-08-30 | Timezone change | Not performed | Requires event-owner validation |

## Manual verification still required

- Keyboard-only navigation, visible focus, modal/off-canvas behavior, and escape-key handling.
- 200% and 400% zoom/reflow on Home, Events, Providers, and Contact.
- NVDA review of navigation, headings, OhMD chat, the accessibility widget, and contact form labels/errors.
- A no-submit review of forms; test submissions require separate approval and a designated test destination.
- Confirm that the new OhMD embed exposes an accessible frame name and button name.

Automated scans identify repeatable defects but do not establish legal, ADA, or WCAG conformance.
