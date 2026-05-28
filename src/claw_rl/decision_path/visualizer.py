# Copyright 2026 Peter Cheng
#
# Licensed under the Apache License, Version 2.0 (the "License");
# ... (see core.py for full license text)

"""Decision path visualizer: exports paths to JSON, Graph, Mermaid formats."""

import json
import logging
from dataclasses import asdict
from typing import Dict, Union

from .core import (
    NodeType,
    DecisionPath,
    PathSummary,
)

logger = logging.getLogger(__name__)


class DecisionPathVisualizer:
    """
    Visualizes decision paths in various formats.

    Supports exporting paths to:
    - JSON: Full data representation
    - Graph: Node-edge structure for visualization libraries
    - Mermaid: Markdown-based diagram syntax
    """

    def to_json(
        self,
        path: DecisionPath,
        include_feedback: bool = True,
        include_state: bool = False
    ) -> str:
        """
        Export path to JSON format.

        Args:
            path: The path to export
            include_feedback: Include feedback information
            include_state: Include full state information

        Returns:
            JSON string representation
        """
        data = path.to_dict()

        if not include_feedback:
            for node in data.get("nodes", []):
                node.pop("feedback", None)

        if not include_state:
            for node in data.get("nodes", []):
                node.pop("input_state", None)
                node.pop("output_state", None)

        return json.dumps(data, indent=2)

    def to_graph(
        self,
        path: DecisionPath,
        format: str = "dict"
    ) -> Union[Dict, str]:
        """
        Export path as graph structure.

        Args:
            path: The path to export
            format: Output format ("dict", "mermaid", "dot")

        Returns:
            Graph representation in requested format
        """
        if format == "dict":
            return self._to_dict_graph(path)
        elif format == "mermaid":
            return self.to_mermaid(path)
        elif format == "dot":
            return self._to_dot(path)
        else:
            raise ValueError(f"Unknown format: {format}")

    def _to_dict_graph(self, path: DecisionPath) -> Dict:
        """Convert path to dictionary graph representation."""
        nodes = []
        edges = []

        for node in path.nodes:
            node_data = {
                "id": node.node_id,
                "type": node.node_type.value,
                "decision": node.decision,
                "timestamp": node.timestamp.isoformat(),
            }
            if node.rule_id:
                node_data["rule_id"] = node.rule_id
            if node.strategy_id:
                node_data["strategy_id"] = node.strategy_id
            nodes.append(node_data)

            # Add edges
            for child_id in node.child_nodes:
                edges.append({
                    "from": node.node_id,
                    "to": child_id,
                })

        return {
            "path_id": path.path_id,
            "nodes": nodes,
            "edges": edges,
            "metadata": path.metadata,
        }

    def _to_dot(self, path: DecisionPath) -> str:
        """Export path as DOT (Graphviz) format."""
        lines = [
            f'digraph {path.path_id} {{',
            '  rankdir=TB;',
            '  node [shape=box];',
        ]

        # Add nodes
        for node in path.nodes:
            label = f"{node.node_type.value}\\n{node.decision[:30]}..."
            lines.append(f'  {node.node_id} [label="{label}"];')

        # Add edges
        for node in path.nodes:
            for child_id in node.child_nodes:
                lines.append(f"  {node.node_id} -> {child_id};")

        lines.append("}")
        return "\n".join(lines)

    def to_mermaid(
        self,
        path: DecisionPath,
        direction: str = "TD"
    ) -> str:
        """
        Export path as Mermaid diagram.

        Args:
            path: The path to export
            direction: Graph direction ("TD" top-down, "LR" left-right)

        Returns:
            Mermaid diagram string
        """
        valid_directions = {"TD", "LR", "BT", "RL"}
        if direction not in valid_directions:
            direction = "TD"

        lines = [
            f"flowchart {direction}",
        ]

        # Add nodes
        for node in path.nodes:
            # Escape special characters in decision text
            decision_text = node.decision.replace('"', "'").replace('\n', ' ')
            if len(decision_text) > 50:
                decision_text = decision_text[:50] + "..."

            # Use different shapes for different node types
            shape = {
                NodeType.OBSERVE: f'("{decision_text}")',
                NodeType.ORIENT: f'["{decision_text}"]',
                NodeType.DECIDE: f'[("{decision_text}")]',
                NodeType.ACT: f'{{"{decision_text}"}}',
                NodeType.LEARN: f'[""{decision_text}""]',
            }.get(node.node_type, f'["{decision_text}"]')

            lines.append(f"    {node.node_id} {shape}")

        # Add edges
        for node in path.nodes:
            for child_id in node.child_nodes:
                lines.append(f"    {node.node_id} --> {child_id}")

        return "\n".join(lines)

    def summarize(self, path: DecisionPath) -> PathSummary:
        """
        Generate a summary of a path.

        Args:
            path: The path to summarize

        Returns:
            Path summary
        """
        rules_used = []
        strategies_used = []
        has_feedback = False

        for node in path.nodes:
            if node.rule_id and node.rule_id not in rules_used:
                rules_used.append(node.rule_id)
            if node.strategy_id and node.strategy_id not in strategies_used:
                strategies_used.append(node.strategy_id)
            if node.feedback:
                has_feedback = True

        return PathSummary(
            path_id=path.path_id,
            node_count=path.get_node_count(),
            duration_seconds=path.get_duration(),
            status=path.status.value,
            node_types=path.get_node_types(),
            has_feedback=has_feedback,
            rules_used=rules_used,
            strategies_used=strategies_used,
        )
