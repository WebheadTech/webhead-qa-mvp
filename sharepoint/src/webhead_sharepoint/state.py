from __future__ import annotations

from dataclasses import dataclass


class InvalidTransition(ValueError):
    pass


TRANSITIONS: dict[str, frozenset[str]] = {
    "New": frozenset({"Validating", "Blocked"}),
    "Validating": frozenset({"Queued", "Blocked", "Failed"}),
    "Queued": frozenset({"Running", "Blocked", "Failed"}),
    "Running": frozenset({"AI Review", "Failed"}),
    "AI Review": frozenset({"Human Review", "Failed"}),
    "Human Review": frozenset({"Complete", "Queued", "Blocked"}),
    "Complete": frozenset({"Queued"}),
    "Blocked": frozenset({"Queued"}),
    "Failed": frozenset({"Queued"}),
}


def can_transition(current: str, target: str) -> bool:
    return target in TRANSITIONS.get(current, frozenset())


def require_transition(current: str, target: str) -> None:
    if not can_transition(current, target):
        allowed = ", ".join(sorted(TRANSITIONS.get(current, frozenset()))) or "none"
        raise InvalidTransition(f"Cannot move from {current!r} to {target!r}; allowed: {allowed}")


@dataclass(frozen=True)
class QueueState:
    current: str

    def move(self, target: str) -> "QueueState":
        require_transition(self.current, target)
        return QueueState(target)
