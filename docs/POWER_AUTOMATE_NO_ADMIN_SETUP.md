# Power Automate + OneDrive Pilot (No Entra Admin)

This is the no-Premium pilot connection for the existing **Website Testing Intake** List and **Automated Website Testing** document library. Copilot helps create the cloud flows, the standard SharePoint connector moves small JSON control files, and the free local Webhead worker performs the tests.

## Architecture

```text
Website Testing Intake
  → Flow 1: scan for one New intake every 5 minutes
  → Automated Website Testing/Queue/Pending/<run-id>.job.json
  → OneDrive sync
  → local Webhead worker
  → Reports/... and Results/<run-id>.result.json
  → Flow 2: update the intake row
  → Human Review + report link
```

The workflow never fills or submits forms, never changes CMS content, and never treats automated results as proof of ADA/WCAG conformance.

## One-time SharePoint library sync

The shortcut and SharePoint folder layout were created on August 26, 2026. On the QA Mac, finish the desktop connection:

1. Open the OneDrive desktop app and add the Webhead work account.
2. In Finder, locate the locally synced **Automated Website Testing** library for the approved Microsoft 365 account.
3. Mark the library as **Always Keep on This Device** so the worker does not wait for cloud-only files.
4. Run the worker once; it verifies `Queue/Pending`, `Queue/Processing`, `Queue/Done`, `Queue/Failed`, `Results`, `Reports`, and `Status`.

```sh
node scripts/sync-queue-worker.mjs --root "/absolute/path/to/Automated Website Testing" --once
```

After the two flows pass their tests, leave the worker running:

```sh
node scripts/sync-queue-worker.mjs --root "/absolute/path/to/Automated Website Testing"
```

The first production run should remain attended. Automatic start at login can be added only after the pilot is accepted.

## Flow 1 — Scan and queue website tests

Name: **Webhead QA - Scan New Intakes**

The live Standard-only flow is saved and enabled. It replaces the unreliable SharePoint created/modified trigger. The old **Webhead QA - Queue New Intake** flow is turned off to prevent duplicate jobs.

If the scanner must be rebuilt, use this Copilot prompt and then verify every field manually:

> Every 5 minutes, get at most one item from the SharePoint list Website Testing Intake on the Project Delivery Department site where Status equals New, oldest first. For that item, create a UTC Run ID beginning with WH and ending with the list item ID, update Status to Queued and store the Run ID, then create a file named with that Run ID and the suffix .job.json in the Automated Website Testing library folder Queue/Pending. Use the current item as JSON file content. Use only Recurrence, SharePoint, Control, and Data Operations. Do not use HTTP, a custom connector, AI Builder, desktop flow, Teams, or any Premium action.

Review Copilot's draft and configure these actions:

1. **Schedule — Recurrence**
   - Frequency: Minute
   - Interval: 5
2. **SharePoint — Get items**
   - Site Address: Project Delivery Department site
   - List Name: Website Testing Intake
   - Filter Query: `field_15 eq 'New'`
   - Order By: `Created asc`
   - Top Count: `1`
   - `field_15` is the verified internal name of the displayed **Status** column. If the column is rebuilt later, confirm its internal name before changing the filter.
3. **Apply to each**
   - Input: `body('Get_items')?['value']`
4. Inside the loop, **Compose — Run ID**
   - Expression:
     `concat('WH-', formatDateTime(utcNow(),'yyyyMMddTHHmmssZ'), '-', string(items('Apply_to_each')?['ID']))`
5. Inside the loop, **SharePoint — Update item**
   - ID: `items('Apply_to_each')?['ID']`
   - Status: Queued
   - Run ID: output from Compose
6. Inside the loop, **SharePoint — Create file**
   - Folder Path: `/Automated Website Testing/Queue/Pending`
   - File Name: `concat(outputs('Compose'), '.job.json')`
   - File Content: `string(items('Apply_to_each'))`

The queued file intentionally contains the current SharePoint item body. The local worker maps the verified internal fields, derives the Run ID from the `.job.json` file name, and always forces `formSubmissionAllowed` to `false`. Using the current item avoids fragile hand-built JSON and escaping errors in notes or page lists.

Important: the scanner retrieves and claims only one item per run. Updating it to `Queued` removes it from the next `New` scan and prevents duplicate jobs.

The current List's other system-managed internal fields are `field_16` (Run ID), `field_17` (Pages Tested), `field_18` through `field_21` (severity counts), `field_22` (Overall Result), `field_23` (Report Link), `field_24` (Last Run), and `field_25` (Error Message). Select the displayed dynamic-content tokens in the designer; use these names only when an expression requires an internal name.

### Normalized worker contract

The raw queued file uses SharePoint fields (`ID`, `Title`, and `field_1` through `field_16`). The worker translates that body to this internal contract before running a test:

```json
{
  "listItemId": "123",
  "runId": "WH-20260826T170000Z-123",
  "siteName": "Harris Center",
  "websiteUrl": "https://www.theharriscenter.org/",
  "client": "The Harris Center for Mental Health and IDD",
  "cms": "Drupal",
  "environment": "Production",
  "sitemapUrl": "",
  "testingScope": "Baseline",
  "criticalPages": ["/", "/services"],
  "loginRequired": false,
  "credentialProfile": "",
  "requestedBrowsers": ["Desktop Chrome", "Mobile"],
  "notes": "Pilot",
  "maxPages": 10,
  "formSubmissionAllowed": false
}
```

## Flow 2 — Return results to the List

Name: **Webhead QA - Complete Intake From Result**

The live flow is saved. If it must be rebuilt, use this Copilot prompt and then verify every field manually:

> When a file is created in the Automated Website Testing SharePoint library Results folder and its name ends with .result.json, get the file content, parse the JSON, and update the Website Testing Intake item identified by listItemId. Map Status, Run ID, Pages Tested, Critical Count, High Count, Medium Count, Low Count, Overall Result, Last Run, Error Message, and Report Link. Use only SharePoint and built-in actions. Do not use HTTP, a custom connector, AI Builder, desktop flow, Microsoft Teams, or any Premium action.

The saved Standard-only flow uses these actions:

1. **SharePoint — When a file is created (properties only)**
   - Library: Automated Website Testing
   - Folder: `/Results`
   - Do not use the deprecated folder trigger.
   - Trigger condition:
     `@endsWith(triggerBody()?['{FilenameWithExtension}'], '.result.json')`
2. **SharePoint — Get file content** using the trigger Identifier.
3. **Parse JSON** using the result schema below.
4. **SharePoint — Update item** using parsed `listItemId`, `status`, Run ID, all counts, overall result, completedAt, and errorMessage.
5. Build **Report Link** from the Project Delivery library URL plus `reportRelativePath`; return an empty string when no report path is present.

The live List has no additional required user-entered columns, so the flow leaves those optional fields unset. Add a preceding **Get item** and preserve values if required columns are introduced later. Teams notification is intentionally deferred until the target Team and channel are approved.

### Result JSON schema for Parse JSON

```json
{
  "type": "object",
  "properties": {
    "schemaVersion": {"type": "integer"},
    "status": {"type": "string"},
    "listItemId": {"type": "string"},
    "runId": {"type": "string"},
    "siteName": {"type": "string"},
    "websiteUrl": {"type": "string"},
    "completedAt": {"type": "string"},
    "pagesTested": {"type": "integer"},
    "criticalCount": {"type": "integer"},
    "highCount": {"type": "integer"},
    "mediumCount": {"type": "integer"},
    "lowCount": {"type": "integer"},
    "overallResult": {"type": "string"},
    "reportRelativePath": {"type": "string"},
    "reportFolderRelativePath": {"type": "string"},
    "errorMessage": {"type": "string"},
    "manualReviewRequired": {"type": "boolean"},
    "automatedComplianceClaim": {"type": "boolean"}
  },
  "required": ["schemaVersion", "status", "listItemId", "runId", "completedAt", "manualReviewRequired", "automatedComplianceClaim"]
}
```

## Acceptance test

1. Keep both active flows off while completing their configuration.
2. Start the worker and confirm `Status/worker-heartbeat.json` appears in SharePoint.
3. Turn on Flow 2, then the scheduled Flow 1 scanner.
4. Add one Harris Center intake row with Status `New`, no login, and form submission `No`.
5. Confirm exactly one `.job.json` reaches `Queue/Done`.
6. Confirm one `.result.json` appears and the List row reaches `Human Review` or `Failed`.
7. Confirm the report link opens.
8. Confirm the scanner created exactly one job and that no forms were submitted.

### Pilot verification — August 26, 2026

- Webhead OneDrive sync and the local worker are healthy.
- A controlled manual queue seed for List item 2 completed a 10-page desktop/mobile Harris Center run.
- The runner produced 123 raw observations grouped into 12 findings: 1 critical, 4 high, 7 medium, and 0 low.
- The result is **Red / Human Review**; automated results are not a compliance claim.
- Flow 2 ran successfully and updated the Microsoft List with the Run ID, counts, result, timestamp, and report link.
- The original SharePoint created/modified trigger produced no run history even after its incorrect **Split On** setting was disabled. It is now turned off.
- The replacement five-minute scanner completed a clean end-to-end validation for List item 3 with Run ID `WH-20260827T032000Z-3`.
- The scanner succeeded, the local worker automatically audited 10 pages at desktop and mobile viewports, and Flow 2 completed in 944 ms.
- The validation row reached **Red / Human Review** with 12 grouped findings: 1 critical, 4 high, 7 medium, and 0 low. Its SharePoint report link and completion timestamp were populated automatically.
- A second end-to-end pilot completed for the WordPress site `https://ntbha.org/` as Run ID `WH-20260827T033001Z-4`.
- The WordPress pilot automatically tested 10 pages at desktop and mobile viewports and reached **Red / Human Review** with 9 grouped findings: 2 critical, 3 high, 4 medium, and 0 low.
- The WordPress result, report link, counts, and completion timestamp returned to the Microsoft List automatically. The runner did not submit forms or activate the site's accessibility overlay.

## Cost and identity boundary

- No application secret, certificate, or Graph application permission is used in this pilot.
- Power Automate uses the flow owner's existing SharePoint rights.
- OneDrive uses the signed-in work account on the QA computer.
- Only standard SharePoint, Teams, and built-in Power Automate actions are allowed.
- Do not add HTTP, custom connectors, AI Builder actions, unattended desktop flows, or hosted runners without cost/security approval.
