from __future__ import annotations

import ipaddress
import json
import re
import shlex
import subprocess
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from .mapping import IntakeItem
from .repository import ClaimConflict, QueueRepository
from .state import require_transition


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def safe_name(value: str, fallback: str = "site") -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", value.strip()).strip("-.")
    return cleaned[:80] or fallback


def validate_intake(item: IntakeItem) -> list[str]:
    errors: list[str] = []
    if not item.site_name.strip():
        errors.append("Site Name is required")
    if not item.client.strip():
        errors.append("Client is required")
    parsed = urlparse(item.website_url)
    if parsed.scheme.lower() != "https" or not parsed.hostname:
        errors.append("Website URL must be a valid HTTPS URL")
    elif parsed.hostname.lower() in {"localhost", "localhost.localdomain"}:
        errors.append("Localhost targets are not allowed")
    else:
        try:
            address = ipaddress.ip_address(parsed.hostname)
            if address.is_private or address.is_loopback or address.is_link_local or address.is_reserved:
                errors.append("Private, loopback, link-local and reserved IP targets are not allowed")
        except ValueError:
            pass
    if item.login_required and not item.credential_profile.strip():
        errors.append("Credential Profile is required when Login Required is Yes")
    if item.environment == "Production" and item.form_submission_allowed == "Approved Production":
        errors.append("The MVP blocks production form submission; use a staging site or change permission to No")
    if item.status not in {"New", "Validating", "Queued"}:
        errors.append(f"Item status {item.status!r} is not actionable")
    return errors


def new_run_id(item: IntakeItem) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return f"WH-{stamp}-{safe_name(item.item_id, 'item')}"


@dataclass
class RunnerResult:
    pages_tested: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    overall_result: str
    report_file: str

    @classmethod
    def load(cls, path: Path) -> "RunnerResult":
        raw = json.loads(path.read_text(encoding="utf-8"))
        counts = raw.get("counts", {})
        return cls(
            pages_tested=int(raw.get("pages_tested", 0)),
            critical_count=int(counts.get("critical", raw.get("critical_count", 0))),
            high_count=int(counts.get("high", raw.get("high_count", 0))),
            medium_count=int(counts.get("medium", raw.get("medium_count", 0))),
            low_count=int(counts.get("low", raw.get("low_count", 0))),
            overall_result=str(raw.get("overall_result", "Amber")),
            report_file=str(raw.get("report_file", "executive-dashboard.html")),
        )


class WebsiteQaRunner:
    def __init__(self, command_template: str, timeout_seconds: int, mock: bool = False, cwd: Path | None = None):
        self.command_template = command_template.strip()
        self.timeout_seconds = timeout_seconds
        self.mock = mock
        self.cwd = cwd

    def run(self, item: IntakeItem, output_dir: Path) -> RunnerResult:
        output_dir.mkdir(parents=True, exist_ok=True)
        input_path = output_dir / "intake.json"
        input_path.write_text(json.dumps(item.runner_payload(), indent=2) + "\n", encoding="utf-8")
        if self.mock and not self.command_template:
            self._write_mock_output(item, output_dir)
        else:
            if not self.command_template:
                raise RuntimeError("QA_RUNNER_COMMAND is required outside the built-in mock demo")
            args = [part.replace("{input}", str(input_path)).replace("{output}", str(output_dir))
                    for part in shlex.split(self.command_template)]
            completed = subprocess.run(
                args,
                cwd=self.cwd or output_dir.parent,
                timeout=self.timeout_seconds,
                check=False,
                capture_output=True,
                text=True,
            )
            (output_dir / "runner.log").write_text(
                f"exit_code={completed.returncode}\n\nSTDOUT\n{completed.stdout}\nSTDERR\n{completed.stderr}",
                encoding="utf-8",
            )
            if completed.returncode != 0:
                raise RuntimeError(f"QA runner exited with code {completed.returncode}")
        summary_path = output_dir / "summary.json"
        if not summary_path.exists():
            raise RuntimeError("QA runner did not create summary.json")
        return RunnerResult.load(summary_path)

    @staticmethod
    def _write_mock_output(item: IntakeItem, output_dir: Path) -> None:
        page_count = max(1, 1 + len(item.critical_pages))
        summary = {
            "pages_tested": page_count,
            "counts": {"critical": 0, "high": 2, "medium": 3, "low": 1},
            "overall_result": "Amber",
            "report_file": "executive-dashboard.html",
            "mock": True,
        }
        (output_dir / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
        (output_dir / "findings.csv").write_text(
            "severity,title,status\nHigh,Mock accessibility finding,Needs human review\n",
            encoding="utf-8",
        )
        (output_dir / "executive-dashboard.html").write_text(
            "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Mock QA report</title>"
            f"<h1>{item.site_name} QA pilot</h1><p>Mock mode: no live scan or SharePoint write occurred.</p></html>\n",
            encoding="utf-8",
        )


class PollWorker:
    def __init__(
        self,
        repository: QueueRepository,
        runner: WebsiteQaRunner,
        output_root: Path,
        heartbeat_file: Path,
        max_items: int = 10,
    ):
        self.repository = repository
        self.runner = runner
        self.output_root = output_root
        self.heartbeat_file = heartbeat_file
        self.max_items = max_items

    def _move(self, item: IntakeItem, target: str, extra: dict[str, Any] | None = None, *, claim: bool = False) -> IntakeItem:
        require_transition(item.status, target)
        values = {"status": target, **(extra or {})}
        return self.repository.update(item, values, require_etag=claim)

    def _prepare(self, item: IntakeItem) -> IntakeItem | None:
        if item.status == "New":
            item = self._move(item, "Validating")
            errors = validate_intake(item)
            if errors:
                self._move(item, "Blocked", {"error_message": "; ".join(errors)[:3000]})
                return None
            item = self._move(item, "Queued", {"error_message": ""})
        return item

    def process(self, item: IntakeItem) -> str:
        item = self._prepare(item)
        if item is None:
            return "blocked"
        if item.status != "Queued":
            return "skipped"
        errors = validate_intake(item)
        if errors:
            self._move(item, "Blocked", {"error_message": "; ".join(errors)[:3000]})
            return "blocked"
        run_id = item.run_id or new_run_id(item)
        try:
            item = self._move(item, "Running", {"run_id": run_id, "error_message": ""}, claim=True)
        except ClaimConflict:
            return "claim-conflict"

        output_dir = self.output_root / run_id
        try:
            result = self.runner.run(item, output_dir)
            item = self._move(item, "AI Review")
            destination = "/".join((safe_name(item.client), safe_name(item.site_name), safe_name(run_id)))
            report_link = self.repository.upload_run(output_dir, destination)
            self._move(item, "Human Review", {
                "pages_tested": result.pages_tested,
                "critical_count": result.critical_count,
                "high_count": result.high_count,
                "medium_count": result.medium_count,
                "low_count": result.low_count,
                "overall_result": result.overall_result,
                "report_link": report_link,
                "last_run": utc_now(),
                "error_message": "",
            })
            return "human-review"
        except Exception as exc:
            latest = next((candidate for candidate in self.repository.list_items() if candidate.item_id == item.item_id), item)
            if latest.status in {"Running", "AI Review"}:
                try:
                    self._move(latest, "Failed", {"error_message": str(exc)[:3000], "last_run": utc_now()})
                except Exception:
                    pass
            return "failed"

    def poll_once(self) -> dict[str, Any]:
        items = [item for item in self.repository.list_items() if item.status in {"New", "Queued"}]
        results: dict[str, int] = {}
        for item in items[: self.max_items]:
            outcome = self.process(item)
            results[outcome] = results.get(outcome, 0) + 1
        heartbeat = {
            "timestamp": utc_now(),
            "healthy": True,
            "actionable_seen": len(items),
            "processed": sum(results.values()),
            "outcomes": results,
        }
        self.heartbeat_file.parent.mkdir(parents=True, exist_ok=True)
        self.heartbeat_file.write_text(json.dumps(heartbeat, indent=2) + "\n", encoding="utf-8")
        return heartbeat
