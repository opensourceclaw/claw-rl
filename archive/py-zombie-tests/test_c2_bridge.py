"""Tests for claw_rl.consciousness.c2_bridge (C2Bridge)."""

import pytest
from claw_rl.consciousness.c2_bridge import C2Bridge, C2Signal


class TestC2Bridge:
    @pytest.fixture
    def bridge(self):
        return C2Bridge(base_learning_rate=0.01)

    def test_receive_high_confidence_signal(self, bridge):
        result = bridge.receive_signal(C2Signal(confidence=0.9))
        assert result["action"] == "normal"
        assert result["paused"] is False

    def test_receive_moderate_confidence_signal(self, bridge):
        result = bridge.receive_signal(C2Signal(confidence=0.5))
        assert result["action"] == "reduce_rate"
        assert result["learning_rate"] == 0.005  # 0.01 * 0.5

    def test_receive_low_confidence_signal(self, bridge):
        result = bridge.receive_signal(C2Signal(confidence=0.2))
        assert result["action"] == "pause"
        assert result["paused"] is True

    def test_receive_anomaly_signal(self, bridge):
        result = bridge.receive_signal(
            C2Signal(confidence=0.8, anomalies=["unexpected_behavior"])
        )
        assert result["action"] == "pause"

    def test_adjust_learning_rate(self, bridge):
        bridge.receive_signal(C2Signal(confidence=0.5))
        rate = bridge.adjust_learning_rate()
        assert rate == 0.005

    def test_adjust_with_new_base(self, bridge):
        bridge.adjust_learning_rate(0.02)
        bridge.receive_signal(C2Signal(confidence=0.5))
        rate = bridge.adjust_learning_rate()
        assert rate == 0.01  # 0.02 * 0.5

    def test_should_pause_false(self, bridge):
        bridge.receive_signal(C2Signal(confidence=0.9))
        pause, reason = bridge.should_pause_learning()
        assert pause is False

    def test_should_pause_true_low_confidence(self, bridge):
        bridge.receive_signal(C2Signal(confidence=0.1))
        pause, reason = bridge.should_pause_learning()
        assert pause is True

    def test_get_status(self, bridge):
        bridge.receive_signal(C2Signal(confidence=0.7, source="claw-cog"))
        status = bridge.get_status()
        assert status["signals_received"] == 1
        assert status["last_confidence"] == 0.7

    def test_reset(self, bridge):
        bridge.receive_signal(C2Signal(confidence=0.3))
        bridge.reset()
        status = bridge.get_status()
        assert status["signals_received"] == 0
        assert status["paused"] is False
