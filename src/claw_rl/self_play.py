"""
SelfPlayRL — self-play reinforcement learning orchestrator (v3.0.0).

Connects Proposer → SkillLibrary → Solver → Judge into a
complete self-play learning loop with callback support,
checkpointing, difficulty progression, and early stopping.

Usage::

    proposer = Proposer()
    solver = Solver()
    judge = Judge()
    library = SkillLibrary()

    trainer = SelfPlayRL(proposer, solver, judge, library)
    result = trainer.train(num_episodes=100)
    print(result.success_rate)
"""

import json
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional
from uuid import uuid4

from .episode import Episode
from .proposer import LearningContext
from .skill_library import SkillContext


@dataclass
class SelfPlayConfig:
    """Configuration for self-play training.

    Attributes:
        max_episodes: Maximum number of episodes to train.
        batch_size: Update skills every N episodes.
        checkpoint_interval: Save checkpoint every N episodes.
        early_stop_threshold: Stop if success rate exceeds this.
        exploration_rate: Probability of exploring new skills.
        difficulty_progression: Enable automatic difficulty adjustment.
    """

    max_episodes: int = 1000
    batch_size: int = 10
    checkpoint_interval: int = 50
    early_stop_threshold: float = 0.9
    exploration_rate: float = 0.2
    difficulty_progression: bool = True


@dataclass
class TrainingResult:
    """Result of a self-play training run.

    Attributes:
        run_id: Unique training run identifier.
        total_episodes: Total episodes executed.
        success_rate: Overall success rate.
        avg_reward: Average reward per episode.
        episodes: All episode data.
        skills_learned: Number of skills learned/improved.
        best_reward: Best single-episode reward.
        duration_ms: Total training duration.
        early_stopped: Whether training was early-stopped.
        started_at: Training start time.
        completed_at: Training completion time.
    """

    run_id: str = field(default_factory=lambda: str(uuid4()))
    total_episodes: int = 0
    success_rate: float = 0.0
    avg_reward: float = 0.0
    episodes: List[Episode] = field(default_factory=list)
    skills_learned: int = 0
    best_reward: float = 0.0
    duration_ms: float = 0.0
    early_stopped: bool = False
    started_at: str = field(default_factory=lambda: datetime.now().isoformat())
    completed_at: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return {
            "run_id": self.run_id,
            "total_episodes": self.total_episodes,
            "success_rate": self.success_rate,
            "avg_reward": self.avg_reward,
            "skills_learned": self.skills_learned,
            "best_reward": self.best_reward,
            "duration_ms": self.duration_ms,
            "early_stopped": self.early_stopped,
            "started_at": self.started_at,
            "completed_at": self.completed_at,
        }


@dataclass
class SelfPlayStats:
    """Real-time training statistics.

    Attributes:
        episodes_completed: Number of episodes completed.
        current_success_rate: Rolling success rate (last 10).
        current_difficulty: Current training difficulty.
        skills_active: Number of skills in the library.
        elapsed_ms: Training time elapsed.
    """

    episodes_completed: int = 0
    current_success_rate: float = 0.0
    current_difficulty: str = "medium"
    skills_active: int = 0
    elapsed_ms: float = 0.0


class Callback:
    """Base class for training event callbacks.

    Override any method to hook into training events.

    Usage::

        class LogCallback(Callback):
            def on_episode_end(self, episode):
                print(f"Episode {episode.episode_id}: reward={episode.reward}")
    """

    def on_episode_start(self, episode_num: int) -> None:
        """Called before each episode starts."""
        pass

    def on_episode_end(self, episode: Episode, episode_num: int) -> None:
        """Called after each episode completes."""
        pass

    def on_batch_end(self, episodes: List[Episode], batch_num: int) -> None:
        """Called after each batch completes."""
        pass

    def on_early_stop(self, stats: SelfPlayStats) -> None:
        """Called when early stopping triggers."""
        pass

    def on_checkpoint(self, checkpoint_path: str) -> None:
        """Called after checkpoint saved."""
        pass

    def on_training_start(self) -> None:
        """Called when training begins."""
        pass

    def on_training_end(self, result: TrainingResult) -> None:
        """Called when training completes."""
        pass


class SelfPlayRL:
    """Self-play reinforcement learning orchestrator.

    Connects Proposer, Solver, Judge, and SkillLibrary into a complete
    self-play learning loop. Supports callback hooks, checkpointing,
    difficulty progression, and early stopping.

    Usage::

        trainer = SelfPlayRL(proposer, solver, judge, library, config)
        result = trainer.train(num_episodes=50)
        print(f"Trained {result.total_episodes} episodes")
    """

    def __init__(
        self,
        proposer: Any,
        solver: Any,
        judge: Any,
        skill_library: Any,
        config: Optional[SelfPlayConfig] = None,
    ):
        """Initialize with all learning components.

        Args:
            proposer: Proposer for task generation.
            solver: Solver for task execution.
            judge: Judge for solution evaluation.
            skill_library: SkillLibrary for skill management.
            config: Optional training configuration.
        """
        self._proposer = proposer
        self._solver = solver
        self._judge = judge
        self._skill_library = skill_library
        self._config = config or SelfPlayConfig()

        self._episodes: List[Episode] = []
        self._current_difficulty = "medium"
        self._start_time: Optional[datetime] = None

    @property
    def config(self) -> SelfPlayConfig:
        return self._config

    def run_episode(
        self,
        context: LearningContext,
    ) -> Episode:
        """Run a single self-play training episode.

        Flow:
        1. Proposer generates task
        2. SkillLibrary retrieves relevant skills
        3. Solver executes task with skills
        4. Judge evaluates solution
        5. Update skills based on outcome
        6. Return Episode with all data

        Args:
            context: Current learning context.

        Returns:
            Episode with complete data.
        """
        start = datetime.now()

        # 1. Propose task
        task = self._proposer.propose_task(context, difficulty=self._current_difficulty)
        if task is None:
            task_desc = context.recent_failures[0] if context.recent_failures else "default"
            from .proposer import Task
            task = Task(description=task_desc)

        # 2. Retrieve skills
        skill_context = SkillContext(
            task_types=getattr(task, "tags", []),
            keywords=self._extract_task_keywords(task),
        )
        skills = self._skill_library.retrieve_skills(skill_context)

        # 3. Solve task
        from .solver import Skill as SolverSkill
        solver_skills = [
            SolverSkill(
                skill_id=s.id,
                name=s.name,
                description=s.description,
                tags=s.task_types,
            )
            for s in skills
        ]
        solution = self._solver.solve_task(task, skills=solver_skills)

        # 4. Evaluate
        evaluation = self._judge.evaluate_solution(solution)

        # 5. Update skills
        skills_used_ids = []
        for sid in solution.skills_used:
            self._skill_library.update_skill(sid, {"success": solution.success})
            skills_used_ids.append(sid)

        # 6. Build episode
        duration = (datetime.now() - start).total_seconds() * 1000
        reward = float(evaluation.overall_score) if evaluation else 0.0

        episode = Episode(
            task=task,
            solution=solution,
            evaluation=evaluation,
            skills_used=skills_used_ids,
            reward=reward,
            difficulty=self._current_difficulty,
            duration_ms=duration,
        )
        self._episodes.append(episode)
        return episode

    def train(
        self,
        num_episodes: int,
        context: Optional[LearningContext] = None,
        callbacks: Optional[List[Callback]] = None,
    ) -> TrainingResult:
        """Run multiple self-play training episodes.

        Args:
            num_episodes: Number of episodes to run.
            context: Initial learning context.
            callbacks: Optional list of Callback instances.

        Returns:
            TrainingResult with statistics.
        """
        context = context or LearningContext()
        callbacks = callbacks or []
        self._start_time = datetime.now()

        # Notify training start
        for cb in callbacks:
            cb.on_training_start()

        for ep_num in range(1, num_episodes + 1):
            # Notify episode start
            for cb in callbacks:
                cb.on_episode_start(ep_num)

            # Run episode
            episode = self.run_episode(context)
            episode.metadata["episode_num"] = ep_num

            # Notify episode end
            for cb in callbacks:
                cb.on_episode_end(episode, ep_num)

            # Difficulty progression
            if self._config.difficulty_progression:
                self._adjust_difficulty()

            # Batch end
            if ep_num % self._config.batch_size == 0:
                batch = self._episodes[-self._config.batch_size:]
                for cb in callbacks:
                    cb.on_batch_end(batch, ep_num // self._config.batch_size)

            # Checkpoint
            if ep_num % self._config.checkpoint_interval == 0:
                checkpoint_path = f"/tmp/claw-rl/checkpoints/episode-{ep_num}.json"
                self.save_checkpoint(checkpoint_path)
                for cb in callbacks:
                    cb.on_checkpoint(checkpoint_path)

            # Early stop
            stats = self.get_statistics()
            if stats.current_success_rate >= self._config.early_stop_threshold and ep_num >= self._config.batch_size:
                for cb in callbacks:
                    cb.on_early_stop(stats)
                break

        # Build result
        duration = (datetime.now() - self._start_time).total_seconds() * 1000
        result = self._build_result(duration, early_stopped=(
            stats.current_success_rate >= self._config.early_stop_threshold
        ))

        for cb in callbacks:
            cb.on_training_end(result)

        return result

    def get_statistics(self) -> SelfPlayStats:
        """Get current training statistics."""
        elapsed = 0.0
        if self._start_time:
            elapsed = (datetime.now() - self._start_time).total_seconds() * 1000

        recent = self._episodes[-10:] if self._episodes else []
        success_count = sum(1 for e in recent if e.success)
        success_rate = success_count / len(recent) if recent else 0.0

        return SelfPlayStats(
            episodes_completed=len(self._episodes),
            current_success_rate=success_rate,
            current_difficulty=self._current_difficulty,
            skills_active=self._skill_library.skill_count,
            elapsed_ms=elapsed,
        )

    def save_checkpoint(self, path: str) -> None:
        """Save training state to a JSON file.

        Args:
            path: File path for the checkpoint.
        """
        p = Path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        data = {
            "episodes": [e.to_dict() for e in self._episodes],
            "difficulty": self._current_difficulty,
            "config": {
                "max_episodes": self._config.max_episodes,
                "batch_size": self._config.batch_size,
                "exploration_rate": self._config.exploration_rate,
            },
            "stats": {
                "episodes_completed": len(self._episodes),
                "skills_active": self._skill_library.skill_count,
            },
        }
        p.write_text(json.dumps(data, indent=2, ensure_ascii=False, default=str))

    def load_checkpoint(self, path: str) -> None:
        """Load training state from a JSON file.

        Args:
            path: File path to the checkpoint.
        """
        p = Path(path)
        if not p.exists():
            raise FileNotFoundError(f"Checkpoint not found: {path}")

        data = json.loads(p.read_text(encoding="utf-8"))
        self._current_difficulty = data.get("difficulty", "medium")

    def get_episodes(self) -> List[Episode]:
        """Get all recorded episodes."""
        return list(self._episodes)

    def reset(self) -> None:
        """Clear all episode data and reset state."""
        self._episodes.clear()
        self._current_difficulty = "medium"
        self._start_time = None

    # ── Internal ────────────────────────────────────────────────────────────────

    def _adjust_difficulty(self) -> None:
        """Adjust difficulty based on recent success rate."""
        recent = self._episodes[-10:] if self._episodes else []
        if not recent:
            return

        success_count = sum(1 for e in recent if e.success)
        success_rate = success_count / len(recent)

        if success_rate >= 0.8:
            self._current_difficulty = "hard"
        elif success_rate >= 0.5:
            self._current_difficulty = "medium"
        else:
            self._current_difficulty = "easy"

    def _extract_task_keywords(self, task: Any) -> List[str]:
        """Extract keywords from a task for skill retrieval."""
        desc = getattr(task, "description", str(task))
        tags = getattr(task, "tags", [])
        kw = list(tags)
        # Extract words > 3 chars from description
        import re
        words = re.findall(r"[a-zA-Z_]{3,}", desc.lower())
        # Filter common words
        stop = {"the", "and", "for", "from", "with", "this", "that", "should", "avoid"}
        kw.extend(w for w in words if w not in stop)
        return kw[:10]

    def _build_result(self, duration_ms: float, early_stopped: bool = False) -> TrainingResult:
        """Build a TrainingResult from collected episodes."""
        total = len(self._episodes)
        if total == 0:
            return TrainingResult(duration_ms=duration_ms)

        success_count = sum(1 for e in self._episodes if e.success)
        success_rate = success_count / total
        avg_reward = sum(e.reward for e in self._episodes) / total
        best_reward = max(e.reward for e in self._episodes)

        # Count skills learned
        unique_skills = set()
        for e in self._episodes:
            unique_skills.update(e.skills_used)

        return TrainingResult(
            total_episodes=total,
            success_rate=success_rate,
            avg_reward=avg_reward,
            episodes=list(self._episodes),
            skills_learned=len(unique_skills),
            best_reward=best_reward,
            duration_ms=duration_ms,
            early_stopped=early_stopped,
            completed_at=datetime.now().isoformat(),
        )
