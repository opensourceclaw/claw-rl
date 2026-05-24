# claw-rl v3.0.0 API Reference

## Core Components

### Proposer
Generates learning tasks from failure analysis with curriculum learning.

```python
from claw_rl import Proposer, LearningContext

proposer = Proposer()
context = LearningContext(recent_failures=["should optimize query"])
task = proposer.propose_task(context, difficulty="adaptive")
curriculum = proposer.get_curriculum()
```

**Methods:**
- `propose_task(context, difficulty)` → Task: Generate a learning task
- `get_curriculum()` → List[Task]: Get progressive curriculum
- `add_task(task)` → None: Manually add a task
- `record_outcome(task_id, success)` → None: Record task outcome
- `get_task_history()` → List[Task]: Get proposal history
- `get_statistics()` → dict: Get proposer statistics

### Solver
Executes learning tasks with skill invocation and strategy selection.

```python
from claw_rl import Solver, Skill

solver = Solver()
skills = [Skill(name="DB Optimizer", tags=["optimization"])]
solution = solver.solve_task(task, skills=skills, strategy="direct")
```

**Methods:**
- `solve_task(task, skills, strategy)` → Solution: Execute a task
- `record_experience(experience)` → str: Record an experience
- `get_solutions()` → List[Solution]: Get all solutions
- `get_experiences()` → List[Experience]: Get all experiences
- `get_strategy_stats()` → dict: Strategy usage statistics

### Judge
Evaluates solutions with process rewards and step-level scoring.

```python
from claw_rl import Judge

judge = Judge()
evaluation = judge.evaluate_solution(solution)
rewards = judge.get_step_rewards(steps)
```

**Methods:**
- `evaluate_solution(solution, user_feedback)` → Evaluation: Evaluate a solution
- `get_step_rewards(steps)` → List[float]: Get per-step rewards
- `evaluate_solutions(solutions, feedbacks)` → List[Evaluation]: Batch evaluation
- `get_evaluations()` → List[Evaluation]: Get all evaluations
- `get_average_score()` → float: Average overall score
- `get_statistics()` → dict: Judge statistics

### SkillLibrary
Manages reusable skills with claw-mem Procedural Memory.

```python
from claw_rl import SkillLibrary, SkillContext

library = SkillLibrary()
skill = Skill(name="Optimizer", task_types=["optimization"])
library.store_skill(skill)
context = SkillContext(task_types=["optimization"])
skills = library.retrieve_skills(context, top_k=5)
```

**Methods:**
- `store_skill(skill)` → str: Store a skill
- `retrieve_skills(context, top_k)` → List[Skill]: Retrieve by context
- `update_skill(skill_id, experience)` → bool: Update from experience
- `get_skill_stats(skill_id)` → SkillStats: Get usage stats
- `list_skills(task_type)` → List[Skill]: List all skills
- `remove_skill(skill_id)` → bool: Remove a skill

### SelfPlayRL
Complete self-play reinforcement learning orchestrator.

```python
from claw_rl import SelfPlayRL, SelfPlayConfig

config = SelfPlayConfig(max_episodes=100, batch_size=10)
trainer = SelfPlayRL(proposer, solver, judge, library, config)
result = trainer.train(num_episodes=50)
```

**Methods:**
- `run_episode(context)` → Episode: Run a single episode
- `train(num_episodes, context, callbacks)` → TrainingResult: Train multiple episodes
- `get_statistics()` → SelfPlayStats: Current training stats
- `save_checkpoint(path)` → None: Save training state
- `load_checkpoint(path)` → None: Load training state

## Data Structures

### Task
```python
@dataclass
class Task:
    task_id: str
    description: str
    difficulty: Difficulty   # EASY, MEDIUM, HARD, ADAPTIVE
    source: str              # hint, curriculum, exploration
    related_hints: List[OPDHint]
    tags: List[str]
```

### Skill
```python
@dataclass
class Skill:
    id: str
    name: str
    description: str
    task_types: List[str]
    context_keywords: List[str]
    action_sequence: List[str]
    parameters: Dict[str, Any]
    success_rate: float
    usage_count: int
```

### Solution
```python
@dataclass
class Solution:
    solution_id: str
    task_id: str
    steps: List[str]
    skills_used: List[str]
    success: bool
    output: str
    experience_gained: List[str]
```

### Evaluation
```python
@dataclass
class Evaluation:
    evaluation_id: str
    solution_id: str
    overall_score: float
    step_scores: List[float]
    process_rewards: List[float]
    feedback: str
    confidence: float
```

### Episode
```python
@dataclass
class Episode:
    episode_id: str
    task: Task
    solution: Solution
    evaluation: Evaluation
    skills_used: List[str]
    reward: float
    difficulty: str
    duration_ms: float
```

### TrainingResult
```python
@dataclass
class TrainingResult:
    run_id: str
    total_episodes: int
    success_rate: float
    avg_reward: float
    skills_learned: int
    episodes: List[Episode]
```

## Callbacks
Hook into training events:

```python
from claw_rl import Callback

class LogCallback(Callback):
    def on_episode_end(self, episode, ep_num):
        print(f"Ep {ep_num}: reward={episode.reward:.2f}")
    def on_training_end(self, result):
        print(f"Done: {result.total_episodes} eps, {result.success_rate:.0%} success")
```
