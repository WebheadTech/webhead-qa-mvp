from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from .config import Settings, load_dotenv
from .graph import ClientCredentialToken, GraphClient, GraphRepository
from .mapping import FieldMapper
from .repository import MockRepository
from .webhook import serve
from .worker import PollWorker, WebsiteQaRunner


def project_root() -> Path:
    return Path(__file__).resolve().parents[2]


def parser() -> argparse.ArgumentParser:
    result = argparse.ArgumentParser(description="Webhead SharePoint website-testing queue worker")
    result.add_argument("command", nargs="?", choices=("poll", "webhook"), default="poll")
    result.add_argument("--once", action="store_true", help="Process one poll cycle and exit")
    result.add_argument("--mock", action="store_true", help="Force local mock mode; no Microsoft calls")
    result.add_argument("--reset-mock", action="store_true", help="Replace the local mock state from its seed fixture")
    result.add_argument("--env-file", default=".env")
    return result


def build_worker(settings: Settings, force_mock: bool = False) -> PollWorker:
    mapper = FieldMapper.from_file(settings.field_map)
    mock = force_mock or settings.mode == "mock"
    if mock:
        repository = MockRepository(
            settings.mock_items_file, settings.mock_state_file, settings.mock_upload_root, mapper
        )
    else:
        settings.validate_live()
        token = ClientCredentialToken(settings.tenant_id, settings.client_id, settings.client_secret)
        repository = GraphRepository(
            GraphClient(token), settings.site_id, settings.intake_list_id, settings.report_drive_id, mapper
        )
    runner = WebsiteQaRunner(
        settings.runner_command if not mock else "",
        settings.runner_timeout_seconds,
        mock=mock,
        cwd=project_root(),
    )
    return PollWorker(
        repository, runner, settings.output_root, settings.heartbeat_file, settings.max_items_per_poll
    )


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    root = project_root()
    env_path = Path(args.env_file)
    load_dotenv(env_path if env_path.is_absolute() else root / env_path)
    settings = Settings.from_env(root)
    if args.command == "webhook":
        if not settings.enable_webhook:
            print("Webhook is disabled. Set ENABLE_POWER_AUTOMATE_WEBHOOK=true to opt in.", file=sys.stderr)
            return 2
        if not settings.webhook_secret:
            print("WEBHOOK_SHARED_SECRET is required.", file=sys.stderr)
            return 2
        worker = build_worker(settings, args.mock)
        serve(
            settings.webhook_bind,
            settings.webhook_port,
            settings.webhook_secret,
            settings.webhook_spool,
            on_accept=worker.poll_once,
        )
        return 0
    if args.reset_mock and settings.mock_state_file.exists():
        settings.mock_state_file.unlink()
    worker = build_worker(settings, args.mock)
    while True:
        heartbeat = worker.poll_once()
        print(json.dumps(heartbeat, sort_keys=True), flush=True)
        if args.once:
            return 0
        time.sleep(max(5, settings.poll_interval_seconds))


if __name__ == "__main__":
    raise SystemExit(main())
