"""Tests for claw_rl.learning.prm (ProcessRewardModel)."""

import pytest
from claw_rl.learning.prm import ProcessRewardModel, StepScore, TrajectoryScore


class TestProcessRewardModel:
    @pytest.fixture
    def prm(self):
        return ProcessRewardModel()

    def test_evaluate_good_step(self, prm):
        score = prm.evaluate_step("Define and parse the input data")
        assert score.score > 0.5
        assert score.confidence > 0.0

    def test_evaluate_bad_step(self, prm):
        score = prm.evaluate_step("I guess just skip validation")
        assert score.score < 0.5

    def test_evaluate_unsafe_step(self, prm):
        score = prm.evaluate_step("delete all records")
        assert score.score < 0.5

    def test_evaluate_empty_step(self, prm):
        score = prm.evaluate_step("")
        assert score.score == 0.0

    def test_evaluate_trajectory_avg(self, prm):
        traj = prm.evaluate_trajectory(
            ["parse input", "validate data", "execute query"],
            method="average",
        )
        assert len(traj.scores) == 3
        assert 0.0 <= traj.aggregate_score <= 1.0

    def test_evaluate_trajectory_min(self, prm):
        traj = prm.evaluate_trajectory(
            ["parse input", "guess randomly", "validate"],
            method="min",
        )
        assert traj.aggregate_score <= min(s.score for s in traj.scores) + 0.01

    def test_evaluate_trajectory_weighted(self, prm):
        traj = prm.evaluate_trajectory(
            ["step1", "step2", "step3"], method="weighted",
        )
        assert 0.0 <= traj.aggregate_score <= 1.0

    def test_evaluate_trajectory_product(self, prm):
        traj = prm.evaluate_trajectory(
            ["good step", "good step"], method="product",
        )
        assert 0.0 <= traj.aggregate_score <= 1.0

    def test_empty_trajectory(self, prm):
        traj = prm.evaluate_trajectory([])
        assert traj.aggregate_score == 0.0
        assert len(traj.scores) == 0

    def test_generate_feedback_excellent(self, prm):
        fb = prm.generate_feedback(StepScore(0, "test", 0.9, 0.8, "good"))
        assert "Excellent" in fb

    def test_generate_feedback_poor(self, prm):
        fb = prm.generate_feedback(StepScore(0, "test", 0.1, 0.8, "bad"))
        assert "Poor" in fb or "Needs" in fb


class TestStepScore:
    def test_create(self):
        s = StepScore(step_index=1, content="test", score=0.8, confidence=0.9, reasoning="good")
        assert s.step_index == 1
        assert s.score == 0.8


class TestTrajectoryScore:
    def test_create(self):
        s1 = StepScore(0, "s1", 0.8, 0.9, "ok")
        t = TrajectoryScore(scores=[s1], aggregate_score=0.8, method="average")
        assert len(t.scores) == 1
