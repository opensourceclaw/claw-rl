"""
SkillLibrary — manage reusable skills with claw-mem Procedural Memory.

Stores skills as procedural memory entries, retrieves by context matching
(task type, keywords, success rate), and supports RL-based updates.

Gracefully degrades to in-memory dict when claw-mem is unavailable.

Usage::

    library = SkillLibrary()
    skill = Skill(name="Optimize DB", task_types=["optimization"])
    skill_id = library.store_skill(skill)
    context = SkillContext(task_types=["optimization"])
    relevant = library.retrieve_skills(context)
"""

import json
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional, Set
from uuid import uuid4


@dataclass
class Skill:
    """A reusable execution skill.

    Attributes:
        id: Unique skill identifier.
        name: Human-readable name.
        description: What this skill does.
        task_types: Applicable task types for matching.
        context_keywords: Context keywords for retrieval.
        action_sequence: Ordered steps for this skill.
        parameters: Default parameter template.
        success_rate: Historical success rate (0.0-1.0).
        usage_count: Number of times used.
        created_at: When the skill was created.
        updated_at: When last updated.
    """

    id: str = field(default_factory=lambda: str(uuid4()))
    name: str = ""
    description: str = ""
    task_types: List[str] = field(default_factory=list)
    context_keywords: List[str] = field(default_factory=list)
    action_sequence: List[str] = field(default_factory=list)
    parameters: Dict[str, Any] = field(default_factory=dict)
    success_rate: float = 0.0
    usage_count: int = 0
    created_at: datetime = field(default_factory=datetime.now)
    updated_at: datetime = field(default_factory=datetime.now)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "task_types": self.task_types,
            "context_keywords": self.context_keywords,
            "action_sequence": self.action_sequence,
            "parameters": self.parameters,
            "success_rate": self.success_rate,
            "usage_count": self.usage_count,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "Skill":
        return cls(
            id=data.get("id", str(uuid4())),
            name=data.get("name", ""),
            description=data.get("description", ""),
            task_types=data.get("task_types", []),
            context_keywords=data.get("context_keywords", []),
            action_sequence=data.get("action_sequence", []),
            parameters=data.get("parameters", {}),
            success_rate=data.get("success_rate", 0.0),
            usage_count=data.get("usage_count", 0),
            created_at=(
                datetime.fromisoformat(data["created_at"])
                if data.get("created_at") else datetime.now()
            ),
            updated_at=(
                datetime.fromisoformat(data["updated_at"])
                if data.get("updated_at") else datetime.now()
            ),
        )


@dataclass
class SkillContext:
    """Context for skill retrieval.

    Attributes:
        task_types: Required task types to match.
        keywords: Context keywords for matching.
        min_success_rate: Minimum success rate filter.
        max_results: Maximum results to return.
    """

    task_types: List[str] = field(default_factory=list)
    keywords: List[str] = field(default_factory=list)
    min_success_rate: float = 0.0
    max_results: int = 5

    def to_query(self) -> str:
        """Generate a search query from context."""
        parts = []
        if self.task_types:
            parts.extend(self.task_types)
        if self.keywords:
            parts.extend(self.keywords)
        return " ".join(parts) if parts else "skill"


@dataclass
class SkillStats:
    """Skill usage statistics.

    Attributes:
        skill_id: The skill identifier.
        usage_count: Total number of uses.
        success_rate: Running success rate.
        last_used: When the skill was last used.
        average_score: Average reward/evaluation score.
    """

    skill_id: str = ""
    usage_count: int = 0
    success_rate: float = 0.0
    last_used: Optional[datetime] = None
    average_score: float = 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "skill_id": self.skill_id,
            "usage_count": self.usage_count,
            "success_rate": self.success_rate,
            "last_used": self.last_used.isoformat() if self.last_used else None,
            "average_score": self.average_score,
        }


class SkillLibrary:
    """Manage reusable skills with claw-mem Procedural Memory integration.

    Skills are stored as procedural memory entries in claw-mem.
    Falls back to in-memory dict when claw-mem is unavailable.

    Usage::

        library = SkillLibrary()
        skill = Skill(name="DB Optimizer", task_types=["optimization"])
        library.store_skill(skill)
        context = SkillContext(task_types=["optimization"])
        relevant = library.retrieve_skills(context)
    """

    # English stop words for keyword extraction
    _STOP_WORDS: Set[str] = {
        "the", "a", "an", "is", "are", "was", "were", "be", "been",
        "in", "on", "at", "to", "for", "of", "with", "by", "from",
        "and", "or", "but", "not", "if", "so", "as", "it", "its",
        "this", "that", "these", "those", "then", "than",
    }

    def __init__(self, memory_provider: Any = None, workspace: Optional[str] = None):
        """Initialize with optional claw-mem integration.

        Args:
            memory_provider: Optional ClawMemBridge or similar.
                Uses claw-mem adapter if available, falls back to in-memory.
            workspace: Workspace path for claw-mem.
        """
        self._memory_provider = memory_provider
        self._workspace = workspace
        self._adapter: Any = None
        self._available = False
        self._skills: Dict[str, Skill] = {}
        self._usage_log: Dict[str, List[Dict[str, Any]]] = {}
        self._init_memory()

    def store_skill(self, skill: Skill) -> str:
        """Store a skill to procedural memory.

        Persists to claw-mem if available, always keeps in-memory.

        Args:
            skill: The Skill to store.

        Returns:
            The skill ID.
        """
        self._skills[skill.id] = skill

        if self._available:
            try:
                self._adapter.store({
                    "text": json.dumps(skill.to_dict()),
                    "memory_type": "procedural",
                    "metadata": {
                        "type": "skill",
                        "skill_id": skill.id,
                        "task_types": skill.task_types,
                        "keywords": skill.context_keywords,
                        "success_rate": skill.success_rate,
                    },
                })
            except Exception:
                pass  # Silent fallback

        return skill.id

    def retrieve_skills(
        self,
        context: SkillContext,
        top_k: int = 5,
    ) -> List[Skill]:
        """Retrieve skills matching the given context.

        Matching criteria (scored):
        1. Task type overlap (highest weight)
        2. Context keyword overlap
        3. Historical success rate bonus

        Falls back to in-memory search if claw-mem unavailable.

        Args:
            context: SkillContext for matching.
            top_k: Maximum number of skills to return.

        Returns:
            List of Skill sorted by relevance score, limited to top_k.
        """
        all_skills = list(self._skills.values())

        # Filter by min success rate
        if context.min_success_rate > 0:
            all_skills = [s for s in all_skills
                          if s.success_rate >= context.min_success_rate]

        if not all_skills:
            return []

        # Score each skill
        scored = []
        for skill in all_skills:
            score = 0.0

            # Task type overlap (5 points per match)
            context_types = set(context.task_types)
            skill_types = set(skill.task_types)
            score += len(context_types & skill_types) * 5.0

            # Keyword overlap (2 points per match)
            context_kw = self._extract_keywords(" ".join(context.keywords))
            skill_kw = set(skill.context_keywords)
            score += len(context_kw & skill_kw) * 2.0

            # Success rate bonus (up to 5 points)
            score += skill.success_rate * 5.0

            # Usage count bonus (up to 2 points)
            score += min(skill.usage_count * 0.5, 2.0)

            if score > 0:
                scored.append((skill, score))

        # Sort by score descending
        scored.sort(key=lambda x: x[1], reverse=True)
        return [s[0] for s in scored[:top_k]]

    def update_skill(self, skill_id: str, experience: Any) -> bool:
        """Update a skill based on new experience (RL update).

        Updates success_rate via running average and increments usage_count.

        Args:
            skill_id: The skill to update.
            experience: Experience or evaluation result. Must have
                success/outcome/score attributes or be a dict.

        Returns:
            True if the skill was updated, False if not found.
        """
        skill = self._skills.get(skill_id)
        if skill is None:
            return False

        # Determine outcome from experience
        success = getattr(experience, "success", None)
        if success is None and isinstance(experience, dict):
            success = experience.get("success", True)
        if success is None:
            success = True

        score = getattr(experience, "overall_score", None)
        if score is None and isinstance(experience, dict):
            score = experience.get("overall_score", None)
        if score is None:
            score = 1.0 if success else 0.0

        # Update rolling success rate
        old_count = skill.usage_count
        new_count = old_count + 1
        old_score = skill.success_rate * old_count
        skill.success_rate = (old_score + (1.0 if success else 0.0)) / new_count
        skill.usage_count = new_count
        skill.updated_at = datetime.now()

        # Log usage
        self._usage_log.setdefault(skill_id, []).append({
            "timestamp": datetime.now().isoformat(),
            "success": success,
            "score": float(score),
        })

        # Persist update to claw-mem
        if self._available:
            try:
                self._adapter.store({
                    "text": json.dumps(skill.to_dict()),
                    "memory_type": "procedural",
                    "metadata": {
                        "type": "skill",
                        "skill_id": skill.id,
                        "task_types": skill.task_types,
                        "success_rate": skill.success_rate,
                        "usage_count": skill.usage_count,
                    },
                })
            except Exception:
                pass

        return True

    def get_skill_stats(self, skill_id: str) -> Optional[SkillStats]:
        """Get detailed statistics for a skill.

        Args:
            skill_id: The skill ID.

        Returns:
            SkillStats or None if skill not found.
        """
        skill = self._skills.get(skill_id)
        if skill is None:
            return None

        usage_entries = self._usage_log.get(skill_id, [])
        avg_score = (
            sum(e["score"] for e in usage_entries) / len(usage_entries)
            if usage_entries else 0.0
        )
        last_used = None
        if usage_entries:
            last_ts = usage_entries[-1].get("timestamp", "")
            if last_ts:
                try:
                    last_used = datetime.fromisoformat(last_ts)
                except ValueError:
                    pass

        return SkillStats(
            skill_id=skill_id,
            usage_count=skill.usage_count,
            success_rate=skill.success_rate,
            last_used=last_used,
            average_score=avg_score,
        )

    def get_skill(self, skill_id: str) -> Optional[Skill]:
        """Get a skill by ID."""
        return self._skills.get(skill_id)

    def list_skills(self, task_type: Optional[str] = None) -> List[Skill]:
        """List all skills, optionally filtered by task type."""
        if task_type is None:
            return list(self._skills.values())
        return [s for s in self._skills.values() if task_type in s.task_types]

    def remove_skill(self, skill_id: str) -> bool:
        """Remove a skill. Returns True if removed."""
        if skill_id in self._skills:
            del self._skills[skill_id]
            self._usage_log.pop(skill_id, None)
            return True
        return False

    @property
    def skill_count(self) -> int:
        """Number of stored skills."""
        return len(self._skills)

    @property
    def is_connected(self) -> bool:
        """Whether claw-mem is available."""
        return self._available

    def get_statistics(self) -> Dict[str, Any]:
        """Get library statistics."""
        total_usage = sum(s.usage_count for s in self._skills.values())
        avg_success = (
            sum(s.success_rate for s in self._skills.values()) / len(self._skills)
            if self._skills else 0.0
        )
        top_skills = sorted(
            self._skills.values(), key=lambda s: s.usage_count, reverse=True
        )[:5]
        return {
            "total_skills": len(self._skills),
            "total_usage": total_usage,
            "avg_success_rate": avg_success,
            "memory_available": self._available,
            "top_skills": [s.name for s in top_skills],
        }

    def reset(self) -> None:
        """Clear all skills and usage data."""
        self._skills.clear()
        self._usage_log.clear()

    # ── Internal ────────────────────────────────────────────────────────────────

    def _init_memory(self) -> None:
        """Initialize claw-mem connection. Silent on failure."""
        try:
            from claw_mem import MemoryManager
            from claw_mem.adapters import AdapterRegistry

            manager = MemoryManager(workspace=self._workspace)
            self._adapter = AdapterRegistry.create_adapter(manager)
            self._available = True
        except (ImportError, Exception):
            self._available = False

    def _load_skills(self) -> None:
        """Load existing skills from claw-mem procedural memory."""
        if not self._available:
            return
        try:
            results = self._adapter.search({
                "query": "skill",
                "topK": 100,
                "memory_type": "procedural",
                "metadata": {"type": "skill"},
            })
            for item in (results if isinstance(results, list) else results.get("results", [])):
                text = item.get("text", item.get("content", ""))
                if text:
                    try:
                        skill_data = json.loads(text) if isinstance(text, str) else text
                        skill = Skill.from_dict(skill_data)
                        self._skills[skill.id] = skill
                    except (json.JSONDecodeError, KeyError):
                        pass
        except Exception:
            pass

    def _extract_keywords(self, text: str) -> Set[str]:
        """Extract meaningful keywords from text."""
        if not text:
            return set()
        words = re.findall(r"[a-zA-Z_]+", text.lower())
        return {w for w in words if w not in self._STOP_WORDS and len(w) > 2}
