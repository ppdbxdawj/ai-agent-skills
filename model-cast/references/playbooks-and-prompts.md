# Playbooks, Prompts & Verdict Templates | 异构陪审团标准提示词与裁决模板

## Table of Contents
1. [Channel Selection Cheat Sheet](#1-channel-selection-cheat-sheet)
2. [Play 1 Prompt: `Blind Dual-Plan` (Zero-Draft-Leakage)](#2-play-1-prompt-blind-dual-plan)
3. [Play 2 Prompt: `Spec-Bound Cross-Family Review`](#3-play-2-prompt-spec-bound-cross-family-review)
4. [Play 3 Template: `Arbiter Verdict Table` (3-Bucket Cross-Examination)](#4-play-3-template-arbiter-verdict-table)
5. [2-Round Convergence & Anti-Recursion Protocol](#5-2-round-convergence--anti-recursion-protocol)

---

## 1. Channel Selection Cheat Sheet

Before dispatching a Challenger, pick the model and channel deterministically:

1. **Identify Primary Session Family**:
   - Running on `Gemini 4` (`neon` / `argon` / `carbon` / `hydrogen`) ➡️ Target **GPT-6.2** (`gpt-6.2-astra-xhigh` or `gpt-6.2-sol-xhigh`) or **Muse Wonder** (`muse-wonder-1.0-xhigh`).
   - Running on `GPT` / `Claude` / `Muse` ➡️ Target **Gemini 4** (`gemini-4-carbon-high` or `gemini-4-argon-high`).
2. **Pick Channel**:
   - **Channel A (Default)**: Native `Task` tool with `subagent_type: "explore"` (or `"generalPurpose"`) and `model: "<verified-slug-from-available_subagent_models>"`.
     - *Guard*: Always check `<available_subagent_models>` first. Never guess an unlisted slug.
   - **Channel B (Explicit CLI request or fallback)**: Run `scripts/cli-tribunal.sh`:
     ```bash
     cat <<'EOF' | bash ~/.cursor/skills/model-cast/scripts/cli-tribunal.sh \
       --engine auto \
       --cwd "$(pwd)" \
       --timeout 300 \
       --out /tmp/model-cast-challenger.md
     <PASTE_PROMPT_HERE>
     EOF
     ```
     - `--engine codex` uses `codex exec -s read-only --ephemeral`.
     - `--engine claude` uses `claude -p --permission-mode plan --no-session-persistence --disallowedTools "Edit,Write,NotebookEdit" --effort high`.
     - `--engine auto` prefers `codex` when primary is Gemini/Claude, or `claude` when primary is GPT/Codex.

---

## 2. Play 1 Prompt: `Blind Dual-Plan`

> **Rule**: Do NOT include your own candidate design, hunch, or preferred approach in this prompt. Let the cross-family model think independently from primary sources.

```text
[TRIBUNAL_LEAF_SESSION=1]
You are an independent Cross-Family Architecture Challenger operating in STRICT READ-ONLY mode.
Do NOT modify any files, do NOT run destructive git commands, and do NOT invoke external agent/cast skills or subagents.

### Problem & Goal
<Insert concise problem statement, user goal, and hard constraints>

### Reference Artifacts to Inspect
1. Spec / Stop-Points (if present): <path to .specs/<slug>/01-spec-and-stops.md or PRD snapshot>
2. Relevant Entry Points / Packages: <list verified package or entry paths>
3. Workspace Guardrails: <paths to .cursor/rules/*.mdc and nearest AGENTS.md>

### Your Task
Read the actual source files and design an independent technical plan:
1. Core Architecture & Data/State Flow (how data enters, transforms, and renders/persists).
2. Exact File Scope (which existing hooks/components/utilities to reuse vs. isolate behind feature gates so existing online paths stay 100% untouched).
3. Top 3 Edge-Case / Compatibility Risks (e.g., backward compatibility if server/client releases asynchronously, race conditions, empty/zero-value payloads).
4. Unresolved Stop-Points that genuinely require a human product/engineering decision (exclude anything answerable by reading code).

### Mandatory Evidence Discipline
- Tag every codebase claim with `[Verified <file>:<line>]` if you read it directly, or `[Inferred]` if you extrapolated without reading.
- Keep output under 600 words, structured and concrete.
```

---

## 3. Play 2 Prompt: `Spec-Bound Cross-Family Review`

> **Rule**: Run `verify-gate.sh` / lint / typecheck / unit tests BEFORE running this review. Always pass the Spec/Non-Goals and `.mdc` rules so the Challenger judges against real project contracts instead of inventing arbitrary style complaints.

```text
[TRIBUNAL_LEAF_SESSION=1]
You are an independent, zero-context Cross-Family Code Reviewer operating in STRICT READ-ONLY mode.
Do NOT assume the implementation is correct, do NOT modify any files, and do NOT invoke subagents or delegation skills.

### Read ONLY These Primary Sources
1. Feature Contract & Non-Goals: <path to .specs/<slug>/01-spec-and-stops.md & 02-plan-and-tasks.md, or explicit bullet summary of scope + intentional Non-Goals>
2. Workspace Guardrails:
   - `.cursor/rules/feature-scope-isolation.mdc` (if present: zero intrusion on shared components/utilities/default `else` branches)
   - `.cursor/rules/defensive-data-and-state.mdc` (if present: Protobuf `0`/`""`/`"0"` falsy vs `??` traps, `Int64` string normalization, immutable state updates, retry/backfill symmetry)
   - Nearest `AGENTS.md`
3. Actual Code Changes:
   - Inspect `git diff origin/master...HEAD` and uncommitted `git diff` (plus surrounding context in touched files).

### Audit Dimensions
1. **Shared-Path & Backward Compatibility**: Could any change alter behavior when the feature flag is off, when the server has not yet deployed, or inside a shared component / default `else` branch?
2. **Spec & Stop-Point Fidelity**: Are all acceptance criteria and decided stop-points genuinely wired end-to-end (no dead branches, missing tracking params, or forgotten retry/reconnect paths)?
3. **Data, State & Race Traps**: Stale closures, out-of-order async/IM updates overwriting newer state, Protobuf default-value `??` bugs, `Int64` precision/comparison mismatches, or silent error swallowing.
4. **Test & Boundary Coverage**: Do tests cover negative/degraded inputs rather than only happy-path mocks?

### Mandatory Reporting Rules
- **Root-Cause Deduplication**: If 4 places fail for the same underlying reason, report ONE consolidated finding listing all 4 locations — never pad finding counts.
- **Concrete Trigger Chain**: Every finding MUST state `[P0 / P1 / P2]`, exact `file:line`, `[Verified]` vs `[Inferred]`, and the exact step-by-step runtime condition that triggers the bug ("When X returns Y while state is Z, line N executes...").
- **Respect Non-Goals**: Do NOT flag items explicitly marked as Non-Goals or out-of-scope in the Spec unless they cause a runtime crash or regression.
- End with `VERDICT: APPROVE` or `VERDICT: CHANGES_REQUIRED`.
```

---

## 4. Play 3 Template: `Arbiter Verdict Table`

Use this structure whenever reconciling Challenger output (Play 2) **or** cross-checking an external AI review pasted by the user (`"你看看其他ai给你的review建议"` / `"交叉看看是不是真的问题"`):

```markdown
### 异构交叉终审结论 | Cross-Family Tribunal Verdict

**一句话总结 / Bottom Line**: 共核查 N 项意见 —— **X 项源码坐实需修**，**Y 项前提不成立驳回**，**Z 项属业务/架构取舍待你拍板**（另顺手发现 M 项原报告漏报的关联问题）。

#### ① 源码坐实·必改 | Verified Must-Fix
| 级别 | 模块与位置 (`file:line`) | 真实触发链路（How It Happens） | 拟修复方案（Minimal Safe Fix） |
|---|---|---|---|
| **P1** | `path/to/file.ts:142` | 当上游返回 proto3 默认值 `""` 时，`??` 不会兜底，导致空字符串直出 | 改为显式非空判断并收口在 `if (isNewFeature)` 分支内 |

#### ② 前提不成立·驳回 | Disproved False Positives (No Edit Needed)
| 原报告指控 | 驳回依据与源码铁证（Source Proof） |
|---|---|
| *“原 P1-2：未归一化 Int64 ID 导致匹配失败”* | **不成立** —— 已查证 `path/to/store.ts:67-71` 入库时已统一执行 `String(item.id)`，下游消费侧类型恒为 `string`。 |

#### ③ 取舍权衡·交人拍板 | Trade-offs & Scope Stop-Points
| 议题 | 选项与影响面对比 |
|---|---|
| *原 P2-1：接口超时是否展示兜底 Toast* | 现行 Spec 约定静默降级不打扰观众；若加 Toast 需对齐文案与频控。 |
```

After presenting the table on an interactive review request, invoke `AskQuestion` with concrete choices (e.g., `A: 仅修复 ① 中坐实的 X 项 (Recommended)`, `B: 修复 ① + 按某方案处理 ③`, `C: 先不改代码，仅保留结论`) rather than silently editing files.

---

## 5. 2-Round Convergence & Anti-Recursion Protocol

1. **Deterministic Leaf Guard**:
   - Every Challenger prompt starts with `[TRIBUNAL_LEAF_SESSION=1]`.
   - `scripts/cli-tribunal.sh` exports `TRIBUNAL_LEAF_SESSION=1` and refuses to launch if `TRIBUNAL_LEAF_SESSION` is already `1` in its parent environment, making infinite `A -> B -> A` CLI recursion impossible.
2. **Maximum 2 Rounds (`max_rounds: 2`)**:
   - **Round 1**: Challenger audits Spec + Diff ➡️ Arbiter verifies against source code and applies approved fixes.
   - **Round 2 (Optional, only for high-risk `P0/P1` re-verification)**: Feed only the updated diff + Round-1 resolution summary to confirm zero regressions introduced by the fix.
   - **Hard Stop after Round 2**: If the Challenger and Arbiter still disagree on a subjective design point after Round 2, surface both sides concisely in Bucket ③ and let the human decide. Never run Round 3+.
