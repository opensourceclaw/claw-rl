"""
Judge — evaluate solutions with process rewards (v3.0.0)

Enhances BinaryRLJudge with process evaluation, step-level feedback,
and reward calculation. Wraps existing BinaryRLJudge for
backward compatibility.

Usage::

    judge = Judge()
    evaluation = judge.evaluate_solution(solution)
    rewards = judge.get_step_rewards(steps)
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional
from uuid import uuid4

from .feedback.binary_rl import BinaryRLJudge, RewardResult


@dataclass
class Step:
    """A single step in a solution.

    Attributes:
        step_id: Unique step identifier.
        description: What this step does.
        action_type: Type of action performed.
        success: Whether this step succeeded.
        duration_ms: Step duration.
    """

    step_id: str = field(default_factory=lambda: str(uuid4()))
    description: str = ""
    action_type: str = ""
    success: bool = True
    duration_ms: float = 0.0


@dataclass
class Evaluation:
    """Full evaluation of a solution with process rewards.

    Attributes:
        evaluation_id: Unique evaluation identifier.
        solution_id: The solution being evaluated.
        overall_score: Overall reward score (-1 to +1).
        step_scores: Per-step reward scores.
        process_rewards: Per-step rewards.
        feedback: Natural language feedback.
        confidence: Overall evaluation confidence.
        issues: Detected issues.
    """

    evaluation_id: str = field(default_factory=lambda: str(uuid4()))
    solution_id: str = ""
    overall_score: float = 0.0
    step_scores: List[float] = field(default_factory=list)
    process_rewards: List[float] = field(default_factory=list)
    feedback: str = ""
    confidence: float = 0.5
    issues: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "evaluation_id": self.evaluation_id,
            "solution_id": self.solution_id,
            "overall_score": self.overall_score,
            "step_scores": self.step_scores,
            "process_rewards": self.process_rewards,
            "feedback": self.feedback,
            "confidence": self.confidence,
            "issues": self.issues,
        }


class Judge:
    """Evaluate solutions with process rewards and step-level feedback.

    Wraps BinaryRLJudge for final outcome evaluation and adds:
    - Process evaluation: score each step
    - Step-level feedback: per-step analysis
    - Reward calculation: aggregate process rewards

    Usage::

        judge = Judge()
        evaluation = judge.evaluate_solution(solution)
        print(evaluation.overall_score)  # -1 to +1
    """

    # Reward weights for step evaluation
    _STEP_WEIGHTS = {
        "tool_call": 1.0,
        "reasoning": 0.8,
        "verification": 1.2,
        "correction": 0.5,
        "default": 0.7,
    }

    def __init__(self, binary_judge: Optional[BinaryRLJudge] = None):
        """Initialize with optional BinaryRLJudge.

        Args:
            binary_judge: Existing BinaryRLJudge. Creates new if None.
        """
        self._binary_judge = binary_judge or BinaryRLJudge()
        self._evaluations: List[Evaluation] = []
        self._total_steps_evaluated: int = 0

    def evaluate_solution(self, solution: Any, user_feedback: str = "") -> Evaluation:
        """Evaluate a solution with process rewards.

        Args:
            solution: The Solution to evaluate (has steps, output, success).
            user_feedback: Optional user feedback text.

        Returns:
            Evaluation with overall score and step-level details.
        """
        solution_id = getattr(solution, "solution_id", "")
        steps_raw = getattr(solution, "steps", [])
        success = getattr(solution, "success", False)
        output = getattr(solution, "output", "")
        error = getattr(solution, "error", "")

        # Phase 1: Get binary outcome from user feedback or result
        if user_feedback:
            reward_result = self._binary_judge.judge_with_reason(user_feedback)
            overall_score = float(reward_result.reward)
        else:
            overall_score = 1.0 if success else -1.0

        # Phase 2: Evaluate each step
        steps = self._normalize_steps(steps_raw)
        step_scores: List[float] = []
        process_rewards: List[float] = []
        issues: List[str] = []

        for step in steps:
            step_score = self._evaluate_step(step)
            step_scores.append(step_score)
            weight = self._STEP_WEIGHTS.get(step.action_type, self._STEP_WEIGHTS["default"])
            process_rewards.append(step_score * weight)

            if step_score < 0.3:
                issues.append(f"Low-quality step: {step.description[:60]}")

        # Phase 3: Generate feedback
        feedback = self._generate_feedback(overall_score, step_scores, error)

        # Phase 4: Calculate confidence
        confidence = self._calculate_confidence(step_scores, user_feedback)

        evaluation = Evaluation(
            solution_id=solution_id,
            overall_score=overall_score,
            step_scores=step_scores,
            process_rewards=process_rewards,
            feedback=feedback,
            confidence=confidence,
            issues=issues,
        )
        self._evaluations.append(evaluation)
        self._total_steps_evaluated += len(steps)
        return evaluation

    def get_step_rewards(self, steps: List[Step]) -> List[float]:
        """Get rewards for each step.

        Args:
            steps: List of Step objects.

        Returns:
            List of reward values per step.
        """
        rewards = []
        for step in steps:
            score = self._evaluate_step(step)
            weight = self._STEP_WEIGHTS.get(step.action_type, self._STEP_WEIGHTS["default"])
            rewards.append(score * weight)
        return rewards

    def evaluate_solutions(
        self,
        solutions: List[Any],
        feedbacks: Optional[List[str]] = None,
    ) -> List[Evaluation]:
        """Evaluate multiple solutions.

        Args:
            solutions: List of Solution objects.
            feedbacks: Optional list of feedback per solution.

        Returns:
            List of Evaluation objects.
        """
        evaluations = []
        for i, solution in enumerate(solutions):
            fb = feedbacks[i] if feedbacks and i < len(feedbacks) else ""
            evaluations.append(self.evaluate_solution(solution, user_feedback=fb))
        return evaluations

    def get_evaluations(self) -> List[Evaluation]:
        """Get all recorded evaluations."""
        return list(self._evaluations)

    def get_average_score(self) -> float:
        """Get average overall score across evaluations."""
        if not self._evaluations:
            return 0.0
        return sum(e.overall_score for e in self._evaluations) / len(self._evaluations)

    def get_statistics(self) -> Dict[str, Any]:
        """Get judge statistics."""
        return {
            "evaluations_count": len(self._evaluations),
            "average_score": self.get_average_score(),
            "total_steps_evaluated": self._total_steps_evaluated,
            "recent_scores": [e.overall_score for e in self._evaluations[-10:]],
        }

    def reset(self) -> None:
        """Clear evaluation history."""
        self._evaluations.clear()
        self._total_steps_evaluated = 0

    # ── Internal ────────────────────────────────────────────────────────────────

    def _evaluate_step(self, step: Step) -> float:
        """Evaluate a single step (0.0-1.0 score)."""
        if not step.success:
            return 0.0

        score = 0.5  # Base score

        # Action type bonus
        if step.action_type in ("tool_call", "verification"):
            score += 0.2
        elif step.action_type == "correction":
            score += 0.0  # Corrections start lower

        # Duration penalty (long steps might be inefficient)
        if step.duration_ms > 5000:
            score -= 0.1

        return max(0.0, min(1.0, score))

    def _normalize_steps(self, steps_raw: List) -> List[Step]:
        """Normalize raw steps into Step objects."""
        result = []
        for s in steps_raw:
            if isinstance(s, Step):
                result.append(s)
            elif isinstance(s, str):
                result.append(Step(description=s))
            elif isinstance(s, dict):
                result.append(Step(
                    description=s.get("description", ""),
                    action_type=s.get("action_type", ""),
                    success=s.get("success", True),
                    duration_ms=s.get("duration_ms", 0.0),
                ))
        return result

    def _generate_feedback(
        self, overall_score: float, step_scores: List[float], error: str
    ) -> str:
        """Generate natural language feedback."""
        if overall_score >= 0.8:
            return "Excellent solution. All steps performed well."
        if overall_score >= 0.5:
            return "Good solution with minor improvements possible."
        if overall_score >= 0.0:
            return "Adequate solution. Some steps need improvement."
        if error:
            return f"Solution failed: {error[:100]}"
        return "Solution needs significant revision."

    def _calculate_confidence(
        self, step_scores: List[float], user_feedback: str
    ) -> float:
        """Calculate evaluation confidence."""
        if not step_scores:
            return 0.5
        avg_score = sum(step_scores) / len(step_scores)
        # Higher confidence when steps are consistent
        variance = sum((s - avg_score) ** 2 for s in step_scores) / len(step_scores)
        consistency = max(0.0, 1.0 - variance)
        # User feedback increases confidence
        if user_feedback:
            return min(1.0, consistency + 0.2)
        return max(0.3, consistency)
