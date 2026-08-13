"""Tests for claw_rl.proposer (Proposer, Task, LearningContext)."""
import pytest
from claw_rl import Proposer, Task, LearningContext, Difficulty


class TestTask:
    def test_default_creation(self):
        t = Task()
        assert len(t.task_id) > 0
        assert t.difficulty == Difficulty.MEDIUM
        assert t.source == "hint"

    def test_custom_creation(self):
        t = Task(description="Fix timeout", difficulty=Difficulty.HARD, tags=["debugging"])
        assert t.description == "Fix timeout"
        assert t.difficulty == Difficulty.HARD

    def test_to_dict(self):
        t = Task(description="test", difficulty=Difficulty.EASY)
        d = t.to_dict()
        assert d["description"] == "test"
        assert d["difficulty"] == "easy"


class TestProposer:
    def test_propose_from_hints(self):
        p = Proposer()
        ctx = LearningContext(recent_failures=["should use async/await"])
        task = p.propose_task(ctx)
        assert task is not None
        assert task.source == "hint"

    def test_propose_empty_context(self):
        p = Proposer()
        ctx = LearningContext()
        task = p.propose_task(ctx)
        # Falls back to curriculum or exploration
        assert task is not None or p._curriculum == []

    def test_get_curriculum(self):
        p = Proposer()
        curriculum = p.get_curriculum()
        assert len(curriculum) > 0

    def test_add_task(self):
        p = Proposer()
        task = Task(description="manual task")
        p.add_task(task)
        assert len(p._curriculum) == 1

    def test_record_outcome(self):
        p = Proposer()
        task = p.propose_task(LearningContext(recent_failures=["should fix bug"]))
        assert task is not None
        p.record_outcome(task.task_id, success=True)
        history = p.get_task_history()
        found = [t for t in history if t.task_id == task.task_id]
        assert len(found) == 1
        assert found[0].metadata.get("success") is True

    def test_get_task_history(self):
        p = Proposer()
        p.propose_task(LearningContext(recent_failures=["should refactor"]))
        assert len(p.get_task_history()) >= 1

    def test_adaptive_difficulty_easy_start(self):
        p = Proposer()
        ctx = LearningContext(recent_failures=["should use patterns"])
        task = p.propose_task(ctx, difficulty="adaptive")
        assert task is not None
        assert task.difficulty == Difficulty.EASY

    def test_explicit_difficulty(self):
        p = Proposer()
        ctx = LearningContext(recent_failures=["should fix bug"])
        task = p.propose_task(ctx, difficulty="hard")
        assert task is not None
        assert task.difficulty == Difficulty.HARD

    def test_difficulty_enum_values(self):
        assert Difficulty.EASY.value == "easy"
        assert Difficulty.MEDIUM.value == "medium"
        assert Difficulty.HARD.value == "hard"
        assert Difficulty.ADAPTIVE.value == "adaptive"

    def test_get_statistics(self):
        p = Proposer()
        stats = p.get_statistics()
        assert "total_tasks_proposed" in stats

    def test_reset(self):
        p = Proposer()
        p.propose_task(LearningContext(recent_failures=["should fix"]))
        p.reset()
        assert len(p.get_task_history()) == 0

    def test_curriculum_pop_on_propose(self):
        p = Proposer()
        p.get_curriculum()
        initial = len(p._curriculum)
        # Propose without hints → pops from curriculum
        ctx = LearningContext()
        task = p.propose_task(ctx)
        assert len(p._curriculum) < initial
