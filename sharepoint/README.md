# Webhead SharePoint intake adapter

This folder connects the existing **Website Testing Intake** Microsoft List to the Webhead QA runner and returns generated files to the existing **Automated Website Testing** document library.

The default architecture uses a small polling worker and Microsoft Graph. It does **not** require Power Automate Premium. Mock mode requires no Microsoft account, credentials, paid API, or network access.

## Workflow

```text
New -> Validating -> Queued -> Running -> AI Review -> Human Review -> Complete
          |             |         |            |
          +-> Blocked <-+         +-> Failed <-+
```

- A List submission begins as `New`.
- The worker validates HTTPS, blocks localhost and literal private/reserved IP targets, and enforces the production no-mutation policy. The downstream browser runner must also resolve DNS and re-check every redirect to prevent private-network access.
- An ETag is used when changing `Queued` to `Running` so two workers cannot intentionally claim the same version.
- The QA command receives `intake.json` and an output folder.
- Generated artifacts are uploaded to `Client/Site/Run ID/` in the report library.
- Results stop at `Human Review`; a person must approve `Complete`.
- Failed and blocked records may be manually changed to `Queued` after correction.

## Run the safe local demo

From this directory:

```sh
./scripts/run-mock.sh
```

Or:

```sh
PYTHONPATH=src python3 -m webhead_sharepoint.cli --mock --reset-mock --once
```

The demo reads the Harris Center fixture, generates sample artifacts, copies them to `.runtime/mock-library`, moves the local item to `Human Review`, and writes `.runtime/sharepoint-heartbeat.json`. It never calls SharePoint or scans a live website.

Run tests:

```sh
PYTHONPATH=src python3 -m unittest discover -s tests -v
```

## QA runner contract

Set `QA_RUNNER_COMMAND` to the command built by the QA runner team:

```text
node ../scripts/run-mvp.mjs --input {input} --output {output}
```

The worker replaces `{input}` and `{output}` with separate command arguments and does not invoke a shell. The runner must create `summary.json`:

```json
{
  "pages_tested": 6,
  "counts": {"critical": 0, "high": 2, "medium": 8, "low": 2},
  "overall_result": "Amber",
  "report_file": "executive-dashboard.html"
}
```

All non-hidden files below the output directory are uploaded. Keep individual pilot files below 4 MB; large-file upload sessions can be added later if needed.

## Important configuration

- `config/list-schema.json` is the canonical 26-column specification.
- `config/field-map.json` maps canonical names to SharePoint **internal names**.
- Excel imports can create unexpected internal names. Verify them before Graph mode; display names are not enough.
- `.env.example` documents every setting. Never commit a filled `.env`.
- Run one worker replica during the pilot. ETag claiming is implemented, but multi-replica behavior must be proven against the tenant before scaling.

See [SETUP.md](SETUP.md) for the exact Microsoft Entra and SharePoint setup.

## Optional Power Automate path

Polling is the default. An opt-in HMAC-authenticated webhook receiver is included for a future Power Automate/custom connector:

```sh
ENABLE_POWER_AUTOMATE_WEBHOOK=true \
WEBHOOK_SHARED_SECRET='store-this-in-a-secret-manager' \
PYTHONPATH=src python3 -m webhead_sharepoint.cli webhook
```

The request must be `POST /sharepoint/intake`, contain `{"item_id":"123"}`, and include `X-Webhead-Signature: sha256=<HMAC-SHA256 body>`. It writes an audit receipt to the local spool and immediately invokes one normal poll cycle. It does not grant broader access or bypass List validation. Leave it disabled until licensing, endpoint security, and support ownership are approved.
