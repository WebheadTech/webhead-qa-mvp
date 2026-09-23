from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def load_dotenv(path: str | Path = ".env") -> None:
    source = Path(path)
    if not source.exists():
        return
    for line in source.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def _bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    mode: str
    tenant_id: str
    client_id: str
    client_secret: str
    site_id: str
    intake_list_id: str
    report_drive_id: str
    field_map: Path
    poll_interval_seconds: int
    max_items_per_poll: int
    heartbeat_file: Path
    runner_command: str
    runner_timeout_seconds: int
    output_root: Path
    enable_webhook: bool
    webhook_bind: str
    webhook_port: int
    webhook_secret: str
    webhook_spool: Path
    mock_items_file: Path
    mock_state_file: Path
    mock_upload_root: Path

    @classmethod
    def from_env(cls, base_dir: str | Path = ".") -> "Settings":
        base = Path(base_dir)
        resolve = lambda value: (base / value).resolve() if not Path(value).is_absolute() else Path(value)
        return cls(
            mode=os.getenv("WEBHEAD_SP_MODE", "mock").lower(),
            tenant_id=os.getenv("M365_TENANT_ID", ""),
            client_id=os.getenv("M365_CLIENT_ID", ""),
            client_secret=os.getenv("M365_CLIENT_SECRET", ""),
            site_id=os.getenv("SHAREPOINT_SITE_ID", ""),
            intake_list_id=os.getenv("SHAREPOINT_INTAKE_LIST_ID", ""),
            report_drive_id=os.getenv("SHAREPOINT_REPORT_DRIVE_ID", ""),
            field_map=resolve(os.getenv("SHAREPOINT_FIELD_MAP", "config/field-map.json")),
            poll_interval_seconds=int(os.getenv("POLL_INTERVAL_SECONDS", "60")),
            max_items_per_poll=int(os.getenv("MAX_ITEMS_PER_POLL", "10")),
            heartbeat_file=resolve(os.getenv("HEARTBEAT_FILE", ".runtime/sharepoint-heartbeat.json")),
            runner_command=os.getenv("QA_RUNNER_COMMAND", ""),
            runner_timeout_seconds=int(os.getenv("QA_RUN_TIMEOUT_SECONDS", "1800")),
            output_root=resolve(os.getenv("QA_OUTPUT_ROOT", ".runtime/runs")),
            enable_webhook=_bool("ENABLE_POWER_AUTOMATE_WEBHOOK"),
            webhook_bind=os.getenv("WEBHOOK_BIND", "127.0.0.1"),
            webhook_port=int(os.getenv("WEBHOOK_PORT", "8787")),
            webhook_secret=os.getenv("WEBHOOK_SHARED_SECRET", ""),
            webhook_spool=resolve(os.getenv("WEBHOOK_SPOOL", ".runtime/webhook-spool")),
            mock_items_file=resolve(os.getenv("MOCK_ITEMS_FILE", "fixtures/queued-items.json")),
            mock_state_file=resolve(os.getenv("MOCK_STATE_FILE", ".runtime/mock-items.json")),
            mock_upload_root=resolve(os.getenv("MOCK_UPLOAD_ROOT", ".runtime/mock-library")),
        )

    def validate_live(self) -> None:
        required = {
            "M365_TENANT_ID": self.tenant_id,
            "M365_CLIENT_ID": self.client_id,
            "M365_CLIENT_SECRET": self.client_secret,
            "SHAREPOINT_SITE_ID": self.site_id,
            "SHAREPOINT_INTAKE_LIST_ID": self.intake_list_id,
            "SHAREPOINT_REPORT_DRIVE_ID": self.report_drive_id,
        }
        missing = [name for name, value in required.items() if not value]
        if missing:
            raise ValueError("Live Graph mode requires: " + ", ".join(missing))
