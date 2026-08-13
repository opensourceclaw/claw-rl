"""Tests for claw_rl.solver (Solver, Solution, Skill, Experience)."""
import pytest
from claw_rl import Solver, Solution, Skill, Experience, Task


class TestSkill:
    def test_default_creation(self):
        s = Skill()
        assert len(s.skill_id) > 0
        assert s.success_count == 0
        assert s.total_count == 0

    def test_success_rate_zero_uses(self):
        s = Skill()
        assert s.success_rate == 0.0

    def test_success_rate(self):
        s = Skill(success_count=7, total_count=10)
        assert s.success_rate == pytest.approx(0.7)


class TestSolution:
    def test_default_creation(self):
        s = Solution()
        assert len(s.solution_id) > 0
        assert s.steps == []
        assert not s.success


class TestExperience:
    def test_default_creation(self):
        e = Experience()
        assert len(e.experience_id) > 0
        assert e.outcome == "success"

    def test_to_dict(self):
        e = Experience(task_id="t1", outcome="failure", lessons=["learned"])
        d = e.to_dict()
        assert d["task_id"] == "t1"
        assert d["outcome"] == "failure"


class TestSolver:
    @pytest.fixture
    def solver(self):
        return Solver()

    def test_solve_task_direct(self, solver):
        task = Task(description="Fix a timeout bug")
        solution = solver.solve_task(task, strategy="direct")
        assert solution is not None
        assert solution.success
        assert len(solution.steps) > 0
        assert solution.task_id == task.task_id

    def test_solve_task_with_skills(self, solver):
        skills = [
            Skill(name="Optimizer", description="Optimize slow code", tags=["optimization"]),
            Skill(name="Debugger", description="Find and fix bugs", tags=["debugging"]),
        ]
        task = Task(description="Optimize the slow database query")
        solution = solver.solve_task(task, skills=skills)
        assert solution is not None
        assert len(solution.skills_used) > 0

    def test_solve_task_exploratory(self, solver):
        task = Task(description="Improve error handling")
        solution = solver.solve_task(task, strategy="exploratory")
        assert solution is not None

    def test_record_experience(self, solver):
        exp = Experience(task_id="t1", outcome="success")
        eid = solver.record_experience(exp)
        assert eid == exp.experience_id
        assert len(solver.get_experiences()) == 1

    def test_get_solutions(self, solver):
        solver.solve_task(Task(description="task 1"))
        solver.solve_task(Task(description="task 2"))
        assert len(solver.get_solutions()) == 2

    def test_get_strategy_stats(self, solver):
        solver.solve_task(Task(description="a"), strategy="direct")
        solver.solve_task(Task(description="b"), strategy="exploratory")
        stats = solver.get_strategy_stats()
        assert stats["direct"] == 1
        assert stats["exploratory"] == 1

    def test_get_statistics(self, solver):
        stats = solver.get_statistics()
        assert "total_solutions" in stats
        assert "strategies" in stats

    def test_reset(self, solver):
        solver.solve_task(Task(description="test"))
        solver.reset()
        assert len(solver.get_solutions()) == 0
        assert solver.get_strategy_stats()["direct"] == 0

    def test_skill_relevance_scoring(self, solver):
        skills = [
            Skill(name="Optimizer", tags=["optimization"]),
            Skill(name="Formatter", tags=["formatting"]),
        ]
        relevant = solver._find_relevant_skills("optimize the database query", skills)
        assert len(relevant) == 2
        assert relevant[0].name == "Optimizer"
