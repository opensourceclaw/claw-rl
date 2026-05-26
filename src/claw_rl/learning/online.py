"""OnlineLearner (TT-SI) — continuous online learning for claw-rl v4.0.

Provides incremental experience-based learning with prioritized
replay, EWC forgetting prevention, and thread-safe operations.
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple
import threading
import time
import math
import random
import logging

logger = logging.getLogger(__name__)


@dataclass
class Experience:
    """A single learning experience.

    Attributes:
        state: The state representation (dict).
        action: Action taken.
        reward: Observed reward.
        next_state: Next state (None if terminal).
        timestamp: When the experience occurred.
        importance: 0-1 priority for prioritized replay.
    """

    state: Dict[str, Any]
    action: str
    reward: float
    next_state: Optional[Dict[str, Any]] = None
    timestamp: float = 0.0
    importance: float = 0.5


class OnlineLearner:
    """Incremental online learner with prioritized experience replay.

    Features:
    - Configurable experience buffer with prioritized sampling
    - EWC (Elastic Weight Consolidation) for catastrophic forgetting prevention
    - Thread-safe concurrent read/write
    - Integrates with existing ExperienceReplay

    Example:
        >>> learner = OnlineLearner(capacity=1000)
        >>> exp = Experience(state={"x": 1}, action="inc", reward=0.5)
        >>> learner.update(exp)
        >>> policy = learner.get_policy({"x": 1})
        >>> stats = learner.get_stats()
    """

    def __init__(
        self,
        capacity: int = 10000,
        learning_rate: float = 0.01,
        ewc_lambda: float = 0.1,
    ):
        """Initialize the online learner.

        Args:
            capacity: Max number of experiences in the buffer.
            learning_rate: Base learning rate for updates.
            ewc_lambda: EWC regularization strength.
        """
        self.capacity = capacity
        self.learning_rate = learning_rate
        self.ewc_lambda = ewc_lambda

        self._buffer: List[Tuple[Experience, float]] = []  # (exp, priority)
        self._lock = threading.Lock()
        self._updates: int = 0
        self._total_reward: float = 0.0
        self._q_table: Dict[str, Dict[str, float]] = {}  # state_key -> action -> value
        self._fisher_diag: Dict[str, float] = {}  # EWC: Fisher diagonal estimates

        # EWC: store initial parameters
        self._ewc_params: Dict[str, Dict[str, float]] = {}

    def update(self, experience: Experience) -> bool:
        """Incremental update from a single experience.

        Adds to buffer with priority weighting and triggers
        a learning update.

        Args:
            experience: The Experience to learn from.

        Returns:
            True if update was performed.
        """
        if experience.timestamp == 0.0:
            experience.timestamp = time.time()

        priority = self._compute_priority(experience)

        with self._lock:
            self._buffer.append((experience, priority))
            if len(self._buffer) > self.capacity:
                # evict lowest priority
                self._buffer.sort(key=lambda x: x[1])
                self._buffer.pop(0)

        self._apply_q_update(experience)
        self._updates += 1
        self._total_reward += experience.reward

        return True

    def update_batch(
        self, experiences: List[Experience]
    ) -> Dict[str, Any]:
        """Batch update from multiple experiences.

        Args:
            experiences: List of Experiences.

        Returns:
            Dict with update stats.
        """
        for exp in experiences:
            self.update(exp)

        return {
            "updates_performed": len(experiences),
            "total_updates": self._updates,
            "buffer_size": len(self._buffer),
        }

    def get_policy(self, state: Dict[str, Any]) -> str:
        """Get the best action for a given state.

        Args:
            state: State representation dict.

        Returns:
            Best action string, or "unknown".
        """
        key = self._state_key(state)
        with self._lock:
            actions = self._q_table.get(key, {})
        if not actions:
            return "unknown"
        return max(actions, key=actions.get)

    def get_stats(self) -> Dict[str, Any]:
        """Get learner statistics.

        Returns:
            Dict with updates performed, buffer size, avg reward.
        """
        with self._lock:
            buffer_size = len(self._buffer)
        avg_reward = (
            self._total_reward / self._updates
            if self._updates > 0 else 0.0
        )
        return {
            "updates_performed": self._updates,
            "buffer_size": buffer_size,
            "capacity": self.capacity,
            "avg_reward": round(avg_reward, 4),
            "q_table_size": len(self._q_table),
        }

    def sample_batch(
        self, batch_size: int, prioritized: bool = True
    ) -> List[Experience]:
        """Sample a batch of experiences from the buffer.

        Args:
            batch_size: Number of experiences to sample.
            prioritized: If True, higher-priority experiences are more likely.

        Returns:
            List of sampled Experiences.
        """
        with self._lock:
            if not self._buffer:
                return []
            if len(self._buffer) <= batch_size:
                return [e for e, _ in self._buffer]

            if prioritized:
                priorities = [p for _, p in self._buffer]
                total = sum(priorities)
                if total == 0:
                    probs = [1.0 / len(priorities)] * len(priorities)
                else:
                    probs = [p / total for p in priorities]
                indices = random.choices(
                    range(len(self._buffer)), weights=probs, k=batch_size
                )
            else:
                indices = random.sample(range(len(self._buffer)), batch_size)

            return [self._buffer[i][0] for i in indices]

    def save_ewc_params(self) -> None:
        """Save current Q-values as EWC reference parameters."""
        with self._lock:
            self._ewc_params = {
                k: dict(v) for k, v in self._q_table.items()
            }

    def _compute_priority(self, experience: Experience) -> float:
        """Compute priority for an experience.

        Higher reward + higher importance = higher priority.

        Args:
            experience: The experience.

        Returns:
            Priority score.
        """
        base = 0.5
        reward_bonus = abs(experience.reward) * 0.3
        importance_weight = experience.importance * 0.2
        return base + reward_bonus + importance_weight

    def _state_key(self, state: Dict[str, Any]) -> str:
        """Convert state dict to a hashable key."""
        return str(sorted(state.items()))

    def _apply_q_update(self, experience: Experience) -> None:
        """Apply a Q-learning update with EWC regularization.

        Args:
            experience: The experience to learn from.
        """
        key = self._state_key(experience.state)
        next_key = (
            self._state_key(experience.next_state)
            if experience.next_state else None
        )

        with self._lock:
            if key not in self._q_table:
                self._q_table[key] = {}

            current_q = self._q_table[key].get(experience.action, 0.0)

            # Compute target Q-value
            if next_key and next_key in self._q_table:
                next_actions = self._q_table[next_key]
                max_next = max(next_actions.values()) if next_actions else 0.0
            else:
                max_next = 0.0

            target = experience.reward + 0.9 * max_next  # gamma=0.9

            # Q-learning update
            new_q = current_q + self.learning_rate * (target - current_q)

            # EWC regularization: penalize deviation from saved parameters
            if key in self._ewc_params:
                ewc_q = self._ewc_params[key].get(experience.action, current_q)
                penalty = self.ewc_lambda * (new_q - ewc_q) ** 2
                new_q -= penalty

            self._q_table[key][experience.action] = new_q

            # Update Fisher diagonal estimate (approximate)
            grad = abs(target - current_q)
            self._fisher_diag[key] = (
                self._fisher_diag.get(key, 0.0) * 0.99 + grad * 0.01
            )
