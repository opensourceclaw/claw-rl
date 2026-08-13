"""Integration test for claw-rl v4.0 learning pipeline."""

import pytest
from claw_rl.learning.prm import ProcessRewardModel
from claw_rl.learning.online import OnlineLearner, Experience
from claw_rl.consciousness.c2_bridge import C2Bridge, C2Signal


class TestV400LearningPipeline:
    """Full pipeline: C2Bridge → ProcessRewardModel → OnlineLearner"""

    def test_complete_pipeline(self):
        # Setup
        bridge = C2Bridge(base_learning_rate=0.01)
        prm = ProcessRewardModel()
        learner = OnlineLearner(capacity=100)

        # Step 1: C2 check
        signal = C2Signal(confidence=0.85, source="claw-cog")
        bridge.receive_signal(signal)
        should_pause, _ = bridge.should_pause_learning()
        assert should_pause is False

        # Step 2: Process reward
        steps = [
            "Parse and validate the input data",
            "Analyze the computational requirements",
            "Run the query with proper error handling",
        ]
        traj = prm.evaluate_trajectory(steps)
        assert traj.aggregate_score > 0.5

        # Step 3: Online learning
        for i, step_score in enumerate(traj.scores):
            exp = Experience(
                state={"step": i, "content": step_score.content},
                action="process",
                reward=step_score.score,
                importance=step_score.confidence,
            )
            learner.update(exp)

        stats = learner.get_stats()
        assert stats["updates_performed"] == 3

    def test_pipeline_with_pause(self):
        bridge = C2Bridge()
        prm = ProcessRewardModel()
        learner = OnlineLearner(capacity=100)

        # C2 signal with low confidence → pause
        signal = C2Signal(confidence=0.1, source="claw-cog")
        bridge.receive_signal(signal)
        should_pause, _ = bridge.should_pause_learning()
        assert should_pause is True

        # Still can process (pause means don't learn, not don't evaluate)
        traj = prm.evaluate_trajectory(["test step"])
        assert traj.aggregate_score > 0.0

    def test_anomaly_pause_and_recovery(self):
        bridge = C2Bridge()

        # Anomaly → pause
        bridge.receive_signal(C2Signal(confidence=0.5, anomalies=["erratic_behavior"]))
        pause, _ = bridge.should_pause_learning()
        assert pause is True

        # Recovery signal
        bridge.receive_signal(C2Signal(confidence=0.9))
        pause, _ = bridge.should_pause_learning()
        assert pause is False
