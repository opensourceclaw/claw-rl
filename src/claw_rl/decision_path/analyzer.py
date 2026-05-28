# Copyright 2026 Peter Cheng
#
# Licensed under the Apache License, Version 2.0 (the "License");
# ... (see core.py for full license text)

"""Decision path analyzer: pattern detection, statistics, similarity, anomaly detection."""

import uuid
import logging
from typing import List, Dict, Optional

from .core import (
    NodeType,
    PathStatus,
    DecisionPath,
    PathPattern,
    PathStatistics,
    SimilarPath,
    AnomalousPath,
)

logger = logging.getLogger(__name__)


class DecisionPathAnalyzer:
    """
    Analyzes decision paths for patterns, statistics, and anomalies.

    Provides capabilities to:
    - Identify common decision patterns
    - Calculate statistics across multiple paths
    - Find similar paths to a given path
    - Detect anomalous behavior
    """

    def analyze_patterns(
        self,
        paths: List[DecisionPath]
    ) -> List[PathPattern]:
        """
        Analyze paths to find common patterns.

        Args:
            paths: List of paths to analyze

        Returns:
            List of identified patterns
        """
        patterns = []

        if not paths:
            return patterns

        # Analyze node type sequences
        type_sequences: Dict[str, int] = {}
        for path in paths:
            sequence = "-".join(n.node_type.value for n in path.nodes)
            type_sequences[sequence] = type_sequences.get(sequence, 0) + 1

        # Find common sequences
        for sequence, count in type_sequences.items():
            if count >= 2:
                node_list = sequence.split("-")
                patterns.append(PathPattern(
                    pattern_id=str(uuid.uuid4()),
                    pattern_type="node_sequence",
                    frequency=count / len(paths),
                    nodes=node_list,
                    description=f"Sequence {sequence} appears in {count} paths",
                ))

        # Analyze rule usage patterns
        rule_usage: Dict[str, int] = {}
        for path in paths:
            for node in path.nodes:
                if node.rule_id:
                    rule_usage[node.rule_id] = rule_usage.get(node.rule_id, 0) + 1

        for rule_id, count in rule_usage.items():
            if count >= 2:
                patterns.append(PathPattern(
                    pattern_id=str(uuid.uuid4()),
                    pattern_type="rule_usage",
                    frequency=count / len(paths),
                    nodes=[rule_id],
                    description=f"Rule {rule_id} used in {count} paths",
                ))

        return patterns

    def calculate_statistics(
        self,
        paths: List[DecisionPath]
    ) -> PathStatistics:
        """
        Calculate statistics for a collection of paths.

        Args:
            paths: List of paths to analyze

        Returns:
            Statistics object
        """
        if not paths:
            return PathStatistics(
                total_paths=0,
                completed_paths=0,
                failed_paths=0,
                active_paths=0,
                avg_node_count=0.0,
                avg_duration_seconds=None,
                node_type_counts={},
                success_rate=0.0,
            )

        completed = sum(1 for p in paths if p.status == PathStatus.COMPLETED)
        failed = sum(1 for p in paths if p.status == PathStatus.FAILED)
        active = sum(1 for p in paths if p.status == PathStatus.ACTIVE)

        node_counts = [p.get_node_count() for p in paths]
        avg_node_count = sum(node_counts) / len(node_counts)

        durations = [p.get_duration() for p in paths if p.get_duration() is not None]
        avg_duration = sum(durations) / len(durations) if durations else None

        # Count node types
        node_type_counts: Dict[str, int] = {}
        for path in paths:
            for node_type, count in path.get_node_types().items():
                node_type_counts[node_type] = node_type_counts.get(node_type, 0) + count

        success_rate = completed / (completed + failed) if (completed + failed) > 0 else 0.0

        return PathStatistics(
            total_paths=len(paths),
            completed_paths=completed,
            failed_paths=failed,
            active_paths=active,
            avg_node_count=avg_node_count,
            avg_duration_seconds=avg_duration,
            node_type_counts=node_type_counts,
            success_rate=success_rate,
        )

    def find_similar_paths(
        self,
        target_path: DecisionPath,
        all_paths: List[DecisionPath],
        threshold: float = 0.8
    ) -> List[SimilarPath]:
        """
        Find paths similar to a target path.

        Args:
            target_path: The path to find similar paths to
            all_paths: List of all available paths
            threshold: Minimum similarity score (0.0 - 1.0)

        Returns:
            List of similar paths with similarity scores
        """
        similar_paths = []

        for path in all_paths:
            if path.path_id == target_path.path_id:
                continue

            similarity = self._calculate_similarity(target_path, path)

            if similarity >= threshold:
                similar_paths.append(SimilarPath(
                    path=path,
                    similarity_score=similarity,
                ))

        # Sort by similarity descending
        similar_paths.sort(key=lambda x: x.similarity_score, reverse=True)

        return similar_paths

    def _calculate_similarity(
        self,
        path1: DecisionPath,
        path2: DecisionPath
    ) -> float:
        """
        Calculate similarity between two paths.

        Uses multiple factors:
        - Node type sequence similarity
        - Rule usage overlap
        - Strategy usage overlap
        - Node count similarity
        """
        scores = []

        # Node type sequence similarity (Jaccard)
        types1 = set(n.node_type.value for n in path1.nodes)
        types2 = set(n.node_type.value for n in path2.nodes)
        if types1 or types2:
            jaccard = len(types1 & types2) / len(types1 | types2)
            scores.append(jaccard)

        # Rule usage similarity
        rules1 = set(n.rule_id for n in path1.nodes if n.rule_id)
        rules2 = set(n.rule_id for n in path2.nodes if n.rule_id)
        if rules1 or rules2:
            rule_sim = len(rules1 & rules2) / len(rules1 | rules2) if rules1 | rules2 else 0
            scores.append(rule_sim)

        # Strategy usage similarity
        strategies1 = set(n.strategy_id for n in path1.nodes if n.strategy_id)
        strategies2 = set(n.strategy_id for n in path2.nodes if n.strategy_id)
        if strategies1 or strategies2:
            strat_sim = len(strategies1 & strategies2) / len(strategies1 | strategies2) if strategies1 | strategies2 else 0
            scores.append(strat_sim)

        # Node count similarity (inverse of relative difference)
        count1 = len(path1.nodes)
        count2 = len(path2.nodes)
        if count1 > 0 and count2 > 0:
            count_sim = 1.0 - abs(count1 - count2) / max(count1, count2)
            scores.append(count_sim)

        return sum(scores) / len(scores) if scores else 0.0

    def detect_anomalies(
        self,
        paths: List[DecisionPath]
    ) -> List[AnomalousPath]:
        """
        Detect anomalous paths in a collection.

        Args:
            paths: List of paths to analyze

        Returns:
            List of detected anomalies
        """
        anomalies = []

        if len(paths) < 3:
            return anomalies

        stats = self.calculate_statistics(paths)

        for path in paths:
            # Check for unusually long paths
            if stats.avg_node_count > 0:
                node_ratio = path.get_node_count() / stats.avg_node_count
                if node_ratio > 3.0:
                    anomalies.append(AnomalousPath(
                        path=path,
                        anomaly_type="unusually_long",
                        severity=min(1.0, (node_ratio - 3.0) / 3.0),
                        description=f"Path has {path.get_node_count()} nodes, "
                                   f"average is {stats.avg_node_count:.1f}",
                    ))

            # Check for failed paths in otherwise successful contexts
            if path.status == PathStatus.FAILED and stats.success_rate > 0.8:
                # Check if this was likely to succeed
                if path.get_node_count() < stats.avg_node_count * 0.5:
                    anomalies.append(AnomalousPath(
                        path=path,
                        anomaly_type="premature_failure",
                        severity=0.7,
                        description="Path failed earlier than expected",
                    ))

            # Check for paths with no decisions (only observe/orient)
            node_types = path.get_node_types()
            if node_types.get("decide", 0) == 0 and node_types.get("act", 0) == 0:
                if path.get_node_count() > 3:
                    anomalies.append(AnomalousPath(
                        path=path,
                        anomaly_type="no_action",
                        severity=0.5,
                        description="Path has no decide or act nodes",
                    ))

        # Sort by severity descending
        anomalies.sort(key=lambda x: x.severity, reverse=True)

        return anomalies
