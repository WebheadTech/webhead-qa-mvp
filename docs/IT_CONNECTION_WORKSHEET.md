# Webhead QA IT Connection Worksheet Template

Complete this worksheet through the approved IT change process. Keep actual identifiers in the ticket or host secret store rather than source control.

## Verified Microsoft 365 resources

| Setting | Approved value |
|---|---|
| Tenant ID | `<tenant-id>` |
| Application/client ID | `<application-client-id>` |
| Application object ID | `<application-object-id>` |
| SharePoint hostname | `<tenant>.sharepoint.com` |
| Site collection ID | `<site-collection-id>` |
| Web ID | `<web-id>` |
| Microsoft Graph site ID | `<hostname>,<site-collection-id>,<web-id>` |
| Intake List ID | `<intake-list-id>` |
| Report library List ID | `<report-library-list-id>` |
| Report library drive ID | `<report-library-drive-id>` |

## Verified imported column mapping

The Excel import assigned `field_1` through `field_25`, rather than names derived from display labels. `sharepoint/config/field-map.json` has been updated to the live values. `Site Name` is stored in the built-in `Title` field.

The live types currently differ from the long-term ideal in three places:

- Website URL and Report Link are text fields, not hyperlink fields.
- Owner is a text field, not a Person field.
- Last Run is a text field, not a Date/Time field.

The worker supports these live types for the pilot. Converting them later would improve SharePoint validation and display but is not required to establish the connection.

## IT administrator action

1. The single-tenant application `Webhead Website QA SharePoint Worker` has been registered.
2. Microsoft Graph application permission `Lists.SelectedOperations.Selected` is configured as the only API permission; default delegated `User.Read` was removed.
3. Grant tenant admin consent for `Lists.SelectedOperations.Selected`.
4. Assign the application the `write` role on exactly these two List resources:
   - `<intake-list-id>`
   - `<report-library-list-id>`
5. Provide Thomas the application/client ID and a secret through the approved secret-sharing method. Do not send the secret in Teams, email, SharePoint, or this repository.
6. Record the permission assignment IDs so access can be revoked cleanly.

Do not grant `Sites.ReadWrite.All`, `Files.ReadWrite.All`, or another tenant-wide permission as a shortcut.

## Values still needed from IT

- Secret, certificate, or workload-identity delivery method
- Tenant admin consent confirmation
- Permission assignment IDs for the intake List and report library
- Approved worker host or existing CI runner

## Acceptance test after access is granted

1. Copy `.env.example` to a local ignored `.env` on the approved worker host.
2. Add the tenant/client secret and the verified site, List, and drive IDs.
3. Run a read-only connection check.
4. Read the Harris intake item and upload one harmless test file.
5. Confirm attempts to access an unrelated List and site both return `403 AccessDenied`.
6. Remove the test file through the normal SharePoint UI.
7. Run one queued Harris test and confirm the worker stops at `Human Review`.

See `sharepoint/SETUP.md` for the Microsoft Graph request examples and rollback instructions.
