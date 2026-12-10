---
name: model-cast
description: |
  Cognitive Role Casting & Spec-Bound Cross-Family Tribunal (模型认知选角与契约驱动异构陪审团).
  Routes tasks across distinct model families and runs zero-context cross-family adversarial
  plans, code reviews, and source-verified verdict tables via IDE-native `Task(model=...)`
  (Channel A) or read-only local `codex` / `claude` CLIs (Channel B).

  Trigger this skill whenever:
  (1) A `Spec Track` feature finishes implementation + lint/test verification and enters pre-merge /
      pre-delivery audit (semi-automatic Spec-Bound Cross-Family Review gate);
  (2) Facing a major `Spec Track` architectural fork with >=2 competing designs, or the user asks
      for an independent second plan ("双盲出方案", "让别的模型也出一版方案", "找 GPT/Codex/Claude 给个独立思路");
  (3) The user asks to cross-review a branch/diff with another model family or external CLI
      ("让异构模型盲审一下", "调 codex review 下当前分支", "换个模型家族挑挑刺");
  (4) The user pastes an external AI's review, audit, or bug list for verification ("你看看其他ai给你的review建议",
      "这是别的ai找的问题，你交叉看看是不是真的问题", "另外的模型说这里有 P1，核实下") — run the 3-bucket
      Arbiter Verdict Table against real source code instead of rubber-stamping or reflexively defending;
  (5) The user asks which model fits which stage/task ("什么场景用什么模型", "怎么选模型分工").

  Do NOT trigger for <=2-file `Fast Track` typo/style fixes, routine single-command deployments,
  single-agent creative prose polishing (use `self-adversarial-review`), or explicit `"run bugbot"`
  requests (use the native `bugbot` subagent).
license: MIT
metadata:
  author: 疆疆
  version: "0.1.0"
  tags:
    - multi-model
    - code-review
    - orchestration
    - adversarial-tribunal
    - coding-harness
---

# Model Cast | 模型认知选角与契约异构陪审团

Models from the same training family share blind spots: asking a Gemini session to review code a Gemini session just wrote often reproduces the exact same assumptions. Conversely, pasting a raw `git diff` into an external chat without project contracts produces noisy false-positive P1s because the external model does not know workspace guardrails.

`model-cast` solves both failure modes through **Cognitive Role Casting** and a **Spec-Bound Cross-Family Tribunal** — without requiring a bloated 15-CLI wrapper or copying gigabytes of monorepo files.

---

## 1. Four Core Laws | 四条核心铁律

1. **Cross-Family Mandate（写审异构铁律）**  
   Never use the same model family to audit its own plan or code.
   - Primary session is **Gemini 4** (`neon` / `argon` / `carbon`) ➡️ Cast **GPT-6.2** (`gpt-6.2-astra-xhigh`), **Muse Wonder** (`muse-wonder-1.0-xhigh`), or external `codex` / `claude` CLI as the Challenger.
   - Primary session is **GPT / Codex** or **Claude** ➡️ Cast **Gemini 4 Carbon / Argon** (`gemini-4-carbon-high`) as the Challenger.

2. **Contract-First Blindness, Never Raw-Diff Blindness（隔离历史但必喂契约）**  
   Withhold the primary session's chat history and self-justifications so confirmation bias cannot leak, **but always feed the Challenger**:
   - Task Spec & answered Stop-Points (`.specs/<slug>/01-spec-and-stops.md` + `02-plan-and-tasks.md`, or explicit task scope);
   - Workspace guardrails (`.cursor/rules/*.mdc`, e.g., shared-component zero intrusion, Protobuf zero-value `??` traps, `Int64` string normalization);
   - Exact `git diff` command or target file paths.  
   Feeding contracts cuts ~80% of false-positive "P1" noise caused by missing project context.

3. **Dual-Channel Read-Only Dispatch（原生 `Task` 主通道 + 本机 CLI 真沙箱副通道）**  
   - **Channel A — IDE-Native `Task` Subagent (Default, ~90% of runs)**: Spawn `Task(subagent_type="explore" | "generalPurpose", model="<cross-family-slug>")` using a verified slug from `<available_subagent_models>`. Zero cold-start, shared workspace read tools, zero directory copying.
   - **Channel B — Local Read-Only CLI Bridge (~10% of runs)**: Use `scripts/cli-tribunal.sh` when the user explicitly names `codex` / `claude` CLI or when `<available_subagent_models>` lacks a cross-family slug. Enforces OS/CLI-level read-only flags (`codex exec -s read-only --ephemeral` / `claude -p --permission-mode plan --disallowedTools "Edit,Write,NotebookEdit"`). **Never** copy a monorepo via `cp -r` / `copytree`, and **never** rely on prompt-only "please don't edit files". If write isolation is ever needed, use `git worktree`.

4. **Source-Verified Arbitration & 2-Round Cap（主 Agent 源码铁证终审 + 2 轮熔断）**  
   Never paste a Challenger's raw output directly as the final answer. The primary agent retains final accountability: verify every factual claim against real code (`Read` / `Grep`), merge findings that share one root cause, and cap Challenger back-and-forth at **`max_rounds: 2`** with deterministic anti-recursion guards.

---

## 2. Cognitive Role Casting Matrix | 四大认知角色选角表

Cast models by **cognitive strength**, not brand loyalty:

| Cognitive Role / 认知角色 | Typical Scenarios / 适用场景 | Recommended Cast / 推荐模型选角 | Known Blind Spot / 常见短板提醒 |
|---|---|---|---|
| **1. Architect & Prose Writer**<br>架构探讨与中文主笔 | Open-ended architecture trade-offs, human-facing Chinese tech design docs, de-AI-ifying prose, pre-launch metric/experiment sanity checks | `Gemini 4 Argon (high)` / `Claude Opus` | Less snappy than `Neon` on repetitive multi-step CI/deploy command loops |
| **2. Builder & Pipeline Runner**<br>高速编码与流水线执行 | Feature implementation, Figma UI alignment, Starling/CI/CD pipeline execution, single-issue log/JSON RCA | `Gemini 4 Neon (high)` | Can over-nest conditionals on complex state machines — follow up with readability/review pass |
| **3. Cross-Family Challenger**<br>异构零上下文挑刺官 | Zero-history `Spec-Bound Review` before merge; independent `Blind Dual-Plan` on major forks | Cross-family vs. Builder:<br>• Channel A: `gpt-6.2-astra-xhigh` / `muse-wonder-1.0-xhigh`<br>• Channel B: `codex` / `claude` CLI | May flag intentional scope boundaries as "missing features" if `.specs/` Non-Goals are omitted |
| **4. Arbiter & Skill Distiller**<br>终审法官与体系沉淀官 | Cross-examining external AI / Challenger findings against source code; holistic compatibility audits; distilling reusable Skills & Harness rules | `Gemini 4 Carbon (high)` | Chinese prose rewrites can sound overly formal or colloquial if unguided — pair with `Argon` for public docs |

---

## 3. Lifecycle Trigger Policy | 半自动生命周期触发协议

Keep `Fast Track` frictionless and guard `Spec Track` where defects are expensive:

| Context / 当前场景 | Trigger Mode / 触发策略 | Action to Run / 执行动作 |
|---|---|---|
| **`Fast Track`** (`<=2` files clear bugfix, style tweak, Starling pull, routine deploy) | **Silent Skip（静默跳过）** | Run `.mdc` guards + lint/test only. Zero multi-model tax. |
| **`Spec Track` Pre-Merge / Pre-Delivery** (code written + deterministic lint/typecheck/test green) | **Auto-Trigger（自动卡口触发）** | Run **Play 2 (`Spec-Bound Cross-Family Review`)** -> **Play 3 (`Arbiter Verdict Table`)**. |
| **`Spec Track` Major Architectural Fork** (`>=2` viable designs with schema/cross-package blast radius) or user request | **Conditional / On-Demand（分叉或点名触发）** | Run **Play 1 (`Blind Dual-Plan`)** before locking `.specs/<slug>/02-plan-and-tasks.md`. |
| **User Pastes External AI Review / Bug Report** (`"你看看其他ai给你的review建议"`, `"别的模型找的问题交叉看看"`) | **Immediate Trigger（立即触发）** | Skip redundant Challenger dispatch; go straight to **Play 3 (`Arbiter Verdict Table`)** against real code. |

---

## 4. Three High-Signal Plays | 三大标准战法

Read [`references/playbooks-and-prompts.md`](references/playbooks-and-prompts.md) for the exact copy-ready Challenger prompts and output templates before executing Play 1, Play 2, or Play 3.

### Play 1: `Blind Dual-Plan`（异构双盲出方案）
1. **Isolate**: Before sharing your own draft plan, dispatch a cross-family Challenger (Channel A or B) with **only** the problem statement, `.specs/<slug>/01-spec-and-stops.md` (if present), and target entry paths. Never leak your preferred design.
2. **Require Verification Tags**: Instruct the Challenger to tag every codebase assumption as `[Verified file:line]` or `[Inferred]`.
3. **Synthesize**: Formulate your own plan in parallel, check any conflicting Challenger claims against the code, and present a single synthesis:
   - **Consensus Core（双方共识底座）**
   - **Challenger-Only Insights Adopted（采纳的异构独有盲点）**
   - **Disproved Challenger Claims（经源码核实证伪的建议 + `file:line`）**
   - **Genuine Stop-Points（需人拍板的分叉，走 `AskQuestion`）**

### Play 2: `Spec-Bound Cross-Family Review`（带契约异构合码盲审）
1. **Pre-Gate First**: Run deterministic verification (`verify-gate.sh` / lint / typecheck / unit tests) **before** calling a Challenger. Never burn cross-family tokens finding syntax or lint errors.
2. **Select Cross-Family Challenger**:
   - Check `<available_subagent_models>` in session context. Pick the strongest model from a **different family** than the Builder (e.g., `gpt-6.2-astra-xhigh` when primary is `gemini-4-*`), passing `model` explicitly to `Task` (activating `model-cast` authorizes cross-family model selection at `Spec Track` gates).
   - If the user explicitly requested `codex` / `claude` CLI, or if the host harness restricts `Task(model=...)` / lacks a cross-family slug, fall back seamlessly to Channel B:
     ```bash
     bash ~/.cursor/skills/model-cast/scripts/cli-tribunal.sh \
       --engine auto --cwd "$(pwd)" --out /tmp/tribunal-review.md < /tmp/tribunal-prompt.md
     ```
3. **Feed Contract + Diff (Zero Chat History)**: Use the Play 2 prompt in [`references/playbooks-and-prompts.md`](references/playbooks-and-prompts.md), passing `.specs/<slug>`, `.cursor/rules/*.mdc` (especially shared-code isolation & Protobuf/`Int64` defensive rules), and `git diff origin/master...HEAD` (plus uncommitted `git diff`).
4. **Enforce Signal Discipline**: Require root-cause deduplication (5 symptoms of 1 missing guard = **1 finding**, not 5), exact failure path ("how it breaks step-by-step"), and `max_rounds: 2`. Then pass all findings into **Play 3**.

### Play 3: `Arbiter Verdict Table`（三栏源码终审裁决表）
Whenever Play 2 returns findings **or** the user pastes comments from another AI (`ChatGPT` / `Codex` / `Claude` / another session):
1. **Never Agree or Defend from Memory**: Open every cited file and trace the full data/state path (`Entry -> Transform -> Render/Report`) on the current working tree. Also check whether the Challenger uncovered an adjacent bug it partially misdiagnosed.
2. **Classify Every Item into Exactly Three Buckets**:
   - **Bucket 1 — `Verified Must-Fix | 源码坐实·必改`** (`[P0/P1/P2]` + exact `file:line` + concrete failure mechanism + minimal safe fix).
   - **Bucket 2 — `Disproved False Positive | 前提不成立·驳回`** (cite exact `file:line`, `.specs/` Non-Goal, or runtime invariant proving why the claim does not hold — e.g., *"Line 84 already normalizes `String(id)` before comparison"*).
   - **Bucket 3 — `Trade-off / Scope Stop-Point | 取舍权衡·交人拍板`** (valid observation whose fix alters product behavior, shared contracts, or scope boundaries).
3. **Gate Before Unilateral Scope Expansion**:
   - If invoked during a review/audit request (e.g., user pasted external AI review asking *"是不是真的问题"*), present the 3-bucket Verdict Table + `AskQuestion` options (`A: 只修坐实的 P0/P1`, `B: 连同可选优化一起修`, `C: 暂不改代码`) **before** mutating files.

---

## 5. Resources | 资源索引

- [`references/playbooks-and-prompts.md`](references/playbooks-and-prompts.md) — Prompt templates for `Blind Dual-Plan`, `Spec-Bound Cross-Family Review`, and the `Arbiter Verdict Table` markdown structure.
- `scripts/cli-tribunal.sh` — Zero-dependency read-only CLI wrapper for local `codex` and `claude` binaries with anti-recursion and timeout guards.
