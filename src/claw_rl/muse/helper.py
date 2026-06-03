"""
HelpSeeker — Generates help requests when boundary is exceeded.
"""
from typing import Dict, Any, Optional, Callable
from dataclasses import dataclass, field
from datetime import datetime, timezone

from .boundary import BoundaryResult


@dataclass
class HelpRequest:
    source: str                  # "claw-rl"
    domain: str
    request_type: str            # "guidance" | "execute" | "escalate"
    context: Dict[str, Any]      # the original task context
    boundary: BoundaryResult
    suggested_action: str
    timestamp: str


class HelpSeeker:
    def __init__(self, callback: Optional[Callable[[HelpRequest], None]] = None):
        self._callback = callback

    def request_help(self, domain: str, boundary: BoundaryResult,
                     context: Dict[str, Any] = None) -> HelpRequest:
        """Generate a help request."""
        request_type = self._classify_request(boundary.gap_type)
        request = HelpRequest(
            source="claw-rl",
            domain=domain,
            request_type=request_type,
            context=context or {},
            boundary=boundary,
            suggested_action=self._suggest_action(boundary),
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
        if self._callback:
            self._callback(request)
        return request

    def _classify_request(self, gap_type: str | None) -> str:
        """Map gap type to request severity."""
        mapping = {
            "insufficient_samples": "guidance",
            "low_success_rate": "execute",
            "unknown_domain": "escalate",
        }
        return mapping.get(gap_type or "", "guidance")

    def _suggest_action(self, boundary: BoundaryResult) -> str:
        """Generate human-readable suggestion."""
        if boundary.gap_type == "insufficient_samples":
            return f"Route {boundary.domain} task to neoclaw for assisted execution and collect feedback for learning"
        elif boundary.gap_type == "low_success_rate":
            return f"Request neoclaw to execute {boundary.domain} task; log result for retraining"
        elif boundary.gap_type == "unknown_domain":
            return f"Escalate to user: domain '{boundary.domain}' not recognized"
        return "Continue with current approach"
