"""C2Bridge — consciousness-to-learning bridge for claw-rl v4.0.

Processes C2 metacognitive signals from claw-cog to adjust
learning behavior: learning rate, pause/resume, and escalation.
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple
import logging
import time

logger = logging.getLogger(__name__)


@dataclass
class C2Signal:
    """C2 metacognitive signal from claw-cog governance.

    Attributes:
        confidence: C2 confidence score 0.0–1.0.
        anomalies: List of anomaly descriptions detected.
        timestamp: When the signal was generated.
        source: "claw-cog" or "internal".
    """

    confidence: float
    anomalies: List[str] = field(default_factory=list)
    timestamp: float = 0.0
    source: str = "claw-cog"


class C2Bridge:
    """Bridge between claw-cog C2 metacognitive layer and claw-rl learning.

    Processes C2 signals to adjust learning rate, pause/resume
    learning, and escalate anomalies to governance.

    Adjustment rules:
    - confidence >= 0.7 → normal learning
    - 0.3 <= confidence < 0.7 → reduce learning rate by 50%, log warning
    - confidence < 0.3 → pause learning, escalate to governance
    - anomaly detected → immediate pause, escalate

    Gracefully handles claw-cog not being installed (default confidence=0.7).

    Example:
        >>> bridge = C2Bridge()
        >>> signal = C2Signal(confidence=0.8, source="claw-cog")
        >>> bridge.receive_signal(signal)
        >>> bridge.adjust_learning_rate(0.8)
        >>> should_pause, reason = bridge.should_pause_learning(signal)
    """

    def __init__(self, base_learning_rate: float = 0.01):
        """Initialize the C2 bridge.

        Args:
            base_learning_rate: Default learning rate before C2 adjustment.
        """
        self.base_learning_rate = base_learning_rate
        self._current_learning_rate = base_learning_rate
        self._last_signal: Optional[C2Signal] = None
        self._paused: bool = False
        self._pause_reason: str = ""
        self._signal_count: int = 0
        self._anomaly_count: int = 0
        self._is_claw_cog_available: Optional[bool] = None

    def receive_signal(self, signal: C2Signal) -> Dict[str, Any]:
        """Process a C2 signal and return adjustment decisions.

        Args:
            signal: The C2Signal to process.

        Returns:
            Dict with action, learning_rate, paused, and reason.
        """
        if signal.timestamp == 0.0:
            signal.timestamp = time.time()

        self._last_signal = signal
        self._signal_count += 1

        if signal.anomalies:
            self._anomaly_count += len(signal.anomalies)

        # Determine action based on confidence
        if signal.anomalies:
            self._paused = True
            self._pause_reason = (
                f"Anomalies detected: {', '.join(signal.anomalies[:3])}"
            )
            logger.warning(f"C2Bridge: learning paused — {self._pause_reason}")
            return {
                "action": "pause",
                "learning_rate": self._current_learning_rate,
                "paused": True,
                "reason": self._pause_reason,
            }

        if signal.confidence >= 0.7:
            self._paused = False
            self._pause_reason = ""
            self._current_learning_rate = self.base_learning_rate
            logger.debug(f"C2Bridge: normal learning (confidence={signal.confidence:.2f})")
            return {
                "action": "normal",
                "learning_rate": self._current_learning_rate,
                "paused": False,
            }

        elif 0.3 <= signal.confidence < 0.7:
            self._paused = False
            self._current_learning_rate = self.base_learning_rate * 0.5
            logger.warning(
                f"C2Bridge: reduced learning rate to {self._current_learning_rate} "
                f"(confidence={signal.confidence:.2f})"
            )
            return {
                "action": "reduce_rate",
                "learning_rate": self._current_learning_rate,
                "paused": False,
                "reason": "Moderate confidence — learning rate reduced",
            }

        else:  # confidence < 0.3
            self._paused = True
            self._pause_reason = (
                f"Low C2 confidence ({signal.confidence:.2f}) — escalate"
            )
            logger.warning(f"C2Bridge: learning paused — {self._pause_reason}")
            return {
                "action": "pause",
                "learning_rate": self._current_learning_rate,
                "paused": True,
                "reason": self._pause_reason,
            }

    def adjust_learning_rate(self, base_rate: Optional[float] = None) -> float:
        """Adjust learning rate based on last C2 signal.

        If no signal received, returns the base rate unchanged.

        Args:
            base_rate: Optional new base rate (updates stored base).

        Returns:
            Current adjusted learning rate.
        """
        if base_rate is not None:
            self.base_learning_rate = base_rate

        if self._last_signal is None:
            self._current_learning_rate = self.base_learning_rate
            return self._current_learning_rate

        # Re-apply adjustment from last signal
        self.receive_signal(self._last_signal)
        return self._current_learning_rate

    def should_pause_learning(
        self, signal: Optional[C2Signal] = None
    ) -> Tuple[bool, str]:
        """Should learning be paused?

        Args:
            signal: Optional new signal to process first.

        Returns:
            Tuple of (should_pause: bool, reason: str).
        """
        if signal:
            self.receive_signal(signal)

        if not self._is_claw_cog_available:
            self._is_claw_cog_available = self._check_claw_cog()
            if not self._is_claw_cog_available:
                # Default: assume confidence=0.7 when unavailable
                return False, "claw-cog unavailable, default allow"

        return self._paused, self._pause_reason

    def get_status(self) -> Dict[str, Any]:
        """Get bridge status information.

        Returns:
            Dict with bridge status details.
        """
        return {
            "base_learning_rate": self.base_learning_rate,
            "current_learning_rate": self._current_learning_rate,
            "paused": self._paused,
            "pause_reason": self._pause_reason,
            "signals_received": self._signal_count,
            "anomalies_detected": self._anomaly_count,
            "last_confidence": (
                self._last_signal.confidence
                if self._last_signal else None
            ),
            "claw_cog_available": (
                self._is_claw_cog_available
                if self._is_claw_cog_available is not None
                else self._check_claw_cog()
            ),
        }

    def reset(self) -> None:
        """Reset bridge state."""
        self._current_learning_rate = self.base_learning_rate
        self._paused = False
        self._pause_reason = ""
        self._signal_count = 0
        self._anomaly_count = 0
        self._last_signal = None

    def _check_claw_cog(self) -> bool:
        """Check if claw-cog is importable."""
        try:
            import claw_cog  # noqa: F401
            return True
        except ImportError:
            return False
