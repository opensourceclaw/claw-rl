"""Tests for MUSE — Meta-cognitive Understanding of Skill Expertise."""
import pytest
import json
import os
import tempfile
from claw_rl.muse import (
    MUSE, CapabilityEstimator, CapabilityEstimate,
    BoundaryDetector, BoundaryResult, HelpSeeker, HelpRequest,
)


class TestCapabilityEstimator:
    def test_empty_domain_returns_low_confidence(self):
        estimator = CapabilityEstimator()
        est = estimator.estimate("tech")
        assert est.domain == "tech"
        assert est.sample_count == 0
        assert est.success_rate == 0.5
        assert est.confidence < 0.1
        assert est.trend == "stable"

    def test_single_update_affects_estimate(self):
        estimator = CapabilityEstimator()
        estimator.update("tech", True)
        est = estimator.estimate("tech")
        assert est.sample_count == 1
        assert est.success_rate == 1.0
        assert est.confidence < 0.5  # low confidence with 1 sample

    def test_confidence_scales_with_sample_count(self):
        estimator = CapabilityEstimator()
        low = estimator.estimate("health")
        assert low.confidence < 0.1

        for _ in range(20):
            estimator.update("health", True)
        high = estimator.estimate("health")
        assert high.confidence > 0.5
        assert high.sample_count == 20

    def test_multiple_domains_independent(self):
        estimator = CapabilityEstimator()
        for _ in range(10):
            estimator.update("tech", True)
        for _ in range(5):
            estimator.update("health", False)

        tech = estimator.estimate("tech")
        health = estimator.estimate("health")
        assert tech.success_rate == 1.0
        assert health.success_rate == 0.0

    def test_trend_improving(self):
        estimator = CapabilityEstimator()
        # First 5 failures
        for _ in range(5):
            estimator.update("tech", False)
        # Then 5 successes
        for _ in range(5):
            estimator.update("tech", True)
        # More successes push to improving
        for _ in range(3):
            estimator.update("tech", True)

        est = estimator.estimate("tech")
        assert est.trend == "improving"
        assert est.sample_count == 13

    def test_trend_declining(self):
        estimator = CapabilityEstimator()
        for _ in range(5):
            estimator.update("tech", True)
        for _ in range(5):
            estimator.update("tech", False)
        for _ in range(3):
            estimator.update("tech", False)

        est = estimator.estimate("tech")
        assert est.trend == "declining"

    def test_trend_stable_with_few_samples(self):
        estimator = CapabilityEstimator()
        estimator.update("tech", True)
        estimator.update("tech", False)
        est = estimator.estimate("tech")
        assert est.trend == "stable"
        assert est.sample_count == 2

    def test_persist_and_load_round_trip(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            path = os.path.join(tmpdir, "muse_estimates.json")
            e1 = CapabilityEstimator(storage_path=path)
            for _ in range(5):
                e1.update("tech", True)
            for _ in range(3):
                e1.update("health", False)
            e1.persist()

            e2 = CapabilityEstimator(storage_path=path)
            # estimates should be reloaded
            tech = e2.estimate("tech")
            assert tech.sample_count == 5
            assert tech.success_rate == 1.0

            health = e2.estimate("health")
            assert health.sample_count == 3
            assert health.success_rate == 0.0

    def test_get_all_returns_all_domains(self):
        estimator = CapabilityEstimator()
        estimator.update("tech", True)
        estimator.update("health", False)
        estimator.update("wealth", True)
        all_est = estimator.get_all()
        assert "tech" in all_est
        assert "health" in all_est
        assert "wealth" in all_est
        assert len(all_est) == 3


class TestBoundaryDetector:
    def test_insufficient_samples_detection(self):
        estimator = CapabilityEstimator()
        detector = BoundaryDetector(estimator)
        result = detector.check("unknown_domain")
        assert result.within_boundary is False
        assert result.gap_type == "insufficient_samples"
        assert result.recommendation is not None

    def test_low_success_rate_detection(self):
        estimator = CapabilityEstimator()
        for _ in range(10):
            estimator.update("tech", False)  # 0% success
        detector = BoundaryDetector(estimator)
        result = detector.check("tech")
        assert result.within_boundary is False
        assert result.gap_type == "low_success_rate"

    def test_within_boundary_passes(self):
        estimator = CapabilityEstimator()
        for _ in range(10):
            estimator.update("tech", True)  # 100% success
        detector = BoundaryDetector(estimator)
        result = detector.check("tech")
        assert result.within_boundary is True
        assert result.gap_type is None

    def test_compound_check_returns_per_domain(self):
        estimator = CapabilityEstimator()
        for _ in range(10):
            estimator.update("tech", True)
        detector = BoundaryDetector(estimator)
        results = detector.check_complex(["tech", "unknown"])
        assert len(results) == 2
        assert results[0].within_boundary is True
        assert results[1].within_boundary is False
        assert results[1].gap_type == "insufficient_samples"


class TestHelpSeeker:
    def test_maps_insufficient_samples_to_guidance(self):
        seeker = HelpSeeker()
        boundary = BoundaryResult(
            within_boundary=False, domain="health",
            gap_type="insufficient_samples",
            gap_details="Only 2 samples (need 5)",
            recommendation="Route to neoclaw",
        )
        request = seeker.request_help("health", boundary)
        assert request.source == "claw-rl"
        assert request.request_type == "guidance"
        assert "neoclaw" in request.suggested_action

    def test_maps_low_success_rate_to_execute(self):
        seeker = HelpSeeker()
        boundary = BoundaryResult(
            within_boundary=False, domain="tech",
            gap_type="low_success_rate",
            gap_details="Success rate 30% < required 70%",
            recommendation="Seek expert help",
        )
        request = seeker.request_help("tech", boundary)
        assert request.request_type == "execute"

    def test_maps_unknown_domain_to_escalate(self):
        seeker = HelpSeeker()
        boundary = BoundaryResult(
            within_boundary=False, domain="magic",
            gap_type="unknown_domain",
            gap_details="Domain not recognized",
            recommendation="Escalate",
        )
        request = seeker.request_help("magic", boundary)
        assert request.request_type == "escalate"

    def test_callback_invoked(self):
        called = []
        def callback(req):
            called.append(req)

        seeker = HelpSeeker(callback=callback)
        boundary = BoundaryResult(
            within_boundary=False, domain="tech",
            gap_type="insufficient_samples",
            gap_details="Only 1 sample",
            recommendation="Route to neoclaw",
        )
        request = seeker.request_help("tech", boundary, {"task": "deploy"})
        assert len(called) == 1
        assert called[0].domain == "tech"
        assert called[0].context == {"task": "deploy"}
        assert request.timestamp is not None


class TestMUSEOrchestrator:
    def test_evaluate_unknown_domain(self):
        muse = MUSE()
        result = muse.evaluate("unknown_domain")
        assert result["boundary"].within_boundary is False
        assert result["boundary"].gap_type == "insufficient_samples"
        assert "help_request" in result
        assert result["help_request"].request_type == "guidance"

    def test_evaluate_known_domain_with_enough_samples(self):
        muse = MUSE()
        for _ in range(15):
            muse.record_feedback("tech", True)
        result = muse.evaluate("tech")
        assert result["boundary"].within_boundary is True
        assert result["estimate"].confidence > 0.5
        assert "help_request" not in result

    def test_record_feedback_updates_estimate(self):
        muse = MUSE()
        est_before = muse.estimator.estimate("tech")
        assert est_before.sample_count == 0

        for _ in range(10):
            muse.record_feedback("tech", True)
        est_after = muse.estimator.estimate("tech")
        assert est_after.sample_count == 10
        assert est_after.success_rate == 1.0
        assert est_after.confidence > 0.5

    def test_e2e_full_pipeline(self):
        muse = MUSE()
        # Initially unknown
        r1 = muse.evaluate("wealth")
        assert r1["boundary"].within_boundary is False

        # Feed 20 successful feedbacks
        for _ in range(20):
            muse.record_feedback("wealth", True)

        # Now within boundary
        r2 = muse.evaluate("wealth")
        assert r2["boundary"].within_boundary is True
        assert r2["estimate"].sample_count == 20
        assert r2["estimate"].success_rate == 1.0
        assert r2["estimate"].confidence > 0.5

    def test_mixed_domain_evaluation(self):
        muse = MUSE()
        # tech: good, health: bad
        for _ in range(10):
            muse.record_feedback("tech", True)
        for _ in range(10):
            muse.record_feedback("health", False)

        tech = muse.evaluate("tech")
        health = muse.evaluate("health")

        assert tech["boundary"].within_boundary is True
        assert health["boundary"].within_boundary is False
        assert health["boundary"].gap_type == "low_success_rate"
        assert "help_request" in health
