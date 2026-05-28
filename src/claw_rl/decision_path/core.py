# Copyright 2026 Peter Cheng
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Decision path core data types: enums, dataclasses, and fundamental models."""

import json
import uuid
import logging
from datetime import datetime
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, field, asdict
from enum import Enum

logger = logging.getLogger(__name__)


class NodeType(Enum):
    """Node types in a decision path (OODA loop stages)."""
    OBSERVE = "observe"     # Observation stage
    ORIENT = "orient"       # Analysis stage
    DECIDE = "decide"       # Decision stage
    ACT = "act"             # Action stage
    LEARN = "learn"         # Learning stage


class PathStatus(Enum):
    """Status of a decision path."""
    ACTIVE = "active"       # Path is in progress
    COMPLETED = "completed" # Path completed successfully
    FAILED = "failed"       # Path failed


@dataclass
class FeedbackInfo:
    """Feedback information for a decision node."""
    feedback_type: str           # "positive", "negative", "correction"
    score: float                 # Score from -1.0 to 1.0
    hint: Optional[str] = None   # OPD hint for improvement
    source: str = "unknown"      # Source of feedback
    timestamp: Optional[datetime] = None

    def to_dict(self) -> Dict[str, Any]:
        result = {
            "feedback_type": self.feedback_type,
            "score": self.score,
            "source": self.source,
        }
        if self.hint:
            result["hint"] = self.hint
        if self.timestamp:
            result["timestamp"] = self.timestamp.isoformat()
        return result

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "FeedbackInfo":
        return cls(
            feedback_type=data["feedback_type"],
            score=data["score"],
            hint=data.get("hint"),
            source=data.get("source", "unknown"),
            timestamp=datetime.fromisoformat(data["timestamp"]) if data.get("timestamp") else None,
        )


@dataclass
class DecisionNode:
    """
    A single node in a decision path.

    Represents one step in the OODA (Observe-Orient-Decide-Act) loop
    or other decision-making process.

    Attributes:
        node_id: Unique identifier for this node
        timestamp: When this node was created
        node_type: Type of node (OODA loop stage)
        input_state: State before making the decision
        decision: The actual decision made
        output_state: State after making the decision
        feedback: Optional feedback received for this decision
        rule_id: Optional rule that was triggered
        strategy_id: Optional strategy that was used
        parent_node: ID of parent node (for branching)
        child_nodes: IDs of child nodes (for branching)
    """
    node_id: str
    timestamp: datetime
    node_type: NodeType

    # Decision information
    input_state: Dict[str, Any]
    decision: str
    output_state: Dict[str, Any]

    # Feedback
    feedback: Optional[FeedbackInfo] = None

    # Relationships
    rule_id: Optional[str] = None
    strategy_id: Optional[str] = None
    parent_node: Optional[str] = None
    child_nodes: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary representation."""
        data = {
            "node_id": self.node_id,
            "timestamp": self.timestamp.isoformat(),
            "node_type": self.node_type.value,
            "input_state": self.input_state,
            "decision": self.decision,
            "output_state": self.output_state,
            "rule_id": self.rule_id,
            "strategy_id": self.strategy_id,
            "parent_node": self.parent_node,
            "child_nodes": self.child_nodes,
        }
        if self.feedback:
            data["feedback"] = self.feedback.to_dict()
        return data

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "DecisionNode":
        """Create from dictionary representation."""
        return cls(
            node_id=data["node_id"],
            timestamp=datetime.fromisoformat(data["timestamp"]),
            node_type=NodeType(data["node_type"]),
            input_state=data["input_state"],
            decision=data["decision"],
            output_state=data["output_state"],
            feedback=FeedbackInfo.from_dict(data["feedback"]) if data.get("feedback") else None,
            rule_id=data.get("rule_id"),
            strategy_id=data.get("strategy_id"),
            parent_node=data.get("parent_node"),
            child_nodes=data.get("child_nodes", []),
        )


@dataclass
class DecisionPath:
    """
    A complete decision path from start to finish.

    Represents a sequence of decisions made by an AI agent,
    including all context, feedback, and metadata.

    Attributes:
        path_id: Unique identifier for this path
        start_time: When the path started
        end_time: When the path ended (None if still active)
        status: Current status of the path
        nodes: Sequence of decision nodes
        context: Context information for the path
        metadata: Additional metadata
    """
    path_id: str
    start_time: datetime
    end_time: Optional[datetime] = None
    status: PathStatus = PathStatus.ACTIVE

    # Path nodes
    nodes: List[DecisionNode] = field(default_factory=list)

    # Context
    context: Dict[str, Any] = field(default_factory=dict)
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary representation."""
        data = {
            "path_id": self.path_id,
            "start_time": self.start_time.isoformat(),
            "end_time": self.end_time.isoformat() if self.end_time else None,
            "status": self.status.value,
            "nodes": [node.to_dict() for node in self.nodes],
            "context": self.context,
            "metadata": self.metadata,
        }
        return data

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "DecisionPath":
        """Create from dictionary representation."""
        return cls(
            path_id=data["path_id"],
            start_time=datetime.fromisoformat(data["start_time"]),
            end_time=datetime.fromisoformat(data["end_time"]) if data.get("end_time") else None,
            status=PathStatus(data["status"]),
            nodes=[DecisionNode.from_dict(n) for n in data.get("nodes", [])],
            context=data.get("context", {}),
            metadata=data.get("metadata", {}),
        )

    def get_node_count(self) -> int:
        """Get total number of nodes in this path."""
        return len(self.nodes)

    def get_duration(self) -> Optional[float]:
        """Get duration of the path in seconds."""
        if self.end_time:
            return (self.end_time - self.start_time).total_seconds()
        return None

    def get_node_types(self) -> Dict[str, int]:
        """Get count of each node type."""
        counts: Dict[str, int] = {}
        for node in self.nodes:
            node_type = node.node_type.value
            counts[node_type] = counts.get(node_type, 0) + 1
        return counts


@dataclass
class PathSummary:
    """Summary information for a decision path."""
    path_id: str
    node_count: int
    duration_seconds: Optional[float]
    status: str
    node_types: Dict[str, int]
    has_feedback: bool
    rules_used: List[str]
    strategies_used: List[str]

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class PathPattern:
    """A pattern found in decision paths."""
    pattern_id: str
    pattern_type: str
    frequency: float
    nodes: List[str]
    description: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class PathStatistics:
    """Statistics for a collection of decision paths."""
    total_paths: int
    completed_paths: int
    failed_paths: int
    active_paths: int

    avg_node_count: float
    avg_duration_seconds: Optional[float]

    node_type_counts: Dict[str, int]
    success_rate: float

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class SimilarPath:
    """A path that is similar to a target path."""
    path: DecisionPath
    similarity_score: float

    def to_dict(self) -> Dict[str, Any]:
        return {
            "path_id": self.path.path_id,
            "similarity_score": self.similarity_score,
            "node_count": self.path.get_node_count(),
        }


@dataclass
class AnomalousPath:
    """A path detected as anomalous."""
    path: DecisionPath
    anomaly_type: str
    severity: float
    description: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "path_id": self.path.path_id,
            "anomaly_type": self.anomaly_type,
            "severity": self.severity,
            "description": self.description,
        }
