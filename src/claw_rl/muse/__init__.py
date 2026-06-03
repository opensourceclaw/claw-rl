"""
MUSE — Meta-cognitive Understanding of Skill Expertise.

Capability awareness layer that enables claw-rl to:
1. Estimate its own capability boundaries per domain
2. Detect when a task exceeds its current capability
3. Seek help from neoclaw or the user when outside capability range
"""
from typing import Dict, Any, Optional, Callable

from .estimator import CapabilityEstimator, CapabilityEstimate
from .boundary import BoundaryDetector, BoundaryResult
from .helper import HelpSeeker, HelpRequest


class MUSE:
    """Meta-cognitive Understanding of Skill Expertise — orchestrator."""

    def __init__(self, feedback_collector=None, help_callback=None):
        self.estimator = CapabilityEstimator(feedback_collector)
        self.detector = BoundaryDetector(self.estimator)
        self.helper = HelpSeeker(help_callback)

    def evaluate(self, domain: str, context: Dict[str, Any] = None) -> Dict:
        """Full evaluation pipeline: estimate → detect → (help if needed)."""
        boundary = self.detector.check(domain)
        result = {
            "estimate": self.estimator.estimate(domain),
            "boundary": boundary,
        }
        if not boundary.within_boundary:
            result["help_request"] = self.helper.request_help(
                domain, boundary, context
            )
        return result

    def record_feedback(self, domain: str, success: bool):
        """Record outcome to update capability estimate."""
        self.estimator.update(domain, success)


__all__ = [
    "MUSE",
    "CapabilityEstimator",
    "CapabilityEstimate",
    "BoundaryDetector",
    "BoundaryResult",
    "HelpSeeker",
    "HelpRequest",
]
