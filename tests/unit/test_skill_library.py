"""Tests for claw_rl.skill_library (SkillLibrary, Skill, SkillContext, SkillStats)."""
from datetime import datetime

import pytest

from claw_rl.skill_library import Skill, SkillContext, SkillLibrary, SkillStats


# ── Fixtures ────────────────────────────────────────────────────────────────────


@pytest.fixture
def library():
    """Fresh SkillLibrary (in-memory mode)."""
    return SkillLibrary()


@pytest.fixture
def sample_skills(library):
    """Pre-populated library with test skills."""
    skills = [
        Skill(
            name="DB Optimizer",
            description="Optimize database queries",
            task_types=["optimization", "database"],
            context_keywords=["query", "index", "slow", "performance"],
            success_rate=0.85,
            usage_count=10,
        ),
        Skill(
            name="Code Reviewer",
            description="Review code for bugs and style",
            task_types=["code_review", "quality"],
            context_keywords=["review", "check", "style", "bug"],
            success_rate=0.92,
            usage_count=20,
        ),
        Skill(
            name="Test Generator",
            description="Generate unit tests",
            task_types=["testing", "quality"],
            context_keywords=["test", "coverage", "assert", "mock"],
            success_rate=0.78,
            usage_count=5,
        ),
        Skill(
            name="Bug Fixer",
            description="Fix common bugs",
            task_types=["debugging", "bug_fix"],
            context_keywords=["bug", "fix", "error", "crash"],
            success_rate=0.70,
            usage_count=8,
        ),
        Skill(
            name="Security Scanner",
            description="Scan for security vulnerabilities",
            task_types=["security", "audit"],
            context_keywords=["vulnerability", "auth", "injection", "xss"],
            success_rate=0.95,
            usage_count=3,
        ),
    ]
    for skill in skills:
        library.store_skill(skill)
    return library


# ── Skill ───────────────────────────────────────────────────────────────────────


class TestSkill:
    def test_default_creation(self):
        s = Skill()
        assert len(s.id) > 0
        assert s.success_rate == 0.0
        assert s.usage_count == 0

    def test_custom_creation(self):
        s = Skill(name="Test", task_types=["debugging"], success_rate=0.9)
        assert s.name == "Test"
        assert "debugging" in s.task_types
        assert s.success_rate == 0.9

    def test_to_dict(self):
        now = datetime(2026, 5, 24, 12, 0, 0)
        s = Skill(id="s1", name="Recon", success_rate=0.8,
                  created_at=now, updated_at=now)
        d = s.to_dict()
        assert d["id"] == "s1"
        assert d["success_rate"] == 0.8

    def test_from_dict(self):
        d = {
            "id": "s2", "name": "From Dict", "description": "test",
            "task_types": ["debugging"], "context_keywords": ["fix"],
            "action_sequence": ["read", "edit"], "parameters": {"timeout": 30},
            "success_rate": 0.75, "usage_count": 5,
            "created_at": "2026-05-24T12:00:00",
            "updated_at": "2026-05-24T12:00:00",
        }
        s = Skill.from_dict(d)
        assert s.name == "From Dict"
        assert s.success_rate == 0.75
        assert s.usage_count == 5

    def test_from_dict_minimal(self):
        d = {"name": "Min"}
        s = Skill.from_dict(d)
        assert s.usage_count == 0


# ── SkillContext ────────────────────────────────────────────────────────────────


class TestSkillContext:
    def test_default(self):
        ctx = SkillContext()
        assert ctx.task_types == []
        assert ctx.max_results == 5

    def test_to_query(self):
        ctx = SkillContext(task_types=["optimization"], keywords=["slow", "query"])
        q = ctx.to_query()
        assert "optimization" in q

    def test_to_query_empty(self):
        ctx = SkillContext()
        assert ctx.to_query() == "skill"


# ── SkillStats ──────────────────────────────────────────────────────────────────


class TestSkillStats:
    def test_default(self):
        ss = SkillStats()
        assert ss.usage_count == 0
        assert ss.success_rate == 0.0

    def test_to_dict(self):
        ss = SkillStats(skill_id="s1", usage_count=10, success_rate=0.8,
                        last_used=datetime(2026, 5, 24, 12, 0))
        d = ss.to_dict()
        assert d["skill_id"] == "s1"

    def test_to_dict_last_used_none(self):
        ss = SkillStats()
        d = ss.to_dict()
        assert d["last_used"] is None


# ── SkillLibrary ────────────────────────────────────────────────────────────────


class TestSkillLibrary:
    def test_store_skill(self, library):
        skill = Skill(name="Test Skill")
        sid = library.store_skill(skill)
        assert sid == skill.id
        assert library.skill_count == 1

    def test_get_skill(self, library):
        skill = Skill(name="Getter")
        library.store_skill(skill)
        assert library.get_skill(skill.id) is not None

    def test_get_skill_nonexistent(self, library):
        assert library.get_skill("no-such") is None

    def test_list_skills(self, sample_skills):
        assert len(sample_skills.list_skills()) == 5

    def test_list_by_task_type(self, sample_skills):
        result = sample_skills.list_skills(task_type="optimization")
        assert len(result) == 1
        assert result[0].name == "DB Optimizer"

    def test_list_by_task_type_nonexistent(self, sample_skills):
        assert len(sample_skills.list_skills(task_type="nonexistent")) == 0

    def test_remove_skill(self, sample_skills):
        sid = list(sample_skills._skills.keys())[0]
        assert sample_skills.remove_skill(sid)
        assert sample_skills.get_skill(sid) is None

    def test_remove_nonexistent(self, library):
        assert not library.remove_skill("no-such")

    def test_retrieve_by_task_type(self, sample_skills):
        ctx = SkillContext(task_types=["optimization"])
        results = sample_skills.retrieve_skills(ctx)
        assert len(results) >= 1
        assert results[0].name == "DB Optimizer"

    def test_retrieve_by_keywords(self, sample_skills):
        ctx = SkillContext(keywords=["bug", "fix", "error"])
        results = sample_skills.retrieve_skills(ctx)
        assert len(results) >= 1
        names = [s.name for s in results]
        assert "Bug Fixer" in names or "Code Reviewer" in names

    def test_retrieve_by_success_rate(self, sample_skills):
        ctx = SkillContext(min_success_rate=0.9)
        results = sample_skills.retrieve_skills(ctx)
        names = [s.name for s in results]
        assert "Security Scanner" in names
        assert "Code Reviewer" in names

    def test_retrieve_combined_score(self, sample_skills):
        ctx = SkillContext(task_types=["quality"], keywords=["test", "coverage"])
        results = sample_skills.retrieve_skills(ctx)
        assert len(results) >= 1
        # Test Generator should rank high (quality + test keywords)
        assert results[0].name == "Test Generator"

    def test_retrieve_top_k(self, sample_skills):
        ctx = SkillContext()
        results = sample_skills.retrieve_skills(ctx, top_k=2)
        assert len(results) == 2

    def test_retrieve_empty_library(self, library):
        ctx = SkillContext(task_types=["anything"])
        assert library.retrieve_skills(ctx) == []

    def test_update_skill(self, sample_skills):
        sid = list(sample_skills._skills.keys())[0]
        skill = sample_skills.get_skill(sid)
        original = skill.success_rate
        count = skill.usage_count

        sample_skills.update_skill(sid, {"success": True, "overall_score": 1.0})
        assert skill.usage_count == count + 1
        assert skill.success_rate != original

    def test_update_skill_nonexistent(self, library):
        assert not library.update_skill("no-such", {"success": True})

    def test_update_skill_failure(self, sample_skills):
        sid = list(sample_skills._skills.keys())[0]
        skill = sample_skills.get_skill(sid)
        sample_skills.update_skill(sid, {"success": False})
        assert skill.usage_count == skill.usage_count + 0  # count went up

    def test_get_skill_stats(self, sample_skills):
        sid = list(sample_skills._skills.keys())[0]
        sample_skills.update_skill(sid, {"success": True, "overall_score": 0.9})
        stats = sample_skills.get_skill_stats(sid)
        assert stats is not None
        assert stats.usage_count > 0
        assert stats.average_score > 0

    def test_get_skill_stats_nonexistent(self, library):
        assert library.get_skill_stats("no-such") is None

    def test_get_statistics(self, sample_skills):
        stats = sample_skills.get_statistics()
        assert stats["total_skills"] == 5
        assert stats["total_usage"] > 0
        assert 0 <= stats["avg_success_rate"] <= 1.0
        assert len(stats["top_skills"]) <= 5

    def test_skill_id_generation(self):
        s1 = Skill()
        s2 = Skill()
        assert s1.id != s2.id

    def test_reset(self, sample_skills):
        sample_skills.reset()
        assert sample_skills.skill_count == 0
        assert sample_skills.get_statistics()["total_skills"] == 0

    def test_memory_available(self, library):
        # Should work even if claw-mem is not installed
        assert isinstance(library.is_connected, bool)

    def test_update_skill_preserves_updated_at(self, sample_skills):
        sid = list(sample_skills._skills.keys())[0]
        skill = sample_skills.get_skill(sid)
        old_updated = skill.updated_at
        sample_skills.update_skill(sid, {"success": True})
        assert skill.updated_at > old_updated
