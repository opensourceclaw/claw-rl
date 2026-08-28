# claw-rl

Self-Play Reinforcement Learning for OpenClaw.

[![Version](https://img.shields.io/badge/version-5.10.0-blue)](https://github.com/opensourceclaw/claw-rl)
[![Python](https://img.shields.io/badge/python-3.10+-green)](https://www.python.org/)

## Features

- **Three-Agent Architecture**: Proposer → Solver → Judge pipeline
- **Skill Library**: Store and retrieve reusable skills with claw-mem Procedural Memory
- **Self-Play RL**: Autonomous learning from experience with adaptive difficulty
- **Process Rewards**: Step-level evaluation for fine-grained feedback
- **Checkpoint Support**: Save and resume training state

## Quick Start

```python
from claw_rl import Proposer, Solver, Judge, SkillLibrary, SelfPlayRL

proposer = Proposer()
solver = Solver()
judge = Judge()
skill_library = SkillLibrary()

self_play = SelfPlayRL(proposer, solver, judge, skill_library)

result = self_play.train(num_episodes=100)
print(f"Episodes: {result.total_episodes}, "
      f"Success rate: {result.success_rate:.0%}, "
      f"Skills learned: {result.skills_learned}")
```

## Architecture

```
┌──────────────┐   ┌──────────────┐   ┌────────┐
│   Proposer   │ → │    Solver    │ → │ Judge  │
│ (Task Gen)   │   │(Skill Invoke)│   │(Eval)  │
└──────────────┘   └──────────────┘   └────────┘
       ↓                  ↓                ↓
┌──────────────────────────────────────────────┐
│              Skill Library                    │
│  - claw-mem Procedural Memory                │
│  - 3-factor scoring retrieval                │
│  - Rolling average updates                   │
└──────────────────────────────────────────────┘
```

## Installation

```bash
pip install claw-rl
```

For development:
```bash
git clone https://github.com/opensourceclaw/claw-rl.git
cd claw-rl
pip install -e ".[dev]"
```

## Training with Callbacks

```python
from claw_rl import Callback

class LogTraining(Callback):
    def on_episode_end(self, episode, ep_num):
        print(f"[{ep_num}] reward={episode.reward:.2f}")
    def on_training_end(self, result):
        print(f"Done: {result.total_episodes} episodes")

self_play.train(num_episodes=50, callbacks=[LogTraining()])
```

## Documentation

See [docs/api.md](docs/api.md) for full API reference.

## Testing

```bash
pytest
pytest --cov=src/claw_rl
```

## Dependencies

- Python >= 3.10
- claw-mem >= 3.2.0 (Procedural Memory)
- claw-cog >= 3.1.0 (Execution Layer)

## License

Apache-2.0
