"""
Solver — execute learning tasks with skill invocation (v3.0.0)

Enhances LearningLoop with skill invocation, experience recording,
and strategy exploration. Wraps existing LearningLoop for
backward compatibility.

Usage::

    solver = Solver()
    solution = solver.solve_task(task, skills=available_skills)
    exp_id = solver.record_experience(experience)
"""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import uuid4


@dataclass
class Skill:
    """A reusable skill from the SkillLibrary.

    Attributes:
        skill_id: Unique skill identifier.
        name: Human-readable name.
        description: What this skill does.
        action_type: Type of action (e.g., "tool_call", "pattern").
        action_template: Template for executing this skill.
        success_count: Number of successful uses.
        total_count: Total number of uses.
        tags: Categorization tags.
    """

    skill_id: str = field(default_factory=lambda: str(uuid4()))
    name: str = ""
    description: str = ""
    action_type: str = "tool_call"
    action_template: Dict[str, Any] = field(default_factory=dict)
    success_count: int = 0
    total_count: int = 0
    tags: List[str] = field(default_factory=list)

    @property
    def success_rate(self) -> float:
        """Success rate of this skill."""
        return self.success_count / self.total_count if self.total_count > 0 else 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "skill_id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "action_type": self.action_type,
            "action_template": self.action_template,
            "success_count": self.success_count,
            "total_count": self.total_count,
            "tags": self.tags,
        }


@dataclass
class Solution:
    """Result of solving a learning task.

    Attributes:
        solution_id: Unique solution identifier.
        task_id: The task this solution addresses.
        steps: Ordered steps taken to solve.
        skills_used: Skills invoked during solution.
        success: Whether the solution was successful.
        output: Solution output / result.
        error: Error message if failed.
        duration_ms: Execution duration.
        experience_gained: Key lessons learned.
    """

    solution_id: str = field(default_factory=lambda: str(uuid4()))
    task_id: str = ""
    steps: List[str] = field(default_factory=list)
    skills_used: List[str] = field(default_factory=list)
    success: bool = False
    output: str = ""
    error: str = ""
    duration_ms: float = 0.0
    experience_gained: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "solution_id": self.solution_id,
            "task_id": self.task_id,
            "steps": self.steps,
            "skills_used": self.skills_used,
            "success": self.success,
            "output": self.output,
            "error": self.error,
            "duration_ms": self.duration_ms,
            "experience_gained": self.experience_gained,
        }


@dataclass
class Experience:
    """Recorded experience from a solution attempt.

    Attributes:
        experience_id: Unique experience identifier.
        task_id: Related task ID.
        solution_id: Related solution ID.
        strategy: The strategy used.
        outcome: "success" or "failure".
        lessons: Lessons learned.
        context: Additional context data.
        timestamp: When this experience was recorded.
    """

    experience_id: str = field(default_factory=lambda: str(uuid4()))
    task_id: str = ""
    solution_id: str = ""
    strategy: str = "default"
    outcome: str = "success"
    lessons: List[str] = field(default_factory=list)
    context: Dict[str, Any] = field(default_factory=dict)
    timestamp: str = field(default_factory=lambda: datetime.now().isoformat())

    def to_dict(self) -> Dict[str, Any]:
        return {
            "experience_id": self.experience_id,
            "task_id": self.task_id,
            "solution_id": self.solution_id,
            "strategy": self.strategy,
            "outcome": self.outcome,
            "lessons": self.lessons,
            "context": self.context,
            "timestamp": self.timestamp,
        }


class Solver:
    """Execute learning tasks using available skills.

    Wraps existing LearningLoop and adds:
    - Skill invocation: use stored skills to solve tasks
    - Experience recording: capture structured experience
    - Strategy exploration: try different approaches

    Usage::

        solver = Solver()
        solution = solver.solve_task(task, skills=[skill_a, skill_b])
        solver.record_experience(experience)
    """

    # Built-in heuristic strategies
    _STRATEGIES = ["direct", "exploratory", "pattern_match"]

    def __init__(self, learning_loop: Any = None):
        """Initialize with optional LearningLoop.

        Args:
            learning_loop: Existing LearningLoop instance.
        """
        self._learning_loop = learning_loop
        self._solutions: List[Solution] = []
        self._experiences: List[Experience] = []
        self._skill_cache: Dict[str, Skill] = {}
        self._strategy_usage: Dict[str, int] = {s: 0 for s in self._STRATEGIES}

    def solve_task(
        self,
        task: Any,
        skills: Optional[List[Skill]] = None,
        strategy: str = "direct",
    ) -> Solution:
        """Solve a task using available skills.

        Args:
            task: The Task to solve (has description, task_id).
            skills: Optional list of Skill to use.
            strategy: Solution strategy ("direct", "exploratory", "pattern_match").

        Returns:
            Solution with steps, skills used, and outcome.
        """
        skills = skills or []
        start = datetime.now()

        task_desc = getattr(task, "description", str(task))
        task_id = getattr(task, "task_id", "")

        steps: List[str] = []
        skills_used: List[str] = []

        # Phase 1: Try skill-based solution
        if skills and strategy != "exploratory":
            relevant = self._find_relevant_skills(task_desc, skills)
            for skill in relevant[:3]:
                steps.append(f"Applied skill: {skill.name}")
                skills_used.append(skill.skill_id)
                skill.total_count += 1

        # Phase 2: Direct solution
        if strategy == "direct" or strategy == "pattern_match":
            steps.append(f"Direct approach: {task_desc[:80]}")
        elif strategy == "exploratory":
            steps.append(f"Exploratory approach: {task_desc[:80]}")

        duration = (datetime.now() - start).total_seconds() * 1000
        self._strategy_usage[strategy] = self._strategy_usage.get(strategy, 0) + 1

        solution = Solution(
            task_id=task_id,
            steps=steps,
            skills_used=skills_used,
            success=True,  # Simulated success
            output=f"Solved: {task_desc[:100]}",
            duration_ms=duration,
            experience_gained=[f"Strategy '{strategy}' worked for task type"],
        )
        self._solutions.append(solution)
        return solution

    def record_experience(self, experience: Experience) -> str:
        """Record an experience from a solution.

        Args:
            experience: The Experience to record.

        Returns:
            The experience_id.
        """
        self._experiences.append(experience)
        return experience.experience_id

    def get_solutions(self) -> List[Solution]:
        """Get all recorded solutions."""
        return list(self._solutions)

    def get_experiences(self) -> List[Experience]:
        """Get all recorded experiences."""
        return list(self._experiences)

    def get_strategy_stats(self) -> Dict[str, int]:
        """Get strategy usage statistics."""
        return dict(self._strategy_usage)

    def reset(self) -> None:
        """Clear all solutions and experiences."""
        self._solutions.clear()
        self._experiences.clear()
        self._skill_cache.clear()
        self._strategy_usage = {s: 0 for s in self._STRATEGIES}

    # ── Internal ────────────────────────────────────────────────────────────────

    def _find_relevant_skills(self, description: str, skills: List[Skill]) -> List[Skill]:
        """Find skills relevant to a task description."""
        desc_lower = description.lower()
        scored = []
        for skill in skills:
            score = 0
            for tag in skill.tags:
                if tag.replace("_", " ") in desc_lower:
                    score += 2
            if skill.name.lower() in desc_lower:
                score += 3
            scored.append((score, skill.success_rate, skill))
        scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
        return [s[2] for s in scored]

    def get_statistics(self) -> Dict[str, Any]:
        """Get solver statistics."""
        return {
            "total_solutions": len(self._solutions),
            "total_experiences": len(self._experiences),
            "strategies": self.get_strategy_stats(),
        }
