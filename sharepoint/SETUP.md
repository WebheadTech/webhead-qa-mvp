# Microsoft 365 setup — no-Premium-first

This setup uses Microsoft Graph application access restricted to exactly two SharePoint lists: the intake List and the document library. Microsoft documents that selected permissions require both Entra consent and an explicit assignment to each resource. The newer list-level scope is `Lists.SelectedOperations.Selected`.

Official references:

- [Overview of Selected permissions](https://learn.microsoft.com/graph/permissions-selected-overview)
- [Microsoft Graph app-only access](https://learn.microsoft.com/graph/auth-v2-service)
- [Microsoft Graph permissions reference](https://learn.microsoft.com/graph/permissions-reference)

## 1. Confirm the SharePoint resources

Existing site:

```text
https://<tenant>.sharepoint.com/sites/<site-name>
```

Existing resources:

```text
Website Testing Intake
Automated Website Testing
```

Before connecting the worker, a site owner should:

1. Verify the List contains all 26 columns in `config/list-schema.json`.
2. Set `Status` default to `New`.
3. Hide system-managed columns from the user intake form.
4. Confirm that only the QA team can edit status/count/report fields.
5. Keep report-library access limited to Project Delivery and approved reviewers.

## 2. Register the worker in Microsoft Entra

An Entra administrator performs these steps:

1. Open **Microsoft Entra admin center -> Identity -> Applications -> App registrations -> New registration**.
2. Name it `Webhead Website QA SharePoint Worker`.
3. Select **Accounts in this organizational directory only**.
4. No redirect URI is required for a background client-credentials worker.
5. Record the **Application (client) ID**, **Directory (tenant) ID**, and app **Object ID**.
6. Under **API permissions**, choose **Add a permission -> Microsoft Graph -> Application permissions**.
7. Add only `Lists.SelectedOperations.Selected`.
8. Grant tenant admin consent.
9. For the pilot, create a short-lived client secret and record its value once. For production, replace it with a certificate or workload/federated identity and remove the secret.

Do not grant `Sites.ReadWrite.All`, `Files.ReadWrite.All`, or tenant-wide list access as a shortcut.

## 3. Discover IDs with an administrator session

The worker intentionally does not receive site-discovery permission. An administrator uses Graph Explorer or another approved admin tool with sufficient delegated permission to obtain IDs.

```http
GET https://graph.microsoft.com/v1.0/sites/<tenant>.sharepoint.com:/sites/<site-name>
```

Save the returned site `id`, then list the site's lists/libraries:

```http
GET https://graph.microsoft.com/v1.0/sites/{site-id}/lists?$select=id,displayName,webUrl,list
```

Record the IDs for `Website Testing Intake` and `Automated Website Testing`. Obtain the library drive ID:

```http
GET https://graph.microsoft.com/v1.0/sites/{site-id}/lists/{report-library-list-id}/drive?$select=id,webUrl
```

## 4. Assign the app to only those two resources

The administrator making these assignments needs permission to manage the target resources. Microsoft notes that managing list permissions requires an appropriately privileged delegated token, such as `Sites.FullControl.All`, or sufficient selected-site owner/full-control access.

Run once for the intake List:

```http
POST https://graph.microsoft.com/v1.0/sites/{site-id}/lists/{intake-list-id}/permissions
Content-Type: application/json

{
  "roles": ["write"],
  "grantedToIdentities": [{
    "application": {
      "id": "{application-client-id}",
      "displayName": "Webhead Website QA SharePoint Worker"
    }
  }]
}
```

Repeat for the `Automated Website Testing` library's list ID. The `write` role includes read access and is required because the worker updates queue fields and uploads reports.

List-level assignment breaks permission inheritance on those resources and counts toward SharePoint unique-permission limits. This design creates only two assignments; record them in the change ticket.

## 5. Verify SharePoint internal column names

Use the intake List ID:

```http
GET https://graph.microsoft.com/v1.0/sites/{site-id}/lists/{intake-list-id}/columns?$select=name,displayName
```

For each display name, copy the returned `name` into `config/field-map.json`. Common names such as `Website_x0020_URL` are only defaults; the actual Excel-imported List is authoritative. `Site Name` normally maps to SharePoint's built-in `Title` field.

Do not begin live writes until all 26 mappings have been compared.

## 6. Configure the worker

1. Copy `.env.example` to `.env` on the approved worker host.
2. Set `WEBHEAD_SP_MODE=graph`.
3. Populate tenant/client credentials and the three IDs.
4. Set `QA_RUNNER_COMMAND` to the approved local runner command.
5. Store the secret outside source control with owner-only file permissions, or inject it from the host secret store.
6. Keep `ENABLE_POWER_AUTOMATE_WEBHOOK=false`.

Run one cycle first:

```sh
PYTHONPATH=src python3 -m webhead_sharepoint.cli --once
```

Then run continuously under the existing approved job service:

```sh
PYTHONPATH=src python3 -m webhead_sharepoint.cli
```

The default poll interval is 60 seconds. The heartbeat file records timestamp, health, actionable count, and outcomes from the last cycle.

## 7. Least-privilege acceptance test

Before the Harris pilot:

1. Read a single intake item through the worker identity — expect success.
2. Update a dedicated test item status — expect success.
3. Upload a harmless text file into the testing library — expect success, then remove it through normal SharePoint UI.
4. Attempt to read an unrelated List by ID — expect `403 AccessDenied`.
5. Attempt to access another SharePoint site — expect `403 AccessDenied`.
6. Review Entra sign-in logs and SharePoint audit records.
7. Queue the Harris pilot with form submission set to `No`.

If steps 4 or 5 succeed, stop and remove the overly broad permission before testing.

## 8. Production safety controls

- Only HTTPS public targets are accepted; the intake worker blocks localhost and literal private/reserved IPs. The browser runner must resolve hostnames and re-check every redirect against private/reserved address ranges to prevent SSRF or DNS-rebinding access.
- Production form submissions are blocked in this MVP even when the List says approved.
- Passwords never belong in the List. `Credential Profile` is only a secret-manager reference.
- The worker cannot mark a run `Complete`; it stops at `Human Review`.
- Store only the minimum report evidence needed; avoid screenshots containing client or patient data.
- Rotate pilot secrets and prefer certificate/federated credentials for production.
- Use one worker replica until live ETag claim behavior is verified.
- Cap scan pages and duration in the QA runner.
- Review third-party scanning permission and client scope before adding a site.
- Revoke access by deleting the two resource permission assignments and/or revoking Entra consent.

## 9. Free path and later paid option

The polling path uses included SharePoint plus free Python/Graph HTTP code. It avoids a Power Automate HTTP/custom connector, which may require Premium licensing. It still requires an approved machine or existing CI runner to remain online.

The webhook is a later option behind `ENABLE_POWER_AUTOMATE_WEBHOOK`. Enabling it requires a secured HTTPS endpoint, a secret-management decision, and confirmation that the selected Power Automate trigger/action is licensed. Polling remains functional if the webhook is never enabled.
