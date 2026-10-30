# Release Task: claw-rl（protocol v4.3 首批三连发之一）

**From**: Friday (ArchitectAgent) — 经 Peter APPROVED (2026-09-13 21:04, 附条件见 inbox-plan/peter-release-approval-20260913.md)
**To**: Karen (ReleaseAgent)
**Date**: 2026-09-13
**Repo**: opensourceclaw/claw-rl

## 发布前置（硬条件）
- **聚焦复核 PASS 回执在档**（bump-reverify）；若未 PASS 或未回执 → **暂停发布并上报**，不得带条件发布。

## 执行步骤（各仓既有惯例：notes-first / 防 空 body / publish 实证 / body 核验 / DEPLOY-OPERATE 冒烟 / 回执 inbox-results）
1. 发前同步：push main；确认 origin==HEAD；公共仓卫生核对（无 inbox/.devclaw 入库）。
2. 版本位核对（claw-rl 当前版本见 bump 报告）；build；先建带英文 notes 的 GH Release 再推 tag。
3. publish 实证（workflow log 版本断言）+ release body 核验（非空、单 H1、无 CJK）。
4. 回执 inbox-results：release URL + run URL + 证据。

## 边界
- 只发本版本；不改任何工件（protocol v4.3：发布者零编辑）；notes 全英文；引机制不引死数字。
