"""Tests for claw_rl.learning.online (OnlineLearner)."""

import pytest
from claw_rl.learning.online import OnlineLearner, Experience


class TestOnlineLearner:
    @pytest.fixture
    def learner(self):
        return OnlineLearner(capacity=100)

    def test_single_update(self, learner):
        exp = Experience(
            state={"x": 1}, action="inc", reward=1.0,
            importance=0.8,
        )
        result = learner.update(exp)
        assert result is True

    def test_batch_update(self, learner):
        exps = [
            Experience(state={"x": i}, action="inc", reward=float(i), importance=0.5)
            for i in range(5)
        ]
        result = learner.update_batch(exps)
        assert result["updates_performed"] == 5

    def test_get_policy(self, learner):
        learner.update(Experience(state={"x": 1}, action="inc", reward=1.0, importance=0.8))
        action = learner.get_policy({"x": 1})
        assert action == "inc"

    def test_get_policy_empty(self, learner):
        assert learner.get_policy({"unknown": "state"}) == "unknown"

    def test_get_stats(self, learner):
        for i in range(3):
            learner.update(Experience(state={"x": i}, action="a", reward=0.5, importance=0.5))
        stats = learner.get_stats()
        assert stats["updates_performed"] == 3

    def test_sample_batch_uniform(self, learner):
        for i in range(20):
            learner.update(Experience(state={"x": i}, action="a", reward=float(i), importance=0.5))
        batch = learner.sample_batch(5, prioritized=False)
        assert len(batch) == 5

    def test_sample_batch_prioritized(self, learner):
        for i in range(10):
            learner.update(Experience(state={"x": i}, action="a", reward=float(i), importance=0.5))
        batch = learner.sample_batch(3, prioritized=True)
        assert len(batch) == 3

    def test_sample_batch_small_buffer(self, learner):
        learner.update(Experience(state={"x": 1}, action="a", reward=1.0, importance=0.5))
        batch = learner.sample_batch(10, prioritized=True)
        assert len(batch) == 1

    def test_capacity_eviction(self):
        learner = OnlineLearner(capacity=5)
        for i in range(10):
            learner.update(Experience(state={"x": i}, action="a", reward=1.0, importance=0.5))
        stats = learner.get_stats()
        assert stats["buffer_size"] <= 5

    def test_save_ewc_params(self, learner):
        learner.update(Experience(state={"x": 1}, action="inc", reward=1.0, importance=0.8))
        learner.save_ewc_params()
        assert len(learner._ewc_params) > 0

    def test_q_learning_update(self, learner):
        learner.update(Experience(state={"x": 1}, action="a", reward=1.0, importance=0.5))
        key = learner._state_key({"x": 1})
        assert key in learner._q_table
        assert learner._q_table[key]["a"] > 0.0


class TestExperience:
    def test_create(self):
        exp = Experience(state={"a": 1}, action="do", reward=0.5)
        assert exp.state["a"] == 1
        assert exp.action == "do"
        assert exp.reward == 0.5
        assert exp.importance == 0.5
