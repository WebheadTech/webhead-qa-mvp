from __future__ import annotations

import hashlib
import hmac
import json
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Callable


def build_handler(secret: str, spool: Path, on_accept: Callable[[], object] | None = None) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self) -> None:  # noqa: N802
            if self.path != "/sharepoint/intake":
                self.send_error(404)
                return
            length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(length)
            supplied = self.headers.get("X-Webhead-Signature", "")
            expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
            if not secret or not hmac.compare_digest(supplied, expected):
                self.send_error(401)
                return
            try:
                payload = json.loads(body)
                item_id = str(payload["item_id"])
            except (ValueError, KeyError, TypeError):
                self.send_error(400, "JSON body must contain item_id")
                return
            spool.mkdir(parents=True, exist_ok=True)
            timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
            (spool / f"{timestamp}-{item_id}.json").write_bytes(body)
            response = json.dumps({"accepted": True, "item_id": item_id}).encode()
            self.send_response(202)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(response)))
            self.end_headers()
            self.wfile.write(response)
            if on_accept is not None:
                on_accept()

        def log_message(self, format: str, *args: object) -> None:
            return

    return Handler


def serve(bind: str, port: int, secret: str, spool: Path, on_accept: Callable[[], object] | None = None) -> None:
    server = ThreadingHTTPServer((bind, port), build_handler(secret, spool, on_accept))
    server.serve_forever()
