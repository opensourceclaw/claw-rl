# Report: claw-rl v6.7.0 Acceptance — PASS

**Status**: passed / PASS
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-13
**PipelineId**: pipeline-clawrl-v670（滞后归因升级 → claw-graph v0.13 多跳）
**Project**: claw-rl
**被验收**: 工作区实现版（任务书未指定 commit；见偏差记录）
**事实源**: `docs/design/v6.7.0-attribution-upgrade-design.md` + design-review（5 裁决）；code-review APPROVED（`inbox/inbox-code-review/friday-v670-code-review-20260913.md`）；新增测试 `tests/ts/unit/feedback/retro_attribution_v670.test.ts`（27 条）
**验收方式**: 独立复跑 + 自写 harness（11 用例，跑完即删），不采信完成报告

---

## 结论：**PASS（5/5 项全部通过）**

---

## 逐项验收结果

### 1. npm ci + 全量回归 + 既有 577 零修改 ✅
- `NODE_AUTH_TOKEN=$(gh auth token) npm ci`：**成功**（exit 0；`.npmrc` 指向 `@opensourceclaw:registry=https://npm.pkg.github.com`，token 可用）→ **lock 可解析安装实证**
- 安装后 `claw-graph` 实装版本 = **0.13.0** ✓
- `npx vitest run`（npm ci 后复跑）：**604 passed / 604 / 67 files / 0 failed**（与基线一致）
- **既有 577 用例零修改**：`git status --porcelain tests/` 仅 `?? tests/ts/unit/feedback/retro_attribution_v670.test.ts`（新增），无任何 `M` ✓
- 新增测试文件实跑：**27/27 passed**

### 2. tsc ✅
`npx tsc --noEmit`：clean（exit 0，npm ci 前后各验一次）

### 3. 行为抽查（自写 harness 11 用例全过，覆盖 6 项）✅

| # | 抽查项 | 实测结果 |
|:-:|--------|---------|
| E1 | **多跳惩罚 = round3(0.1 × count × 0.5^depth)** | depth 1/2/3 逐值：**-0.1 / -0.05 / -0.025**（regressed=2, discount=0.5）；自定义 `discount=0.3` → depth2 = **-0.018**（-0.1×2×0.09，round3）✓ |
| E2 | **单跳退化与 v6.6.0 同值** | depth=1 链 → penalty **-0.1**（= v6.6.0 单跳公式 round3(-0.1×2×0.5)），upstreamNodeId 投影正确 ✓ |
| E3 | **批级 clamp 等比缩放 + warn 含 scale** | discount=1 强制超限：cap=0.2、3 项各 **-0.067**（等比缩放保链形：3 项等值）、`warn` 含 **`clamped`** 与 **`scale=`** ✓（舍入观察见下） |
| E4 | **suspicionScore 不改变 penalty** | 同 depth、不同 suspicion 的两图：penalty **完全相同**（-0.1），而 chainSummary 中 suspicionScore **确实不同** → 证实"只改截断选取、不进 reward"（R3 硬边界）✓ |
| E5 | **graph 缺失 / anchor 非法 / 链不可得 → 降级不阻塞** | graph 缺失 → `[]` + warn "no graph or anchor"（never throw）；anchor 非字符串(42)/缺失 → `[]`；start-not-found → 走 legacy 降级路径（records 带 `legacy-single-hop` mode + regressionBatchId）✓ |
| E6 | **P4：命名空间图 + 非 `run:` reference → 跳过精化 + warn "namespaced" + 不调 locateFirstDivergence** | 命名空间图上带 `referenceRunId` → warn 含 **"namespaced"** 且明确 "locateFirstDivergence is namespace-unaware"；**records 全部无 `firstDivergence` 标记**（精化未执行）✓；对照：非命名空间图同一调用**不报** namespaced ✓ |
| E7 | **同 regressionBatchId 重复 recordAll 整批拒收（L2）** | 首次 `recordAll` → 写入 n 条；同 batchId 再次 → 返回 **0**、`count()` 不变 ✓ |

### 4. 冻结面对照（任选 2 处）✅
- **derive2d / verify shaping**：`src/reward/` 改动**仅新增常量** `REGRESSION_BATCH_PENALTY_CAP_MULTIPLIER = 2`（+ 注释），`SignalDeriver.ts`/`verify-shaping.ts` **实现零改动**；v6.6.0 冻结测试实跑 **56 passed**（signal_deriver_2d + verify_shaping + signal_deriver）✓
- **`attribute()` 单跳输出**：`tests/ts/unit/feedback/retro_attribution.test.ts`（v6.6.0 用例）全绿；实现侧 `legacyFallback` 复用 `singleHopRecords`（注释"v6.6.0 逻辑逐字保留"）✓

### 5. 依赖面 ✅
- `package.json`：`"claw-graph": "npm:@opensourceclaw/claw-graph@^0.13.0"` ✓
- `package-lock.json`：`version: 0.13.0`，`resolved: https://npm.pkg.github.com/download/@opensourceclaw/claw-graph/0.13.0/b392d14751725b9d6846df19b40ecbaed4d1bbff`（**GitHub Packages 0.13.0 tarball**）✓
- `npm ci` 实测安装后 `node_modules/claw-graph/package.json` version = **0.13.0** ✓

---

## 偏差记录

| 偏差 | 状态 | 说明 |
|------|:----:|------|
| **v6.7.0 改动未 commit** | **RESOLVED（程序性）** | 工作区状态：`M package.json/lock`、`M src/feedback/{index,retro_attribution,retro_store}.ts`、`M src/reward/constants.ts`、`?? tests/.../retro_attribution_v670.test.ts`。任务书未指定 commit → 按工作区验收，功能面全通过。建议发布/归档前 commit（同 claw-mem v7.7.0 程序性建议） |
| **round3 舍入致 clamp 后 Σ 微超 cap** | **观察（非 FAIL）** | E3 实测：等比缩放后 3 项各 round3(-0.0667) = **-0.067** → Σ = **0.201**，超 cap(0.2) 约 0.5%。属 round3（3 位小数）设计精度的固有容差（最大超量 ≈ 项数×0.0005）；等比缩放保链形的设计目标达成。**若要严格 Σ ≤ cap**，建议缩放后对最大项做残差修正（`round3(cap - Σ其他)`）——当前 1e-3 量级不影响 reward 语义，不阻断验收 |
| npm ci 报告 15 vulnerabilities（7 moderate / 8 high） | 观察（非本次引入） | devDependencies 既有依赖树状况（vite/vitest 线等），与 v6.7.0 改动无关；建议纳入后续依赖 sweep 视野 |

无 FAILED 项。

---

## 必改清单

**无**（5/5 通过；2 条程序性/观察性建议见上）。
