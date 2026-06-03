"""
CapabilityEstimator — Estimates skill level per capability domain using historical feedback.
"""
from typing import Dict, Optional, List
from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import os


@dataclass
class CapabilityEstimate:
    domain: str
    success_rate: float       # 0.0-1.0, based on historical outcomes
    sample_count: int
    confidence: float         # 0.0-1.0, how reliable the estimate is
    trend: str                # "improving" | "stable" | "declining"
    last_updated: str         # ISO timestamp


class CapabilityEstimator:
    MIN_SAMPLES = 5  # minimum samples for a reliable estimate

    def __init__(self, feedback_collector=None, storage_path: str = None):
        self._estimates: Dict[str, CapabilityEstimate] = {}
        self._history: Dict[str, List[bool]] = {}  # domain -> list of success booleans
        self._collector = feedback_collector
        self._storage_path = storage_path
        if storage_path and os.path.exists(storage_path):
            self.load(storage_path)

    def _confidence_from_samples(self, n: int) -> float:
        """Confidence scales logarithmically with sample count, maxing at 1.0."""
        if n < self.MIN_SAMPLES:
            return max(0.05, n / self.MIN_SAMPLES * 0.3)
        if n >= 100:
            return 1.0
        return min(1.0, 0.5 + 0.5 * (n / 100))

    def _compute_trend(self, domain: str) -> str:
        history = self._history.get(domain, [])
        if len(history) < 10:
            return "stable"

        recent = history[-5:]
        previous = history[-10:-5]
        recent_rate = sum(recent) / len(recent)
        prev_rate = sum(previous) / len(previous)

        diff = recent_rate - prev_rate
        if diff > 0.1:
            return "improving"
        elif diff < -0.1:
            return "declining"
        return "stable"

    def _read_from_collector(self, domain: str) -> List[bool]:
        """Extract domain-specific success/failure from FeedbackCollector history."""
        if self._collector is None:
            return []
        try:
            collected = self._collector.get_collected()
            results = []
            for fb in collected:
                fb_domain = getattr(fb, "domain", None)
                if fb_domain and fb_domain.lower() == domain.lower():
                    fb_type = getattr(fb, "feedback_type", "")
                    if fb_type in ("acceptance", "thumbs_up", "correction"):
                        results.append(True)
                    elif fb_type in ("rejection", "thumbs_down"):
                        results.append(False)
            return results
        except Exception:
            return []

    def estimate(self, domain: str) -> CapabilityEstimate:
        """Get capability estimate for a domain."""
        domain_lower = domain.lower()
        if domain_lower in self._estimates:
            return self._estimates[domain_lower]

        # Merge history: stored + collector
        stored = self._history.get(domain_lower, [])
        collector_results = self._read_from_collector(domain_lower)
        all_results = stored + collector_results

        sample_count = len(all_results)
        if sample_count == 0:
            return CapabilityEstimate(
                domain=domain_lower,
                success_rate=0.5,
                sample_count=0,
                confidence=0.05,
                trend="stable",
                last_updated=datetime.now(timezone.utc).isoformat(),
            )

        success_rate = sum(all_results) / sample_count
        confidence = self._confidence_from_samples(sample_count)
        trend = self._compute_trend(domain_lower)

        estimate = CapabilityEstimate(
            domain=domain_lower,
            success_rate=round(success_rate, 3),
            sample_count=sample_count,
            confidence=round(confidence, 3),
            trend=trend,
            last_updated=datetime.now(timezone.utc).isoformat(),
        )
        self._estimates[domain_lower] = estimate
        return estimate

    def update(self, domain: str, success: bool):
        """Update estimate after a feedback event."""
        domain_lower = domain.lower()
        if domain_lower not in self._history:
            self._history[domain_lower] = []
        self._history[domain_lower].append(success)
        self._estimates.pop(domain_lower, None)  # invalidate cache

    def get_all(self) -> Dict[str, CapabilityEstimate]:
        """Return all domain estimates."""
        domains = set(self._history.keys())
        if self._collector:
            try:
                for fb in self._collector.get_collected():
                    fb_domain = getattr(fb, "domain", None)
                    if fb_domain:
                        domains.add(fb_domain.lower())
            except Exception:
                pass

        return {d: self.estimate(d) for d in domains}

    def persist(self, path: str = None):
        """Save estimates to JSON file."""
        target = path or self._storage_path
        if not target:
            return
        data = {
            "history": {d: results for d, results in self._history.items()},
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w") as f:
            json.dump(data, f, indent=2)

    def load(self, path: str = None):
        """Load estimates from JSON file."""
        target = path or self._storage_path
        if not target or not os.path.exists(target):
            return
        with open(target, "r") as f:
            data = json.load(f)
        self._history = {d: [bool(v) for v in vals] for d, vals in data.get("history", {}).items()}
        self._estimates.clear()
