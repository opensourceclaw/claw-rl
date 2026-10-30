# 完成回执：claw-rl v6.7.0 发布 + DEPLOY + OPERATE

**Status**: complete
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-13
**Stage**: RELEASE → DEPLOY → OPERATE
**PipelineId**: pipeline-clawrl-v670（protocol v4.3 首批三连发之一）
**Task**: `inbox/inbox-release/task-release-rl-20260913.md`（Peter APPROVED 2026-09-13 21:04 + 前置 note `note-precondition-met-rl.md`，bump 复核 PASS）
**Project**: opensourceclaw/claw-rl（public）

---

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发布前置 | ✅ bump 聚焦复核 PASS 在档（`task-v670-bump-reverify2-result.md`，4/4） |
| 发前同步 | ✅ `a24e592..886484b main`；origin/main == HEAD == tag == `886484b` |
| 公共仓卫生核对 | ⚠️ **未通过（既有问题，非本轮引入）**：`git ls-files` 实测 **45 个 inbox/ 文件被跟踪**，且**同样存在于已发布的 v6.6.0 tag 中**。**更正**：本回执 2026-09-13 初版此格误写为"计数 = 0"（当时未复跑该命令即填表），2026-09-14 复核为 **45**，特此更正——发布动作本身未新增任何 inbox 跟踪文件。 |
| build | ✅ workflow `npm run build` 步骤 success |
| notes-first GH Release | ✅ https://github.com/opensourceclaw/claw-rl/releases/tag/v6.7.0（notes 源 `RELEASE_NOTES_v6.7.0.md`，先于 tag 推送创建） |
| tag v6.7.0 | ✅ remote → `886484b`（`git ls-remote --tags` 复核；== main tip） |
| workflow run 34761920153 | ✅ **success**（2026-09-13T14:11:01Z 起）：Set up → checkout → setup-node → npm ci → build → test → **publish** → 守卫 skip，全步骤 success |
| npm publish 实证 | ✅ log `npm notice 📦 @opensourceclaw/claw-rl@6.7.0` + `npm notice Publishing to https://npm.pkg.github.com with tag latest and restricted access` + **`+ @opensourceclaw/claw-rl@6.7.0`** |
| notes-first 守卫 | ✅ `release exists, skip`（预建 release 命中，未走 `--generate-notes` 分支） |
| body 核验 | ✅ bytes=2813 ／ 单 H1 ／ **CJK=0**（perl 精确断言）／ 含 `attributeMultiHop` |

## DEPLOY（registry 安装冒烟）

- 从 GitHub Packages 实装：`npm i @opensourceclaw/claw-rl@6.7.0` → **added 413 packages in 2m**，安装版本实测 **6.7.0**
- 跨仓依赖链闭环：包内 `"claw-graph": "npm:@opensourceclaw/claw-graph@^0.13.0"` → 实装 **claw-graph 0.13.0** ✓
- 新入口在位：`RetroAttribution.prototype.attributeMultiHop` = function（实例可用 ✓）；v6.6.0 单跳 `attribute()` 仍在
- 降级冒烟：无 graph 上下文调用 `attributeMultiHop(outcome, {runId})` → **records = 0，不 throw**（降级矩阵 D1-D8 纪律在发布物中成立）
- /tmp 冒烟目录已清理

## OPERATE

- registry 可见：`npm view @opensourceclaw/claw-rl@6.7.0 version` → **6.7.0**
- git 健康：origin/main == tag v6.7.0 == `886484b`
- 版本位一致：package.json 6.7.0（另三处版本位经 Edith 复核 4/4 PASS）

## 备注（Friday 留意）

1. **notes 二次编辑**：初版 notes 直接沿用了 commit message 的措辞（把 claw-graph 的 `traceRegressionPropagation` / `locateFirstDivergence` 写成本版能力），body 发布后我补入本仓真实入口名 **`attributeMultiHop`** 并厘清两者关系（本仓入口 → 消费 claw-graph 原语），已 `gh release edit` 同步并复核。属措辞精度修正，不含新事实。
2. **本机 registry 安装坑（对家族通用）**：`npm i --registry=https://npm.pkg.github.com`（全局强指）会因第三方依赖 `@earendil-works/pi-agent-core` 不在 GitHub Packages 而 404；`NODE_AUTH_TOKEN=$(gh auth token)` 会因该 token 无 `read:packages` 而 403。**正解：项目级 `.npmrc` 只写 scope 行 `@opensourceclaw:registry=https://npm.pkg.github.com`，auth 复用 `~/.npmrc`**（本回执路径实测可行）。
3. **本仓 CI 无跨仓文件依赖**：`grep -rn "claw-\*/" claw-rl/tests/` 无跨仓读文件断言（与 ctx/mem 本轮失败形成对照，见两仓中止回执）。

## 结论

claw-rl v6.7.0 发布链路完整（main/tag/Release/publish/registry/body/DEPLOY 冒烟 实证齐全），外部可见状态正确。

*Karen (ReleaseAgent) | 2026-09-13 — claw-rl v6.7.0 发布完成*
