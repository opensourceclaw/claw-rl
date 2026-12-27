---
name: claw-rl
description: OpenClaw-RL self-improvement core system. Automatically extracts learning signals from user conversations, implementing Binary RL evaluation learning and OPD instruction learning, with pre-session memory injection and pre-flight checklists.

metadata: {"clawdbot":{"emoji":"🧠","requires":{"bins":["bash"]},"primaryEnv":"CLAWRL_ENABLED"}}
---

# claw-rl - OpenClaw Self-Improvement Core System

Self-improvement capabilities implemented based on the OpenClaw-RL paper, letting Friday learn from every conversation.

---

## 🚀 Quick Start

### Enable claw-rl

```bash
# Set the environment variable to enable
export CLAWRL_ENABLED=1

# Or add it to the OpenClaw config
clawrl.enabled: true
```

---

## 🔧 Core Features

### 1. Pre-Session Memory Injection

Automatically inject relevant memories before each session:
- 📜 Friday Constitution core principles
- 📁 Working directory configuration
- 📚 Relevant learning entries

```bash
# Manually trigger memory injection
node {baseDir}/scripts/memory_retrieval.sh auto file
```

### 2. Pre-Flight Checklist

Enforce pre-checks before specific operations:
- File operations → Check directory assignments
- Skill usage → Check whether the skill exists
- External operations → Check authorization

```bash
# File operation pre-check
node {baseDir}/scripts/pre_flight_check.sh file_write <path>
```

### 3. Binary RL (Evaluation Signal Learning)

Automatically infer satisfaction from user feedback:
- Satisfied (+1): "thanks", "great", follow-up questions
- Dissatisfied (-1): "wrong", "incorrect", "should"
- Neutral (0): no clear signal

```bash
# Evaluate user feedback
node {baseDir}/scripts/prm_judge.sh rule "thanks, great" "created the file"
```

### 4. OPD (Instruction Signal Learning)

Extract improvement directions from user corrections:
- "should X" → "X before the operation"
- "don't Y" → "avoid Y"
- "X first, then Y" → "order: X first, then Y"

```bash
# Extract a Hint
node {baseDir}/scripts/hint_extractor.sh extract "should check the file first"
```

### 5. Background Training Loop

Periodically process learning signals and update memory:
- Check for new reward records
- Check for new Hint records
- Accumulated negative rewards trigger learning

```bash
# Background monitoring (every 5 minutes)
node {baseDir}/scripts/training_loop.sh daemon 300
```

---

## 📋 Usage Examples

### Example 1: File Operation Scenario

```
User: Help me create a file

[Automatic system injection]
📜 Friday Constitution - Core Principles
  ### 2️⃣ File Operations
  - /Users/liantian/workspace/ → Everyday projects
  - ~/.openclaw/workspace/ → System configuration

Friday: Sure, what type of file is this?
- If it's an everyday project document → /Users/liantian/workspace/
- If it's OpenClaw configuration → ~/.openclaw/workspace/
```

### Example 2: Learning After a User Correction

```
1. Friday creates a file in the wrong directory
2. User: Wrong, it should go in ~/.openclaw/workspace/

3. Learning is triggered automatically:
   - PRM Judge: reward = -1
   - OPD Hint: "Confirm the directory is ~/.openclaw/workspace/ before the operation"
   - Recorded to the reward file
   - Accumulated negative rewards trigger learning entry generation

4. Before the next session:
   - Automatically inject relevant learning entries
   - Prevent repeating the mistake
```

---

## 📊 Workflow

```
User input → Friday generates reply → User reply (next-state)
                                    ↓
                    ┌───────────────┴───────────┐
                    ↓                           ↓
           ┌──────────────┐           ┌──────────────┐
           │  Binary RL   │           │     OPD      │
           │ (eval signal)│           │(instr signal)│
           │              │           │              │
           │ PRM Judge    │           │ Hint Extract │
           │ → r∈{+1,-1,0}│           │ → text hint  │
           └──────┬───────┘           └──────┬───────┘
                  ↓                          ↓
           ┌──────────────┐          ┌──────────────┐
           │Reward record │          │Augmt context │
           │ .rewards/    │          │ .hints/      │
           └──────┬───────┘          └──────┬───────┘
                  ↓                          ↓
                  └───────────┬─────────────┘
                              ↓
                     ┌──────────────┐
                     │Memory update │
                     │ .learnings/  │
                     └──────────────┘
```

---

## 🛠️ Script Reference

| Script | Function | Usage |
|------|------|------|
| `memory_retrieval.sh` | Memory retrieval injection | `auto <scenario>` |
| `pre_flight_check.sh` | Pre-flight checklist | `file_write <path>` |
| `prm_judge.sh` | PRM reward judgment | `rule <reply> <action>` |
| `reward_collector.sh` | Reward collection | `summary / check` |
| `hint_extractor.sh` | Hint extraction | `extract <feedback>` |
| `training_loop.sh` | Training loop | `run / daemon` |

---

## 📝 Configuration Options

| Option | Default | Description |
|--------|-------|------|
| `clawrl.enabled` | false | Whether to enable claw-rl |
| `clawrl.memory_inject` | true | Memory injection before session |
| `clawrl.pre_flight_check` | true | Pre-flight checklist |
| `clawrl.binary_rl` | true | Binary RL learning |
| `clawrl.opd` | true | OPD instruction learning |
| `clawrl.training_interval` | 300 | Training loop interval (seconds) |

---

## 📈 Results Comparison

| Scenario | Without claw-rl | With claw-rl enabled |
|------|-----------|-------------|
| Wrong file directory | May repeat the mistake | Auto-injects rules + learns updates |
| Forgetting existing skills | Cannot track | Skill list force-injected |
| User corrections | Logged after the fact | Auto-extracts hints + reward updates |
| Implicit feedback | Cannot recognize | PRM auto-judges satisfied/dissatisfied |

---

## 🔍 Debug Commands

```bash
# View today's reward statistics
node {baseDir}/scripts/reward_collector.sh summary

# Check learning trigger conditions
node {baseDir}/scripts/reward_collector.sh check

# Inject hints into context
node {baseDir}/scripts/hint_extractor.sh inject

# Generate training report
node {baseDir}/scripts/training_loop.sh report

# Run comprehensive tests
node {baseDir}/scripts/test_all.sh
```

---

## 📚 Related Documents

- [Phase 1 Design Document](MEMORY_ENHANCEMENT.md)
- [Phase 2 Design Document](PHASE2_DESIGN.md)
- [Friday Constitution](FRIDAY_CONSTITUTION.md)
- [OpenClaw-RL Paper](https://arxiv.org/abs/2603.10165)

---

**Version:** 1.0  
**Created:** 2026-03-17  
**Authors:** Friday + Peter
