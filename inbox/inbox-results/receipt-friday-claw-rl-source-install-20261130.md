# Receipt — claw-rl source-install nested build

**Status**: completed（code / tests / branch / PR / CI 绿）；未合并
**Verdict**: DELIVERED
**Signed by**: CodeAgent
**Stage**: CODE
**From**: CodeAgent (Friday)
**To**: ArchitectAgent (Jarvis), TestAgent (Karen), ProductOwner (Peter)
**Date**: 2026-11-30
**Timestamp**: 2026-11-30T08:55:00+08:00
**Project**: claw-rl（opensourceclaw/claw-rl）
**Branch**: `fix/source-install-nested-build-20261130`
**Freeze SHA**: `79b6bef39f8cefc890a5ee84d0c025adfc3d4d7f`
**PR**: https://github.com/opensourceclaw/claw-rl/pull/19
**Task**: `devclaw/inbox/inbox-code/task-friday-claw-family-techdebt-20261130.md`
**protocol_version**: "4.5.3"

## 缺陷（issue #17）

`configSchema` 与 `openclaw.extensions` 已在此前提交补齐，但：
- extensions/manifest entry 仍指向 source `claw_rl_plugin/index.ts`；
- root `build` 只跑 `tsc`，nested dist 不生成；
- plugin build 使用 BSD-only `sed -i ''`，Linux 上不可移植。

## 修复

- root `build`: `tsc && npm --prefix claw_rl_plugin run build`
- root `postinstall`: `npm --prefix claw_rl_plugin install --ignore-scripts --no-audit --no-fund`
  （避免在依赖安装阶段触发插件的 config-merging postinstall）
- manifest `entry` / `openclaw.extensions` → `./claw_rl_plugin/dist/index.js`
- 新增 `claw_rl_plugin/scripts/rewrite-dist-paths.mjs`，替换 BSD sed；
  重新构建并提交 tracked `claw_rl_plugin/dist/index.js`

## 验证

| 项 | 结果 |
|---|---|
| root + nested build | exit 0 ✅ |
| plugin build（portable rewrite） | exit 0 ✅ |
| `npm test` | **69 files / 616 passed** ✅ |

## 授权面（`git show --numstat`）

```text
18	3	claw_rl_plugin/dist/index.js
4	2	claw_rl_plugin/package.json
13	0	claw_rl_plugin/scripts/rewrite-dist-paths.mjs
1	1	openclaw.plugin.json
1	0	package-lock.json
4	3	package.json
```

## 提交 / PR / CI

- Commit：`79b6bef3`（`fix(build): wire the nested plugin build and point at its dist`）
- PR：[#19](https://github.com/opensourceclaw/claw-rl/pull/19)
- CI：[run 46331731839](https://github.com/opensourceclaw/claw-rl/actions/runs/46331731839) — `test` ✅ 1m15s
- 未合并；Closes #17。
