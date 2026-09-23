from __future__ import annotations

import json
import shutil
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any

from .mapping import FieldMapper, IntakeItem


class ClaimConflict(RuntimeError):
    pass


class QueueRepository(ABC):
    @abstractmethod
    def list_items(self) -> list[IntakeItem]: ...

    @abstractmethod
    def update(self, item: IntakeItem, values: dict[str, Any], *, require_etag: bool = False) -> IntakeItem: ...

    @abstractmethod
    def upload_run(self, local_dir: Path, destination: str) -> str: ...


class MockRepository(QueueRepository):
    """File-backed repository for demos/tests. It never contacts Microsoft."""

    def __init__(self, seed_file: Path, state_file: Path, upload_root: Path, mapper: FieldMapper):
        self.seed_file = seed_file
        self.state_file = state_file
        self.upload_root = upload_root
        self.mapper = mapper
        state_file.parent.mkdir(parents=True, exist_ok=True)
        if not state_file.exists():
            shutil.copyfile(seed_file, state_file)

    def _read_raw(self) -> list[dict[str, Any]]:
        return json.loads(self.state_file.read_text(encoding="utf-8"))

    def _write_raw(self, data: list[dict[str, Any]]) -> None:
        self.state_file.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")

    def list_items(self) -> list[IntakeItem]:
        return [self.mapper.from_graph(raw) for raw in self._read_raw()]

    def update(self, item: IntakeItem, values: dict[str, Any], *, require_etag: bool = False) -> IntakeItem:
        rows = self._read_raw()
        for raw in rows:
            if str(raw["id"]) != item.item_id:
                continue
            if require_etag and item.etag and raw.get("@odata.etag") != item.etag:
                raise ClaimConflict(f"Item {item.item_id} changed before it could be claimed")
            raw.setdefault("fields", {}).update(self.mapper.to_graph(values))
            version = int(str(raw.get("@odata.etag", '"mock-0"')).strip('"').split("-")[-1]) + 1
            raw["@odata.etag"] = f'"mock-{version}"'
            self._write_raw(rows)
            return self.mapper.from_graph(raw)
        raise KeyError(f"Mock item {item.item_id} not found")

    def upload_run(self, local_dir: Path, destination: str) -> str:
        target = self.upload_root / destination
        if target.exists():
            shutil.rmtree(target)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(local_dir, target)
        return target.resolve().as_uri()
