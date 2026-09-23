from __future__ import annotations

import json
import mimetypes
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path, PurePosixPath
from typing import Any

from .mapping import FieldMapper, IntakeItem
from .repository import ClaimConflict, QueueRepository


GRAPH_ROOT = "https://graph.microsoft.com/v1.0"


class GraphError(RuntimeError):
    def __init__(self, status: int, message: str):
        super().__init__(f"Microsoft Graph returned HTTP {status}: {message}")
        self.status = status


class ClientCredentialToken:
    def __init__(self, tenant_id: str, client_id: str, client_secret: str):
        self.tenant_id = tenant_id
        self.client_id = client_id
        self.client_secret = client_secret
        self._token = ""
        self._expires_at = 0.0

    def get(self) -> str:
        if self._token and time.time() < self._expires_at - 120:
            return self._token
        body = urllib.parse.urlencode({
            "client_id": self.client_id,
            "scope": "https://graph.microsoft.com/.default",
            "client_secret": self.client_secret,
            "grant_type": "client_credentials",
        }).encode()
        url = f"https://login.microsoftonline.com/{urllib.parse.quote(self.tenant_id)}/oauth2/v2.0/token"
        request = urllib.request.Request(url, data=body, headers={"Content-Type": "application/x-www-form-urlencoded"})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                payload = json.load(response)
        except urllib.error.HTTPError as exc:
            raise GraphError(exc.code, exc.read().decode(errors="replace")) from exc
        self._token = payload["access_token"]
        self._expires_at = time.time() + int(payload.get("expires_in", 3599))
        return self._token


class GraphClient:
    def __init__(self, token: ClientCredentialToken):
        self.token = token

    def request(
        self,
        method: str,
        path: str,
        *,
        payload: Any = None,
        raw_body: bytes | None = None,
        headers: dict[str, str] | None = None,
        retries: int = 3,
    ) -> Any:
        url = path if path.startswith("https://") else GRAPH_ROOT + path
        request_headers = {"Authorization": f"Bearer {self.token.get()}", "Accept": "application/json"}
        request_headers.update(headers or {})
        data = raw_body
        if payload is not None:
            data = json.dumps(payload).encode()
            request_headers["Content-Type"] = "application/json"
        for attempt in range(retries + 1):
            request = urllib.request.Request(url, data=data, method=method, headers=request_headers)
            try:
                with urllib.request.urlopen(request, timeout=60) as response:
                    content = response.read()
                    if not content:
                        return {}
                    if "application/json" in response.headers.get("Content-Type", ""):
                        return json.loads(content)
                    return content
            except urllib.error.HTTPError as exc:
                message = exc.read().decode(errors="replace")
                if exc.code == 412:
                    raise ClaimConflict("The SharePoint item changed before it could be claimed") from exc
                if exc.code in {429, 500, 502, 503, 504} and attempt < retries:
                    delay = min(int(exc.headers.get("Retry-After", "0") or 0) or 2 ** attempt, 8)
                    time.sleep(delay)
                    continue
                raise GraphError(exc.code, message) from exc


class GraphRepository(QueueRepository):
    def __init__(self, client: GraphClient, site_id: str, list_id: str, drive_id: str, mapper: FieldMapper):
        self.client = client
        self.site_id = site_id
        self.list_id = list_id
        self.drive_id = drive_id
        self.mapper = mapper

    def list_items(self) -> list[IntakeItem]:
        # Client-side status filtering avoids requiring indexed SharePoint columns during the pilot.
        path = f"/sites/{self.site_id}/lists/{self.list_id}/items?$expand=fields&$top=100"
        rows: list[dict[str, Any]] = []
        while path:
            result = self.client.request("GET", path)
            rows.extend(result.get("value", []))
            path = result.get("@odata.nextLink", "")
        return [self.mapper.from_graph(raw) for raw in rows]

    def update(self, item: IntakeItem, values: dict[str, Any], *, require_etag: bool = False) -> IntakeItem:
        headers = {}
        if require_etag and item.etag:
            headers["If-Match"] = item.etag
        path = f"/sites/{self.site_id}/lists/{self.list_id}/items/{item.item_id}/fields"
        self.client.request("PATCH", path, payload=self.mapper.to_graph(values), headers=headers)
        refreshed = self.client.request(
            "GET", f"/sites/{self.site_id}/lists/{self.list_id}/items/{item.item_id}?$expand=fields"
        )
        return self.mapper.from_graph(refreshed)

    def _ensure_folder(self, folder: PurePosixPath) -> None:
        current = PurePosixPath()
        for part in folder.parts:
            parent = f"/root:/{current.as_posix()}:/children" if current.parts else "/root/children"
            try:
                self.client.request(
                    "POST",
                    f"/drives/{self.drive_id}{parent}",
                    payload={"name": part, "folder": {}, "@microsoft.graph.conflictBehavior": "fail"},
                    retries=0,
                )
            except GraphError as exc:
                if exc.status != 409:
                    raise
            current /= part

    def upload_run(self, local_dir: Path, destination: str) -> str:
        dest = PurePosixPath(destination.strip("/"))
        self._ensure_folder(dest)
        first_web_url = ""
        for file_path in sorted(local_dir.rglob("*")):
            if not file_path.is_file() or file_path.name.startswith("."):
                continue
            relative = PurePosixPath(file_path.relative_to(local_dir).as_posix())
            parent = dest / relative.parent
            self._ensure_folder(parent)
            remote = urllib.parse.quote((dest / relative).as_posix(), safe="/")
            content_type = mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
            result = self.client.request(
                "PUT",
                f"/drives/{self.drive_id}/root:/{remote}:/content",
                raw_body=file_path.read_bytes(),
                headers={"Content-Type": content_type},
            )
            first_web_url = first_web_url or result.get("webUrl", "")
        # A file URL is acceptable for the pilot; the report-link field can later point to a dashboard file.
        return first_web_url
