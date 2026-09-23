from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any


CANONICAL_FIELDS = (
    "site_name", "website_url", "client", "cms", "environment", "sitemap_url",
    "testing_scope", "critical_pages", "login_required", "credential_profile",
    "form_submission_allowed", "schedule", "requested_browsers", "owner", "notes",
    "status", "run_id", "pages_tested", "critical_count", "high_count",
    "medium_count", "low_count", "overall_result", "report_link", "last_run",
    "error_message",
)


@dataclass
class IntakeItem:
    item_id: str
    etag: str | None = None
    site_name: str = ""
    website_url: str = ""
    client: str = ""
    cms: str = "Unknown"
    environment: str = "Production"
    sitemap_url: str = ""
    testing_scope: str = "Baseline"
    critical_pages: list[str] = field(default_factory=list)
    login_required: bool = False
    credential_profile: str = ""
    form_submission_allowed: str = "No"
    schedule: str = "Once"
    requested_browsers: list[str] = field(default_factory=list)
    owner: Any = None
    notes: str = ""
    status: str = "New"
    run_id: str = ""
    pages_tested: int = 0
    critical_count: int = 0
    high_count: int = 0
    medium_count: int = 0
    low_count: int = 0
    overall_result: str = ""
    report_link: str = ""
    last_run: str = ""
    error_message: str = ""

    def runner_payload(self) -> dict[str, Any]:
        payload = asdict(self)
        payload.pop("etag", None)
        payload["safety"] = {
            "allow_form_submission": self.form_submission_allowed != "No",
            "production_mutation_allowed": False,
        }
        return payload


def _as_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in {"true", "yes", "1"}


def _as_list(value: Any) -> list[str]:
    if value is None or value == "":
        return []
    if isinstance(value, list):
        return [str(v).strip() for v in value if str(v).strip()]
    text = str(value).replace(";#", "\n").replace(";", "\n").replace(",", "\n")
    return [part.strip() for part in text.splitlines() if part.strip()]


class FieldMapper:
    def __init__(self, mapping: dict[str, str]):
        missing = set(CANONICAL_FIELDS) - set(mapping)
        if missing:
            raise ValueError(f"Field map is missing: {', '.join(sorted(missing))}")
        self.mapping = mapping
        self.reverse = {internal: canonical for canonical, internal in mapping.items()}

    @classmethod
    def from_file(cls, path: str | Path) -> "FieldMapper":
        return cls(json.loads(Path(path).read_text(encoding="utf-8")))

    def from_graph(self, raw: dict[str, Any]) -> IntakeItem:
        fields = raw.get("fields", raw)
        values: dict[str, Any] = {}
        for canonical, internal in self.mapping.items():
            values[canonical] = fields.get(internal)

        for name in ("critical_pages", "requested_browsers"):
            values[name] = _as_list(values.get(name))
        values["login_required"] = _as_bool(values.get("login_required"))
        for name in ("pages_tested", "critical_count", "high_count", "medium_count", "low_count"):
            values[name] = int(values.get(name) or 0)
        for name in CANONICAL_FIELDS:
            if values.get(name) is None and name not in {"owner"}:
                values[name] = "" if name not in {"pages_tested", "critical_count", "high_count", "medium_count", "low_count", "login_required"} else values[name]
        return IntakeItem(
            item_id=str(raw.get("id", fields.get("ID", ""))),
            etag=raw.get("@odata.etag") or raw.get("eTag"),
            **values,
        )

    def to_graph(self, canonical_values: dict[str, Any]) -> dict[str, Any]:
        output: dict[str, Any] = {}
        for canonical, value in canonical_values.items():
            if canonical not in self.mapping:
                continue
            if canonical == "critical_pages" and isinstance(value, list):
                value = "\n".join(value)
            output[self.mapping[canonical]] = value
        return output
