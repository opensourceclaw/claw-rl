# Task: claw-rl v6.0.0 Phase 1.1 Issues Fix

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-07-31
**Priority**: High
**Related**: task-typescript-migration-v6.0.0.md
**Phase**: 1.1 Fix

---

## Acknowledgment

✅ Phase 1.1 completed successfully! Great work on porting the 4 skill scripts to TypeScript.

---

## Issues Found

### Issue 1: Missing Modules

**Error**:
```
TS2307: Cannot find module '../core/binary_rl_judge.js'
TS2307: Cannot find module '../core/opd_hint_extractor.js'
```

**Impact**: `collectFeedback.ts` cannot compile

**Action Required**:
- Create `src/core/binary_rl_judge.ts` with BinaryRLJudge interface
- Create `src/core/opd_hint_extractor.ts` with OPDHintExtractor interface

---

### Issue 2: Missing Methods on LearningLoop

**Error**:
```
TS2339: Property 'queueFeedback' does not exist on type 'LearningLoop'.
TS2339: Property 'getRules' does not exist on type 'LearningLoop'.
```

**Impact**: `getRules.ts` and `collectFeedback.ts` cannot compile

**Action Required**:
- Update `src/core/learning_loop.ts` to add missing methods:
  - `queueFeedback(feedback: string, signal: string, action: string): Promise<void>`
  - `getRules(topK: number, context?: string): Promise<Rule[]>`

---

### Issue 3: Missing Build Script

**Error**:
```
npm error Missing script: "build"
```

**Impact**: Cannot build TypeScript to JavaScript

**Action Required**:
- Update `package.json` to add build script:
  ```json
  "scripts": {
    "build": "tsc",
    "build:watch": "tsc --watch",
    "typecheck": "tsc --noEmit"
  }
  ```

---

## Tasks

### Task A: Create Missing Core Modules

**Task A.1**: Create `src/core/binary_rl_judge.ts`
```typescript
export interface BinaryRLJudge {
  judge(feedback: string, signal: string): { confidence: number };
}
```

**Task A.2**: Create `src/core/opd_hint_extractor.ts`
```typescript
export interface OPDHintExtractor {
  extract(feedback: string): { content: string } | null;
}
```

---

### Task B: Update LearningLoop Interface

**Task B.1**: Add missing methods to `src/core/learning_loop.ts`
- Add `queueFeedback()` method
- Add `getRules()` method
- Update types to support Rule interface

---

### Task C: Update Build Scripts

**Task C.1**: Update `package.json` scripts
- Add `build` script
- Add `build:watch` script
- Ensure `typecheck` script exists

---

## Acceptance Criteria

- [ ] TypeScript compilation passes: `npx tsc --noEmit`
- [ ] Build succeeds: `npm run build`
- [ ] All ported skill scripts compile without errors
- [ ] LearningLoop interface includes all required methods

---

## Next Phase

After fixing Phase 1.1 issues, continue with:
**Phase 1.2: Test Suite Migration (6 days)**

---

## Expected Timeline

**Estimated Time**: 2-3 hours to fix all issues

---

## 相关文档

- `~/workspace/osprojects/claw-rl/docs/roadmaps/typescript-migration-plan-v6.0.0.md`
- `~/workspace/osprojects/claw-rl/src/skill/getRules.ts`
- `~/workspace/osprojects/claw-rl/src/skill/collectFeedback.ts`

---

## 项目位置

`~/workspace/osprojects/claw-rl/`