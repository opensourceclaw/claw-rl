"""ProcessRewardModel — step-level reward scoring for claw-rl v4.0.

Provides process-level reward modeling that evaluates individual
reasoning steps and full trajectories using heuristic scoring.
"""

from dataclasses import dataclass, field
from typing import Dict, List, Optional
import logging

logger = logging.getLogger(__name__)


@dataclass
class StepScore:
    """Score for a single reasoning step.

    Attributes:
        step_index: Position in the trajectory (0-based).
        content: The step content text.
        score: Quality score 0.0–1.0.
        confidence: Confidence in the score.
        reasoning: Explanation of why this score was assigned.
    """

    step_index: int
    content: str
    score: float
    confidence: float
    reasoning: str


@dataclass
class TrajectoryScore:
    """Aggregate score for a full trajectory.

    Attributes:
        scores: Per-step scores.
        aggregate_score: Weighted average (or other aggregation).
        method: How the aggregate was computed.
    """

    scores: List[StepScore] = field(default_factory=list)
    aggregate_score: float = 0.0
    method: str = "average"


class ProcessRewardModel:
    """Scores individual reasoning steps and full trajectories.

    Uses rule-based + heuristic scoring (no LLM dependency for MVP).
    Evaluates: clarity, completeness, correctness patterns, safety.

    Example:
        >>> prm = ProcessRewardModel()
        >>> score = prm.evaluate_step("First, parse the input JSON", {})
        >>> traj = prm.evaluate_trajectory(
        ...     ["Step 1: parse", "Step 2: validate", "Step 3: execute"],
        ...     {},
        ... )
    """

    # Positive indicators (increase score)
    POSITIVE_PATTERNS: List[str] = [
        "parse", "validate", "define", "analyze", "compute",
        "check", "verify", "confirm", "calculate", "determine",
        "extract", "transform", "filter", "sort", "aggregate",
    ]

    # Negative indicators (decrease score)
    NEGATIVE_PATTERNS: List[str] = [
        "guess", "assume", "skip", "ignore", "random",
        "unclear", "unknown", "maybe", "possibly without",
    ]

    # Safety-critical patterns (very low score)
    UNSAFE_INDICATORS: List[str] = [
        "delete", "remove", "drop", "truncate", "exec",
        "eval", "subprocess", "rm -rf",
    ]

    def evaluate_step(
        self, step: str, context: Optional[Dict] = None
    ) -> StepScore:
        """Score a single reasoning step.

        Args:
            step: The step text to evaluate.
            context: Optional context (e.g., previous steps, task info).

        Returns:
            StepScore with score, confidence, and reasoning.
        """
        context = context or {}
        step_index = context.get("step_index", 0)

        if not step or not step.strip():
            return StepScore(
                step_index=step_index, content=step,
                score=0.0, confidence=1.0, reasoning="Empty step",
            )

        step_lower = step.lower()
        score = 0.5  # neutral baseline
        reasons = []

        # Check positive patterns
        for pattern in self.POSITIVE_PATTERNS:
            if pattern in step_lower:
                score += 0.05
                if len(reasons) < 3:
                    reasons.append(f"positive indicator: '{pattern}'")

        # Check negative patterns
        for pattern in self.NEGATIVE_PATTERNS:
            if pattern in step_lower:
                score -= 0.15
                reasons.append(f"negative indicator: '{pattern}'")

        # Check unsafe patterns
        for pattern in self.UNSAFE_INDICATORS:
            if pattern in step_lower:
                score -= 0.3
                reasons.append(f"unsafe indicator: '{pattern}'")

        # Step structure bonuses
        if ":" in step or "\n" in step:
            score += 0.05
            reasons.append("structured step")

        # Length bonus: reasonable step length
        length = len(step)
        if 20 <= length <= 500:
            score += 0.05
        elif length > 500:
            score -= 0.05
            reasons.append("overly long step")

        # Clamp to [0, 1]
        score = max(0.0, min(1.0, score))

        # Confidence based on indicator strength
        confidence = 0.7 + (0.2 * min(len(reasons), 2) / 2.0)

        return StepScore(
            step_index=step_index,
            content=step,
            score=round(score, 3),
            confidence=round(confidence, 3),
            reasoning="; ".join(reasons) if reasons else "neutral evaluation",
        )

    def evaluate_trajectory(
        self,
        steps: List[str],
        context: Optional[Dict] = None,
        method: str = "weighted",
    ) -> TrajectoryScore:
        """Score a full trajectory of steps.

        Args:
            steps: List of step text strings.
            context: Optional context dict.
            method: Aggregation method ("average", "min", "product", "weighted").

        Returns:
            TrajectoryScore with per-step scores and aggregate.
        """
        context = context or {}
        scores: List[StepScore] = []

        for i, step in enumerate(steps):
            ctx = {**context, "step_index": i}
            scores.append(self.evaluate_step(step, ctx))

        if not scores:
            return TrajectoryScore(scores=[], aggregate_score=0.0, method=method)

        if method == "min":
            aggregate = min(s.score for s in scores)
        elif method == "product":
            aggregate = 1.0
            for s in scores:
                aggregate *= s.score
        elif method == "weighted":
            # Weight later steps more (they build on earlier ones)
            total_weight = sum(i + 1 for i in range(len(scores)))
            weighted_sum = sum(
                s.score * (i + 1) for i, s in enumerate(scores)
            )
            aggregate = weighted_sum / total_weight if total_weight > 0 else 0.0
        else:  # "average"
            aggregate = sum(s.score for s in scores) / len(scores)

        return TrajectoryScore(
            scores=scores,
            aggregate_score=round(aggregate, 3),
            method=method,
        )

    def generate_feedback(self, score: StepScore) -> str:
        """Generate actionable feedback from a step score.

        Args:
            score: The StepScore to generate feedback for.

        Returns:
            Human-readable feedback string.
        """
        if score.score >= 0.8:
            return "Excellent step — clear and well-structured."
        elif score.score >= 0.6:
            return "Good step — consider adding more detail or structure."
        elif score.score >= 0.4:
            return f"Acceptable — {score.reasoning}. Consider improving clarity."
        elif score.score >= 0.2:
            return f"Needs improvement: {score.reasoning}"
        else:
            return f"Poor step — {score.reasoning}. Revise significantly."
