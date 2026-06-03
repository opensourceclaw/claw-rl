"""
BoundaryDetector — Detects when a task is outside current capability range.
"""
from typing import List
from dataclasses import dataclass

from .estimator import CapabilityEstimator


@dataclass
class BoundaryResult:
    within_boundary: bool
    domain: str
    gap_type: str | None       # "insufficient_samples" | "low_success_rate" | "unknown_domain" | None
    gap_details: str | None
    recommendation: str | None


class BoundaryDetector:
    def __init__(self, estimator: CapabilityEstimator):
        self._estimator = estimator

    def check(self, domain: str, required_confidence: float = 0.7) -> BoundaryResult:
        """Check if the system can handle a task in this domain."""
        estimate = self._estimator.estimate(domain)

        if estimate.sample_count < CapabilityEstimator.MIN_SAMPLES:
            return BoundaryResult(
                within_boundary=False,
                domain=domain,
                gap_type="insufficient_samples",
                gap_details=f"Only {estimate.sample_count} samples (need {CapabilityEstimator.MIN_SAMPLES})",
                recommendation=f"Route to neoclaw for guidance in {domain}",
            )

        if estimate.success_rate < required_confidence:
            return BoundaryResult(
                within_boundary=False,
                domain=domain,
                gap_type="low_success_rate",
                gap_details=f"Success rate {estimate.success_rate:.0%} < required {required_confidence:.0%}",
                recommendation=f"Seek expert help in {domain}",
            )

        return BoundaryResult(
            within_boundary=True,
            domain=domain,
            gap_type=None,
            gap_details=None,
            recommendation=None,
        )

    def check_complex(self, domains: List[str], required_confidence: float = 0.7) -> List[BoundaryResult]:
        """Check multiple domains (for compound intents)."""
        return [self.check(d, required_confidence) for d in domains]
