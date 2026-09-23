import unittest

from webhead_sharepoint.state import InvalidTransition, QueueState, can_transition


class StateTests(unittest.TestCase):
    def test_happy_path(self):
        state = QueueState("New")
        for target in ("Validating", "Queued", "Running", "AI Review", "Human Review", "Complete"):
            state = state.move(target)
        self.assertEqual(state.current, "Complete")

    def test_failure_and_requeue_paths(self):
        self.assertTrue(can_transition("Running", "Failed"))
        self.assertTrue(can_transition("Failed", "Queued"))
        self.assertTrue(can_transition("Blocked", "Queued"))

    def test_invalid_transition_is_rejected(self):
        with self.assertRaises(InvalidTransition):
            QueueState("New").move("Complete")


if __name__ == "__main__":
    unittest.main()
