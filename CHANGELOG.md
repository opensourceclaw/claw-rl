# Changelog

All notable changes to claw-rl will be documented in this file.

## [3.0.0] - 2026-05-24

### Added

- **Self-Play RL Architecture**
  - `Proposer`: Task generation with curriculum learning and adaptive difficulty
  - `Solver`: Task execution with 3 strategies (direct, exploratory, pattern_match)
  - `Judge`: Process rewards with step-level evaluation and natural language feedback

- **SkillLibrary**
  - Store and retrieve skills via claw-mem Procedural Memory
  - 3-factor scoring (task_type=5pts, keyword=2pts, success_rate*5)
  - Rolling average success rate updates from experience
  - Graceful degradation to in-memory when claw-mem unavailable

- **SelfPlayRL Orchestrator**
  - Complete training loop: Proposer → Solver → Judge → Skill Update
  - Adaptive difficulty progression based on rolling success rate
  - 7 callback event hooks for monitoring and logging
  - Checkpoint save/load with JSON persistence
  - Early stopping based on success rate threshold

- **Episode Data Structure**
  - Full lifecycle capture: task → solution → evaluation → reward

- **Tests**
  - 109 unit + integration tests across all four phases
  - Test coverage > 85%

### Dependencies

- claw-mem >= v3.2.0
- claw-cog >= v3.1.0
