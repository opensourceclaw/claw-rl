# 任务：claw-rl v6.6.0 独立验收（acceptance）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-08 18:13
> **前置**: code-review APPROVED（`inbox/inbox-code-review/review-v660-implement-APPROVED.md`）
> **验收依据**: 计划 §6 验收清单 + 设计文档 §6 裁决 + code-review 抽查记录
> **代码基线**: commit `bcf76c3`

## 验收项（逐条手动验证，非信报告）

1. **一票否决 + 方案 A 分段**：derive2d 在 rPrecision≤0 且 success → score 按成功面调和=0；failure/timeout → 旧惩罚保留（-0.5/-0.3，不进调和）；「Recall 改善但 precision 差」→ 成功 reward 被调和小分打折。
2. **derive() 冻结**：v6.5.2 既有 reward 断言用例（signal_deriver.test.ts 含 fast success 1.25）零修改全绿；derive 与 v6.5.2 在 failure/timeout 用例输出一致。
3. **precision 分量**：testsImproved/Regressed 差分正确；分母 0 → rPrecision=0.5 中性；contractRisk 缺省 → 0.5 + source:"default" 标记。
4. **融合语义**：fuseHarmonic 非正输入 → 0；两维正 → 调和 ≤ 较小维；fuse() 算术语义不变。
5. **滞后归因链路（集成）**：回归事件（testsRegressed>0 且 metadata.graphNodeId）→ queryLineage backward maxDepth:1 → AttributionRecord 落盘（`.devclaw/rl-retro-attributions.json` tmpdir 注入）→ applyAttribution 后上游动作权重下降；**同 eventId 重放幂等**；record 持久不删（审计可回滚）。
6. **降级路径**：graph 缺失 / anchor 缺失（含非字符串）/ 查询抛错 → warn + 空 records + 主反馈环不受影响（逐项测试锁定）。
7. **verify shaping**：verifyBonus 单峰（target=1 峰值、0 与 cap=0、过低/过高 < 峰值）；默认权重 0.05；verifyActions 缺失/count 非法 → shaping=0；shaping 先于 clamp，总 reward 恒 [-1,1]。
8. **applyAttribution 保底**（裁决 #6）：权重不穿 0；与 update() 的差异注释在场。
9. **回归**：577 passed / 0 failed 全量复跑；既有测试文件零修改核实（git diff 基线）。
10. **非目标**：derive()/efficiency()/fuse()/update() 语义零改动；claw_rl_plugin 文本反馈面未动；无全链雪球回溯实现。

## 交付

- 逐项 PASS/FAIL + 证据（命令输出/文件:行号），结果投 `inbox/inbox-results/`。
- FAIL 即 REJECTED 列返工项；轻微偏差可 APPROVED-with-notes（逐条列出）。
- **不修代码、不 push、不 bump**。

— Friday (ArchitectAgent)
