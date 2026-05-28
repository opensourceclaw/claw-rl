# Copyright 2026 Peter Cheng
#
# Licensed under the Apache License, Version 2.0 (the "License");
# ... (see core.py for full license text)

"""Decision path tracker: manages path lifecycle (start, add nodes, complete)."""

import json
import uuid
import logging
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any, Optional

from .core import (
    NodeType,
    PathStatus,
    FeedbackInfo,
    DecisionNode,
    DecisionPath,
)

logger = logging.getLogger(__name__)


class DecisionPathTracker:
    """
    Tracks decision paths for AI agent decision-making.

    This class manages the lifecycle of decision paths, including:
    - Starting new paths
    - Adding nodes to paths
    - Completing paths
    - Querying path history

    Attributes:
        storage_path: Base path for storing path data
        active_paths: Currently active paths
    """

    def __init__(
        self,
        storage_path: Optional[Path] = None,
        auto_save: bool = True
    ):
        """
        Initialize the path tracker.

        Args:
            storage_path: Base directory for storing path data
            auto_save: Whether to automatically save paths
        """
        self._storage_path = storage_path
        self._auto_save = auto_save
        self._active_paths: Dict[str, DecisionPath] = {}

        if storage_path and auto_save:
            self._ensure_storage_dirs()

    def _ensure_storage_dirs(self) -> None:
        """Create storage directories if they don't exist."""
        if self._storage_path:
            (self._storage_path / "active").mkdir(parents=True, exist_ok=True)
            (self._storage_path / "completed").mkdir(parents=True, exist_ok=True)
            (self._storage_path / "failed").mkdir(parents=True, exist_ok=True)

    def start_path(
        self,
        context: Dict[str, Any],
        metadata: Optional[Dict[str, Any]] = None,
        path_id: Optional[str] = None
    ) -> str:
        """
        Start a new decision path.

        Args:
            context: Initial context for the path
            metadata: Optional metadata for the path
            path_id: Optional custom path ID (generated if not provided)

        Returns:
            The path ID of the new path
        """
        path_id = path_id or str(uuid.uuid4())
        now = datetime.now()

        path = DecisionPath(
            path_id=path_id,
            start_time=now,
            status=PathStatus.ACTIVE,
            context=context,
            metadata=metadata or {},
        )

        self._active_paths[path_id] = path

        if self._storage_path and self._auto_save:
            self._save_path(path, "active")

        logger.info(f"Started decision path: {path_id}")
        return path_id

    def add_node(
        self,
        path_id: str,
        node_type: NodeType,
        input_state: Dict[str, Any],
        decision: str,
        output_state: Dict[str, Any],
        rule_id: Optional[str] = None,
        strategy_id: Optional[str] = None,
        feedback: Optional[FeedbackInfo] = None,
        parent_node_id: Optional[str] = None
    ) -> str:
        """
        Add a node to an existing path.

        Args:
            path_id: ID of the path to add the node to
            node_type: Type of the node
            input_state: State before the decision
            decision: The decision made
            output_state: State after the decision
            rule_id: Optional rule that was triggered
            strategy_id: Optional strategy that was used
            feedback: Optional feedback for this decision
            parent_node_id: Optional parent node ID

        Returns:
            The node ID of the added node

        Raises:
            KeyError: If path_id is not found
        """
        if path_id not in self._active_paths:
            raise KeyError(f"Path not found: {path_id}")

        path = self._active_paths[path_id]

        # Get the last node as implicit parent if not specified
        if parent_node_id is None and path.nodes:
            parent_node_id = path.nodes[-1].node_id

        node_id = str(uuid.uuid4())
        node = DecisionNode(
            node_id=node_id,
            timestamp=datetime.now(),
            node_type=node_type,
            input_state=input_state,
            decision=decision,
            output_state=output_state,
            rule_id=rule_id,
            strategy_id=strategy_id,
            feedback=feedback,
            parent_node=parent_node_id,
            child_nodes=[],
        )

        # Update parent's child_nodes
        if parent_node_id:
            for n in path.nodes:
                if n.node_id == parent_node_id:
                    n.child_nodes.append(node_id)
                    break

        path.nodes.append(node)

        if self._storage_path and self._auto_save:
            self._save_path(path, "active")

        logger.debug(f"Added node {node_id} to path {path_id}")
        return node_id

    def complete_path(
        self,
        path_id: str,
        success: bool = True
    ) -> DecisionPath:
        """
        Complete a decision path.

        Args:
            path_id: ID of the path to complete
            success: Whether the path was successful

        Returns:
            The completed path

        Raises:
            KeyError: If path_id is not found
        """
        if path_id not in self._active_paths:
            raise KeyError(f"Path not found: {path_id}")

        path = self._active_paths[path_id]
        path.end_time = datetime.now()
        path.status = PathStatus.COMPLETED if success else PathStatus.FAILED

        # Move to appropriate directory
        if self._storage_path and self._auto_save:
            status_dir = "completed" if success else "failed"
            self._save_path(path, status_dir)

        logger.info(f"Completed decision path: {path_id} (success={success})")
        return path

    def get_path(self, path_id: str) -> Optional[DecisionPath]:
        """
        Get a path by ID.

        Args:
            path_id: ID of the path to retrieve

        Returns:
            The path if found, None otherwise
        """
        return self._active_paths.get(path_id)

    def get_active_paths(self) -> List[DecisionPath]:
        """
        Get all active paths.

        Returns:
            List of active paths
        """
        return list(self._active_paths.values())

    def get_completed_paths(
        self,
        since: Optional[datetime] = None
    ) -> List[DecisionPath]:
        """
        Get completed paths from storage.

        Args:
            since: Only return paths completed after this time

        Returns:
            List of completed paths
        """
        paths = []
        if not self._storage_path:
            return paths

        completed_dir = self._storage_path / "completed"
        if not completed_dir.exists():
            return paths

        for date_dir in completed_dir.iterdir():
            if date_dir.is_dir():
                for path_file in date_dir.glob("*.json"):
                    try:
                        with open(path_file) as f:
                            data = json.load(f)
                        path = DecisionPath.from_dict(data)
                        if since is None or (path.end_time and path.end_time > since):
                            paths.append(path)
                    except Exception as e:
                        logger.warning(f"Failed to load path from {path_file}: {e}")

        return paths

    def _save_path(self, path: DecisionPath, status: str) -> None:
        """Save a path to storage."""
        if not self._storage_path:
            return

        status_dir = self._storage_path / status
        if status == "active":
            path_file = status_dir / f"{path.path_id}.json"
        else:
            # Save in date-based directory for completed/failed
            date_dir = status_dir / path.start_time.strftime("%Y-%m-%d")
            date_dir.mkdir(parents=True, exist_ok=True)
            path_file = date_dir / f"{path.path_id}.json"

        with open(path_file, "w") as f:
            json.dump(path.to_dict(), f, indent=2)
