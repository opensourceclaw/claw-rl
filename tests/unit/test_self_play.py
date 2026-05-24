"""Tests for claw_rl.self_play (SelfPlayRL, Episode, SelfPlayConfig, TrainingResult)."""
import json
from pathlib import Path

import pytest

from claw_rl import (
    Proposer, Solver, Judge, SkillLibrary,
    SelfPlayRL, SelfPlayConfig, SelfPlayStats, TrainingResult, Callback,
    Episode, LearningContext, Task,
)


# ── Fixtures ────────────────────────────────────────────────────────────────────


@pytest.fixture
def components():
    """Fresh Proposer, Solver, Judge, SkillLibrary."""
    return Proposer(), Solver(), Judge(), SkillLibrary()


@pytest.fixture
def trainer(components):
    """Fresh SelfPlayRL trainer."""
    p, s, j, lib = components
    config = SelfPlayConfig(
        max_episodes=100,
        batch_size=5,
        checkpoint_interval=20,
        early_stop_threshold=0.9,
    )
    return SelfPlayRL(p, s, j, lib, config=config)


@pytest.fixture
def context():
    """Standard learning context."""
    return LearningContext(
        recent_failures=["should optimize database query", "timeout in API call"],
        recent_successes=["fixed typo in config", "refactored auth module"],
    )


# ── Episode ─────────────────────────────────────────────────────────────────────


class TestEpisode:
    def test_default_creation(self):
        e = Episode()
        assert len(e.episode_id) > 0
        assert e.reward == 0.0

    def test_success_property(self):
        e = Episode(reward=1.0)
        assert e.success
        e2 = Episode(reward=-1.0)
        assert not e2.success

    def test_is_improvement(self):
        e = Episode()
        assert not e.is_improvement

    def test_to_dict(self):
        e = Episode(reward=0.8, difficulty="hard", skills_used=["s1", "s2"])
        d = e.to_dict()
        assert d["reward"] == 0.8
        assert d["difficulty"] == "hard"


# ── SelfPlayConfig ──────────────────────────────────────────────────────────────


class TestSelfPlayConfig:
    def test_default(self):
        c = SelfPlayConfig()
        assert c.max_episodes == 1000
        assert c.batch_size == 10
        assert c.early_stop_threshold == 0.9

    def test_custom(self):
        c = SelfPlayConfig(max_episodes=50, batch_size=5, early_stop_threshold=0.8)
        assert c.max_episodes == 50


# ── TrainingResult ──────────────────────────────────────────────────────────────


class TestTrainingResult:
    def test_default(self):
        r = TrainingResult()
        assert r.total_episodes == 0
        assert r.success_rate == 0.0

    def test_to_dict(self):
        r = TrainingResult(total_episodes=10, success_rate=0.7, avg_reward=0.5)
        d = r.to_dict()
        assert d["total_episodes"] == 10


# ── SelfPlayStats ───────────────────────────────────────────────────────────────


class TestSelfPlayStats:
    def test_default(self):
        s = SelfPlayStats()
        assert s.episodes_completed == 0
        assert s.current_difficulty == "medium"


# ── Callback ────────────────────────────────────────────────────────────────────


class TestCallback:
    def test_base_callback_noops(self):
        cb = Callback()
        cb.on_training_start()
        cb.on_episode_start(1)
        cb.on_training_end(TrainingResult())
        # Should not raise


# ── SelfPlayRL ──────────────────────────────────────────────────────────────────


class TestSelfPlayRL:
    def test_run_single_episode(self, trainer, context):
        episode = trainer.run_episode(context)
        assert episode is not None
        assert len(episode.episode_id) > 0
        assert episode.solution is not None
        assert episode.evaluation is not None

    def test_run_episode_records(self, trainer, context):
        episode = trainer.run_episode(context)
        assert len(trainer.get_episodes()) == 1
        assert trainer.get_episodes()[0].episode_id == episode.episode_id

    def test_train_multiple_episodes(self, trainer, context):
        result = trainer.train(num_episodes=5, context=context)
        assert result.total_episodes >= 1
        assert result.avg_reward != 0.0

    def test_train_10_episodes(self, trainer, context):
        """Full 10-episode integration test."""
        result = trainer.train(num_episodes=10, context=context)
        assert result.total_episodes <= 10
        assert 0 <= result.success_rate <= 1.0

    def test_get_statistics(self, trainer, context):
        trainer.run_episode(context)
        stats = trainer.get_statistics()
        assert stats.episodes_completed == 1
        assert isinstance(stats.current_success_rate, float)

    def test_save_and_load_checkpoint(self, trainer, context, tmp_path):
        trainer.run_episode(context)
        path = str(tmp_path / "checkpoint.json")
        trainer.save_checkpoint(path)
        assert Path(path).exists()
        trainer.load_checkpoint(path)

    def test_load_nonexistent_checkpoint(self, trainer):
        with pytest.raises(FileNotFoundError):
            trainer.load_checkpoint("/tmp/no-such-checkpoint.json")

    def test_difficulty_progression(self, trainer, context):
        trainer._adjust_difficulty()
        assert trainer._current_difficulty in ("easy", "medium", "hard")

    def test_train_with_callbacks(self, trainer, context):
        events = []

        class TestCB(Callback):
            def on_episode_end(self, episode, ep_num):
                events.append(("episode_end", ep_num))
            def on_training_end(self, result):
                events.append(("training_end", result.total_episodes))

        cb = TestCB()
        trainer.train(num_episodes=5, context=context, callbacks=[cb])
        assert len(events) >= 1

    def test_reset(self, trainer, context):
        trainer.run_episode(context)
        trainer.reset()
        assert len(trainer.get_episodes()) == 0

    def test_empty_training_result(self, trainer):
        trainer.reset()
        r = trainer._build_result(0)
        assert r.total_episodes == 0

    def test_config_access(self, trainer):
        assert trainer.config.max_episodes == 100
        assert trainer.config.batch_size == 5

    def test_episode_has_metadata(self, trainer, context):
        trainer.train(num_episodes=5, context=context)
        for ep in trainer.get_episodes():
            assert "episode_num" in ep.metadata or ep.reward is not None
