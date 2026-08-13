"""Tests for claw_rl.judge (Judge, Step, Evaluation)."""
import pytest
from claw_rl import Judge, Step, Evaluation, Solution


class TestStep:
    def test_default_creation(self):
        s = Step()
        assert len(s.step_id) > 0
        assert s.success


class TestEvaluation:
    def test_default_creation(self):
        e = Evaluation()
        assert e.overall_score == 0.0
        assert e.confidence == 0.5

    def test_to_dict(self):
        e = Evaluation(overall_score=0.8, confidence=0.9)
        d = e.to_dict()
        assert d["overall_score"] == 0.8


class TestJudge:
    @pytest.fixture
    def judge(self):
        return Judge()

    def test_evaluate_solution_success(self, judge):
        solution = Solution(
            solution_id="s1",
            steps=["Read the file", "Analyze errors", "Fix bugs"],
            success=True,
        )
        evaluation = judge.evaluate_solution(solution)
        assert evaluation is not None
        assert evaluation.overall_score == 1.0
        assert len(evaluation.step_scores) == 3

    def test_evaluate_solution_failure(self, judge):
        solution = Solution(
            solution_id="s2",
            steps=["Attempted fix"],
            success=False,
            error="syntax error",
        )
        evaluation = judge.evaluate_solution(solution)
        assert evaluation.overall_score == -1.0

    def test_evaluate_with_user_feedback(self, judge):
        solution = Solution(success=True, steps=["Did a great job", "Fixed everything"])
        evaluation = judge.evaluate_solution(solution, user_feedback="great job!")
        assert evaluation.overall_score == 1.0  # positive feedback detected
        assert evaluation.confidence >= 0.5

    def test_get_step_rewards(self, judge):
        steps = [
            Step(description="Read file", action_type="tool_call", success=True),
            Step(description="Analyze", action_type="reasoning", success=True),
            Step(description="Fix", action_type="correction", success=True),
        ]
        rewards = judge.get_step_rewards(steps)
        assert len(rewards) == 3
        assert all(isinstance(r, float) for r in rewards)

    def test_get_step_rewards_failed_step(self, judge):
        steps = [Step(description="Broken", action_type="tool_call", success=False)]
        rewards = judge.get_step_rewards(steps)
        assert rewards[0] == 0.0

    def test_evaluate_solutions_batch(self, judge):
        solutions = [Solution(success=True), Solution(success=False)]
        evaluations = judge.evaluate_solutions(solutions)
        assert len(evaluations) == 2
        assert evaluations[0].overall_score == 1.0
        assert evaluations[1].overall_score == -1.0

    def test_get_evaluations(self, judge):
        judge.evaluate_solution(Solution(success=True))
        judge.evaluate_solution(Solution(success=True))
        assert len(judge.get_evaluations()) == 2

    def test_get_average_score(self, judge):
        judge.evaluate_solution(Solution(success=True))
        judge.evaluate_solution(Solution(success=False))
        assert judge.get_average_score() == 0.0

    def test_get_statistics(self, judge):
        judge.evaluate_solution(Solution(success=True))
        stats = judge.get_statistics()
        assert stats["evaluations_count"] == 1

    def test_reset(self, judge):
        judge.evaluate_solution(Solution(success=True))
        judge.reset()
        assert len(judge.get_evaluations()) == 0

    def test_negative_feedback_detection(self, judge):
        solution = Solution(success=True)
        evaluation = judge.evaluate_solution(solution, user_feedback="incorrect, should fix this")
        assert evaluation.overall_score == -1.0
