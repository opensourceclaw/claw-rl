# Task: claw-rl v6.0.0 TypeScript Migration

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-07-31
**Priority**: High
**Version**: v6.0.0 (upgrading from v5.15.0)

---

## 背景

claw-rl 目前是部分 TypeScript 实现，仍有 Python 代码残留（skill scripts 和 test suite）。需要完成 TypeScript 迁移并实现 Capability Layer，以符合 OpenClaw 三阶段改造策略。

**参考文档**: `~/workspace/osprojects/claw-rl/docs/roadmaps/typescript-migration-plan-v6.0.0.md`

---

## 开发范围

### Phase 1: TypeScript Migration (10 天)

#### 1.1 Skill Scripts Migration (4 天)

**任务 1.1.1**: Port `skill/scripts/get_rules.py` to TypeScript
- **位置**: `src/skill/getRules.ts`
- **依赖**: File system, JSON parsing
- **测试**: Unit tests for rule extraction

**任务 1.1.2**: Port `skill/scripts/collect_feedback.py` to TypeScript
- **位置**: `src/skill/collectFeedback.ts`
- **依赖**: Memory retrieval, feedback processing
- **测试**: Unit tests for feedback collection

**任务 1.1.3**: Port `skill/scripts/daemon.py` to TypeScript
- **位置**: `src/daemon/index.ts`
- **依赖**: Process management, event handling
- **测试**: Integration tests for daemon lifecycle

**任务 1.1.4**: Port `skill/scripts/status.py` to TypeScript
- **位置**: `src/skill/status.ts`
- **依赖**: Status reporting, metrics
- **测试**: Unit tests for status reporting

---

#### 1.2 Test Suite Migration (6 天)

**任务 1.2.1**: Migrate core RL tests
- **目标**: 101 Python test files → Vitest TypeScript tests
- **覆盖率**: Maintain 80%+ coverage

**任务 1.2.2**: Migrate integration tests
- **目标**: Daemon lifecycle tests → Vitest integration tests
- **覆盖**: End-to-end scenarios

**任务 1.2.3**: Migrate performance tests
- **目标**: Benchmark tests → Vitest benchmark tests
- **覆盖**: Performance regression detection

---

### Phase 2: Capability Layer Implementation (6 天)

#### 2.1 Define ISearchCapability (2 天)

**任务 2.1.1**: Design Capability Interface
- **位置**: `src/capabilities/ISearchCapability.ts`
- **方法**: index, query, search, suggest
- **类型**: SearchResult, QueryOptions, IndexOptions

**任务 2.1.2**: Define Supporting Types
- **位置**: `src/capabilities/types/SearchTypes.ts`
- **类型**: Document, Index, Query, Result

---

#### 2.2 Implement ClawSearchCapability (3 天)

**任务 2.2.1**: Implement Core Search Logic
- **位置**: `src/implementations/ClawSearchCapability.ts`
- **功能**: Indexing, querying, ranking
- **依赖**: claw-mem for storage

**任务 2.2.2**: Implement Index Management
- **功能**: Create, update, delete indices
- **功能**: Index optimization
- **测试**: Unit tests for index operations

**任务 2.2.3**: Implement Query Processing
- **功能**: Query parsing, filtering, ranking
- **功能**: Suggest/autocomplete
- **测试**: Unit tests for query processing

---

#### 2.3 Configure Plugin System (1 天)

**任务 2.3.1**: Update Plugin Configuration
- **位置**: `claw_rl_plugin/index.ts`
- **导出**: ClawSearchCapability

**任务 2.3.2**: Update DevClaw Integration
- **位置**: Integration tests
- **配置**: Capability injection

---

### Phase 3: Python Removal (2 天)

#### 3.1 Remove Python Files (1 天)

**任务 3.1.1**: Delete Python Skill Scripts
- **文件**: `skill/scripts/*.py`
- **备份**: Archive to `archive/`

**任务 3.1.2**: Delete Python Test Files
- **文件**: `tests/*.py`
- **备份**: Archive to `archive/`

---

#### 3.2 Remove Python Configurations (0.5 天)

**任务 3.2.1**: Delete Python Configuration
- **文件**: `pyproject.toml`, `requirements.txt`
- **备份**: Archive to `archive/`

**任务 3.2.2**: Update Build Scripts
- **移除**: Python build steps
- **更新**: CI/CD pipeline

---

#### 3.3 Clean Python Caches (0.5 天)

**任务 3.3.1**: Remove Python Cache Directories
- **目录**: `venv/`, `.mypy_cache/`, `.pytest_cache/`, `.ruff_cache/`

**任务 3.3.2**: Update .gitignore
- **添加**: Python cache patterns
- **移除**: TypeScript cache patterns

---

## 版本更新

更新 `package.json` 版本: `5.15.0` → `6.0.0`

---

## ⚠️ 重要提醒

- ❌ **不要创建 GitHub Release**
- ✅ 只需提交代码到本地分支
- ✅ 保持与现有 TypeScript 代码风格一致
- ✅ 添加 JSDoc 注释
- ✅ 维持 80%+ 测试覆盖率

---

## 验收标准

- [ ] Phase 1: 所有 Python 代码迁移到 TypeScript
- [ ] Phase 2: ISearchCapability 实现完成
- [ ] Phase 2: 所有 101 个测试迁移到 Vitest
- [ ] Phase 3: 所有 Python 文件和配置已删除
- [ ] [ ] npm run build 通过
- [ ] npm test 全部通过
- [ ] 80%+ 代码覆盖率
- [ ] 无 Python 文件（除了 node_modules）
- [ ] CHANGELOG.md 添加条目
- [ ] git status clean

---

## 输出文档

完成后请在 `inbox/inbox-results/` 创建回复文档，包含：
- 完成状态
- 实现细节
- 测试结果
- 发现的问题（如有）

---

## 项目位置

`~/workspace/osprojects/claw-rl/`

---

## 时间线

- **Phase 1**: 10 天
- **Phase 2**: 6 天
- **Phase 3**: 2 天
- **总计**: 18 天 (3.6 周)

---

## 相关文档

- `~/workspace/osprojects/project-matrix/docs/architecture/openclaw-three-phase-transformation-plan.md`
- `~/workspace/osprojects/project-matrix/docs/architecture/claw-rl-claw-cog-typescript-migration-plan.md`
- `~/workspace/osprojects/claw-rl/docs/roadmaps/typescript-migration-plan-v6.0.0.md`