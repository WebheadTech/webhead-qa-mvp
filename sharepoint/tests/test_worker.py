import json
import tempfile
import unittest
from pathlib import Path

from webhead_sharepoint.mapping import FieldMapper
from webhead_sharepoint.repository import MockRepository
from webhead_sharepoint.worker import PollWorker, WebsiteQaRunner


ROOT = Path(__file__).resolve().parents[1]


class WorkerTests(unittest.TestCase):
    def test_mock_pipeline_reaches_human_review_and_uploads(self):
        with tempfile.TemporaryDirectory() as temp:
            temp_path = Path(temp)
            mapper = FieldMapper.from_file(ROOT / "config/field-map.json")
            repository = MockRepository(
                ROOT / "fixtures/queued-items.json",
                temp_path / "state.json",
                temp_path / "library",
                mapper,
            )
            worker = PollWorker(
                repository,
                WebsiteQaRunner("", 30, mock=True),
                temp_path / "runs",
                temp_path / "heartbeat.json",
            )
            heartbeat = worker.poll_once()
            item = repository.list_items()[0]
            self.assertEqual(item.status, "Human Review")
            self.assertEqual(item.overall_result, "Amber")
            self.assertGreater(item.pages_tested, 0)
            self.assertEqual(heartbeat["outcomes"], {"human-review": 1})
            self.assertTrue((temp_path / "heartbeat.json").exists())
            self.assertTrue(any((temp_path / "library").rglob("summary.json")))

    def test_invalid_url_is_blocked_without_running(self):
        with tempfile.TemporaryDirectory() as temp:
            temp_path = Path(temp)
            seed = temp_path / "seed.json"
            raw = json.loads((ROOT / "fixtures/queued-items.json").read_text())
            raw[0]["fields"]["field_1"] = "http://localhost/admin"
            seed.write_text(json.dumps(raw))
            mapper = FieldMapper.from_file(ROOT / "config/field-map.json")
            repository = MockRepository(seed, temp_path / "state.json", temp_path / "library", mapper)
            worker = PollWorker(
                repository, WebsiteQaRunner("", 30, mock=True), temp_path / "runs", temp_path / "heartbeat.json"
            )
            worker.poll_once()
            item = repository.list_items()[0]
            self.assertEqual(item.status, "Blocked")
            self.assertIn("HTTPS", item.error_message)
            self.assertFalse((temp_path / "runs").exists())


if __name__ == "__main__":
    unittest.main()
