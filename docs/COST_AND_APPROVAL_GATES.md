# Cost and Approval Gates

## Works without new purchases

- SharePoint List and Document Library already provisioned by Webhead.
- Playwright for browser automation.
- `axe-core` for automated accessibility rules.
- Lighthouse/Lighthouse CI.
- Rule-based finding deduplication and visual HTML/CSV reporting.
- NVDA and WAVE for guided manual verification.
- Scheduled polling from an existing workstation or existing CI allowance.

## May create a new cost

| Capability | Trigger for cost | Free workaround |
|---|---|---|
| Power Automate Premium | HTTP, custom, Azure DevOps, or another premium connector | Use the verified Recurrence + standard SharePoint connector scanner and the OneDrive-synced local worker |
| BrowserStack Accessibility | Full Website Scanner/CI accessibility entitlement | Playwright + `axe-core`; use any existing BrowserStack Team minutes only after entitlement confirmation |
| axe DevTools Pro automation | Additional Deque seats or automation product | Open-source `axe-core`; reserve existing Pro seats for guided manual review |
| AI summaries | Usage-based API | Deterministic grouping and templates; manually use an already-approved company AI account |
| Runner hosting | Dedicated cloud compute or CI overages | Existing Webhead workstation or included CI allowance |
| Long-term report storage | SharePoint quota exceeded | Retain final reports and expire raw screenshots/logs on policy |

## Approval requirements

Do not enable a paid feature merely because credentials are present. Each paid adapter requires:

1. named business owner;
2. product/plan confirmation;
3. budget approval;
4. data-handling approval;
5. documented feature flag change;
6. successful staging or limited pilot.
