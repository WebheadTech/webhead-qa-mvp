import json
import tempfile
import unittest
from pathlib import Path

from webhead_sharepoint.mapping import FieldMapper


ROOT = Path(__file__).resolve().parents[1]


class MappingTests(unittest.TestCase):
    def setUp(self):
        self.mapper = FieldMapper.from_file(ROOT / "config/field-map.json")

    def test_maps_graph_fields_to_canonical_item(self):
        raw = json.loads((ROOT / "fixtures/queued-items.json").read_text())[0]
        item = self.mapper.from_graph(raw)
        self.assertEqual(item.site_name, "Harris Center")
        self.assertEqual(item.cms, "Drupal")
        self.assertEqual(item.critical_pages[0], "/services")
        self.assertFalse(item.login_required)

    def test_maps_updates_to_internal_names(self):
        mapped = self.mapper.to_graph({"status": "Running", "high_count": 4})
        self.assertEqual(mapped, {"field_15": "Running", "field_19": 4})


if __name__ == "__main__":
    unittest.main()
