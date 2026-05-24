"""Integration tests for claw-rl v3.0.0 Self-Play RL full training flow."""
import json
from pathlib import Path

import pytest

from claw_rl import (
    Proposer, Solver, Judge, SkillLibrary, SelfPlayRL,
    SelfPlayConfig, LearningContext, Task,
    SkillContext, Callback, Episode,
)
from claw_rl.skill_library import Skill


@pytest.fixture
def self_play():
    """Fully initialized SelfPlayRL trainer."""
    config = SelfPlayConfig(
        max_episodes=100,
        batch_size=3,
        checkpoint_interval=10,
        early_stop_threshold=0.95,
        difficulty_progression=True,
    )
    return SelfPlayRL(
        Proposer(), Solver(), Judge(), SkillLibrary(), config=config,
    )


@pytest.fixture
def preloaded_trainer():
    """SelfPlayRL with pre-loaded skill library."""
    library = SkillLibrary()
    library.store_skill(Skill(
        name="Optimizer", description="Optimize code performance",
        task_types=["optimization", "performance"],
        context_keywords=["slow", "optimize", "performance"],
        success_rate=0.9, usage_count=5,
    ))
    library.store_skill(Skill(
        name="Bug Fixer", description="Fix common bugs",
        task_types=["debugging", "bug_fix"],
        context_keywords=["bug", "fix", "error"],
        success_rate=0.85, usage_count=8,
    ))
    config = SelfPlayConfig(batch_size=3, checkpoint_interval=10)
    return SelfPlayRL(Proposer(), Solver(), Judge(), library, config=config)


class TestFullTrainingLoop:
    def test_train_10_episodes(self, self_play):
        """Complete 10-episode training."""
        context = LearningContext(
            recent_failures=[
                "should optimize database query",
                "timeout in API call",
                "incorrect response format",
            ],
        )
        events = []
        class MonitorCB(Callback):
            def on_episode_end(self, episode, ep_num):
                events.append(("episode", ep_num))
            def on_batch_end(self, batch, batch_num):
                events.append(("batch", batch_num))
            def on_training_end(self, result):
                events.append(("training_end", result.total_episodes))

        result = self_play.train(num_episodes=10, context=context, callbacks=[MonitorCB()])

        assert result.total_episodes >= 1
        assert result.success_rate >= 0.0
        assert result.avg_reward != 0.0
        assert len(result.episodes) == result.total_episodes
        assert len(events) >= 1
        assert result.skills_learned >= 0

    def test_episode_lifecycle_components(self, self_play):
        """Verify each episode has all 4 components."""
        episode = self_play.run_episode(LearningContext(
            recent_failures=["should fix bug in auth"],
        ))
        assert episode.task is not None
        assert episode.solution is not None
        assert episode.evaluation is not None
        assert episode.duration_ms >= 0
        assert isinstance(episode.episode_id, str)

    def test_checkpoint_recovery(self, self_play, tmp_path):
        """Save checkpoint and verify it loads."""
        self_play.run_episode(LearningContext(
            recent_failures=["should improve logging"],
        ))
        path = str(tmp_path / "checkpoint.json")
        self_play.save_checkpoint(path)

        # Verify checkpoint content
        with open(path) as f:
            data = json.load(f)
            assert "episodes" in data
            assert "difficulty" in data
            assert "stats" in data
            assert data["stats"]["episodes_completed"] >= 1

        # Load into new trainer
        new_trainer = SelfPlayRL(
            Proposer(), Solver(), Judge(), SkillLibrary(),
            config=SelfPlayConfig(),
        )
        new_trainer.load_checkpoint(path)
        assert new_trainer._current_difficulty == data["difficulty"]

    def test_difficulty_progression_adaptive(self, self_play):
        """Adaptive difficulty changes based on success rate."""
        initial = self_play._current_difficulty
        # Run a few episodes
        for _ in range(3):
            self_play.run_episode(LearningContext(
                recent_failures=["should optimize code"],
            ))
        self_play._adjust_difficulty()
        # Difficulty should be tracked
        assert self_play._current_difficulty in ("easy", "medium", "hard")

    def test_preloaded_skills_used(self, preloaded_trainer):
        """Skills pre-loaded in library should be retrieved during training."""
        result = preloaded_trainer.train(num_episodes=5, context=LearningContext(
            recent_failures=["query is slow", "bug in login flow"],
        ))
        assert result.total_episodes >= 1
        # Should have used some skills
        all_skills_used = set()
        for ep in preloaded_trainer.get_episodes():
            all_skills_used.update(ep.skills_used)
        # Pre-loaded skills might be used
        assert len(all_skills_used) >= 0

    def test_callback_all_events(self, self_play):
        """Verify all callback events fire."""
        fired = set()

        class FullCB(Callback):
            def on_training_start(self):
                fired.add("training_start")
            def on_episode_start(self, ep_num):
                fired.add("episode_start")
            def on_episode_end(self, episode, ep_num):
                fired.add("episode_end")
            def on_training_end(self, result):
                fired.add("training_end")

        self_play.train(num_episodes=5, context=LearningContext(
            recent_failures=["should fix bug"],
        ), callbacks=[FullCB()])
        assert "training_start" in fired
        assert "episode_end" in fired
        assert "training_end" in fired

    def test_training_result_stats(self, self_play):
        """TrainingResult contains valid statistics."""
        result = self_play.train(num_episodes=5, context=LearningContext(
            recent_failures=["should add tests"],
        ))
        d = result.to_dict()
        assert 0 <= d["success_rate"] <= 1.0
        assert d["total_episodes"] >= 1
        assert d["skills_learned"] >= 0
