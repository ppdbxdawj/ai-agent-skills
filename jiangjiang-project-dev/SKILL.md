---
name: jiangjiang-project-dev
description: |
  工作项目研发全流程分阶段工作流（PRD评审→评审复盘→技术方案/FE Plan→切分支实现→技术评审/IDL→埋点与ByteIO对账→PPE/QA/合码走查→Slardar/Tea看板与One-Pager→合入主干、线上单发布单/DID灰度与上线后日志/报警/埋点巡检收口）。
  严格按 Stage 1~9 阶段隔离执行，禁止跨阶段抢跑或脑补未定义的 Stage 10+。
  当疆疆提到以下场景或给出对应产物（飞书 PRD、评审逐字稿、技术方案评论、服务端 IDL MR、埋点表、ByteIO 需求/测试计划、BITS 开发任务/测试用例、Slardar/Tea 看板、需求汇总 One-Pager、合入说明/单发布单/线上 DID 离线包测试/Spark AIO 与 Hybrid Gecko 发布排障、上线后线上日志/报警/埋点数据巡检与 One-Pager 数据回填）时触发：
  "prd review"、"看下这个需求代码更改计划/待确认点/文档评论"、"这是 prd 评审逐字稿，更新问题和方案"、
  "开始撰写前端技术方案"、"从远端 master 切分支按 plan 开发"、"重新拉取服务端 idl 看看够不够"、"技术评审逐字稿/读方案评论"、
  "埋点评审逐字稿/埋点表"、"完整比对埋点文档最新版、byteio、最新代码"、"创建/新建 BITS 开发任务 / 开启实验准备 / 部署到 ppe / 看不到新 UI / Spark AIO 流水线 / 测试用例遗漏 / rebase 后全量检查"、
  "建设埋点看板和监控 / 建 TEA 报表 / slardar 报警(不上升领导只发给我) / tea 看板排布宽高奇怪 / 总结需求 one pager / 把线上数据与链接总结到 one page 文档"、
  "写中文合入说明 / 合入了走线上回归用什么流程 / 确认线上发的包和测试包一致 / 这些流水线能不能做正式环境 did 离线包测试 / 清理副作用 / spark aio 能不能先发 row 和 eu / 看一下之前的日志或者报警或者埋点，现在已经上线了线上有没有相关的数据"、"按项目开发流程走第 X 步"。
license: MIT
metadata:
  author: 疆疆
  version: "0.12.0"
  tags:
    - workflow
    - prd-review
    - prd-review-sync
    - tech-design
    - plan-implementation
    - byteio-audit
    - ppe-deploy
    - qa-audit
    - observability-dashboard
    - one-pager
    - online-release
    - live-revenue-monorepo
---

# 疆疆项目开发工作流 | Jiangjiang Project Dev Workflow

管理日常工作项目从 PRD 评审到合入主干、线上回归与 DID 灰度发布的分阶段研发流程。核心原则是：**阶段严格隔离（Strict Stage Isolation）**、**按需精读单阶段细则（Lazy-Load Reference）** 与 **禁止脑补未定义阶段（No Hallucinated Stages）**。  
Governs project development across strictly isolated stages (`Stage 1` ~ `Stage 9`), loading only the active stage's reference file and never hallucinating undefined stages (`Stage 10+`).

---

## 1. 核心铁律 | Core Rules

1. **阶段严格区分（Strict Stage Boundaries）**
   - 触发哪一阶段，就**只交付该阶段的动作与产物**；未收到明确指令前停在当前阶段交付物，不抢跑改业务代码、不擅自建下游文档、不擅自 `commit / push`。
2. **强制按需读取对应 Reference（Mandatory Lazy-Load）**
   - 本 `SKILL.md` 仅做阶段路由与跨阶段边界防串味；命中具体 Stage 后，**动手前必须先 `Read` 对应的 `references/stage-X-*.md`**，切勿只看路由表凭印象执行，也不要一次预读全部 9 个文件。
3. **不脑补未定义阶段（No Hallucinated Stages）**
   - `Stage 10+` 仅保留占位；若被触发，先向疆疆确认具体步骤要求，再沉淀为新 `references/stage-X-*.md` 并补齐 `evals/`。
4. **飞书文档铁律（Feishu via `lark-cli` Only）**
   - 所有飞书链接（`example.feishu.cn` / `feishu.cn`）一律走 `lark-cli`（`--as user`）；若报 `token_missing` / `need_user_authorization`，执行 `lark-cli auth login --domain docs --domain drive --domain wiki --no-wait --json` + `lark-cli auth qrcode` 发链接与二维码（split-flow），**严禁**用 Chrome AppleScript 抓取飞书 DOM。

---

## 2. 阶段路由表 | Stage Routing Table

判断当前请求所属阶段，**仅读取对应一行的 Reference 文件**：

| 阶段 / Stage | 典型触发场景 / When to Trigger | 状态 / Status | 必读细则 / Reference |
|---|---|---|---|
| **Stage 1: PRD Review**<br>（会前需求评审与代码摸底） | 「prd review」、「看下 XX 目录下针对这个 PRD 的代码更改计划、待确认点、文档评论点」 | ✅ Active | [`references/stage-1-prd-review.md`](references/stage-1-prd-review.md) |
| **Stage 2: PRD 评审会复盘与方案更新**<br>（Post-PRD Review Sync） | 「这是 prd 评审逐字稿，更新下问题和方案，XX/YY 前端都要我们改」 | ✅ Active | [`references/stage-2-prd-review-sync.md`](references/stage-2-prd-review-sync.md) |
| **Stage 3: 撰写前端技术方案**<br>（FE Tech Design + AI Plan） | 「开始撰写前端技术方案」、「按模板写技术方案」、「进入第三阶段」 | ✅ Active | [`references/stage-3-fe-tech-design.md`](references/stage-3-fe-tech-design.md) |
| **Stage 4: 切分支按 Plan 开发实现**<br>（Branch & Implement from Plan） | 「从远端 master 最新的切分支出来开发，根据 plan」、「按 fe-plan 写代码」 | ✅ Active | [`references/stage-4-branch-and-implement.md`](references/stage-4-branch-and-implement.md) |
| **Stage 5: 技术评审复盘与 IDL 对齐**<br>（Tech Review & IDL Alignment） | 「技术评审逐字稿」、「重新拉取服务端 idl 看看够不够」、「讨论组件放哪个包」、「读方案文档评论」 | ✅ Active | [`references/stage-5-tech-review-and-idl.md`](references/stage-5-tech-review-and-idl.md) |
| **Stage 6: 埋点评审、落地与 ByteIO 对账**<br>（Tracking & ByteIO 3-Way Audit） | 「埋点评审逐字稿 + 埋点表」、「客户端埋点补进方案并 at 客户端」、「完整比对埋点文档、byteio、最新代码」 | ✅ Active | [`references/stage-6-tracking-review.md`](references/stage-6-tracking-review.md) |
| **Stage 7: PPE 联调、QA 对账与合码前走查**<br>（PPE Deploy, QA Audit & Rebase Gate） | 「创建/新建 BITS 开发任务」、「开启实验准备（MR + BITS + Libra）」、「部署到 ppe」、「为什么没发布包 / 看不到新 UI」、「只涉及当前改动的包新建开发任务参考之前流水线」、「看下测试用例脑图遗漏」、「rebase origin master 后全量检查 / 收窄范围 vs 查其他 tab 同源 bug」 | ✅ Active | [`references/stage-7-deploy-qa-and-premerge-audit.md`](references/stage-7-deploy-qa-and-premerge-audit.md) |
| **Stage 8: 监控埋点看板与 One-Pager 收口**<br>（Slardar/Tea Dashboards, Personal Alarms & One-Pager） | 「看下怎么建设埋点看板和监控（slardar + tea）」、「slardar 报警不要上升到领导，发给我就行」、「tea 看板排布宽高奇怪」、「总结需求整体的 one pager 并更新到技术方案」、「把上线后的链接和数据也都总结到 one page 文档里」 | ✅ Active | [`references/stage-8-dashboards-and-one-pager.md`](references/stage-8-dashboards-and-one-pager.md) |
| **Stage 9: 合入主干、单发布单、线上 DID 灰度与上线后巡检**<br>（Master Merge, Single Release Ticket, Online DID Rollout & Post-Launch Check） | 「同步 starling 并写中文合入说明」、「合入了开始走线上回归用什么流程」、「确认线上发的包和测试包一致」、「这些流水线能不能做正式环境 did 离线包测试 / whitelist 是不是 did」、「清理副作用 / spark aio 能不能先发 row 和 eu / 查 scm 流水线报错」、「看一下之前的日志或者报警或者埋点，现在已经上线了线上有没有相关数据」 | ✅ Active | [`references/stage-9-merge-and-online-release.md`](references/stage-9-merge-and-online-release.md) |
| **Stage 10+: 后续阶段**<br>（如全量后实验数据复盘与下线清理等，待定义） | 「按项目开发流程走第 10 步」等 | ⏸️ TBD（勿脑补） | 先向疆疆确认具体做法后再落入本 Skill |

---

## 3. 跨阶段防串味门禁 | Stage-Boundary Gates

执行前核对当前阶段的**硬边界**（阶段内部具体技术规范以对应 `references/stage-X-*.md` 为准）：

- **Stage 1 vs Stage 2**：两阶段业务代码**全程只读**；Stage 1 先切最新 `master` 核验活跃构建入口，文档评论仅列 PM 确认项且**经疆疆 check 后才发送**；Stage 2 逐条标注 `[Transcript Lxx-Lyy]`，**不抢跑建飞书技术方案**。
- **Stage 3 vs Stage 4**：Stage 3 严守**「人看飞书方案（无内部行号/估时公式）+ AI 看 `<feature>-fe-plan.md`（本地 + 飞书互链）」双产物**，不动业务源码；Stage 4 从 `origin/master` 切新分支严格按 Plan 预期文件列表实现并通过验证门禁，未获指令不 `commit / push`。
- **Stage 5 vs Stage 6**：Stage 5 讨论拆包/复用时未获拍板不改代码，方案变更严守**「先改飞书方案与 FE Plan、再改代码」**，评论回复先经疆疆审核；Stage 6 做「飞书埋点表 × ByteIO × 代码」三方对账时**先出双轨归因报告 + `AskQuestion` 确认范围**，不盲改前端代码替平台规则背锅。
- **Stage 7 vs Stage 8**：Stage 7 凡在 `TikTok直播前端`（`4084736770`）创建含 `CUSTOM`（`tiktok_spark_deploy`）包的 BITS 开发任务，固定走 **`Web 开发任务`（`workflowId: 34566`, `teamflowId: 0`）**（禁止切去会自动跑 `SCM编译` 报错的 `44698`），创建后运行前必检并将全部 `CUSTOM` 子流水线从 `scm_compile_beta` 升级为 `job_atoms/spark_aio_deployment@5.0.0`；`rebase origin/master` 后须逐行核对自动合并文件并派发**并行独立只读 `explore` 子 Agent** 分包对抗走查（增量修复 `fix/*` 分支建最小范围开发任务并复用历史成功 `spark_aio_deployment` 编排；跨 tab 修复先收窄、证真 `origin/master` 同源 bug 后再统一修）；Stage 8 建 Slardar/Tea 看板前**先核验既有项目落点与线上真实流量 `bid` / 迁移域名**，个人功能级 Slardar 报警锁死 `P2` + 仅本人飞书私聊（零群聊/零 `callback_url` 升级，不动存量公共规则），挂载 Tea 既有看板后必跑 60 列布局校验脚本，One-Pager 保持薄索引、双向挂回前端技术方案且**严禁刷满屏 `<code>` 胶囊框**（上线后回填数据与链接时用 `block_replace` + `append` 保留 `<cite type="user">`、枚举转自然中文），绝不往 Git 工作区写临时文件。
- **Stage 8 vs Stage 9**：Stage 9 承接 MR 合入、线上单发布单与上线后巡检全流程——批量同步 Starling 必检 `git diff --stat` 防老包被清空；MR 合入 `master` 后改建「单发布单」并做「MR × 测试 Gecko × 线上单」三方对齐；**建单后触发 Stage 2 前必调 `GetPipeline` 预检全部子流水线编排**（防 `CUSTOM` 退回 `SCM编译` 假绿漏发，识别 **Hybrid Gecko 无 `0% + DID` 节点** 及 `US-TTP` `同步代码Commit到TTP` 待交互卡点）；「清理副作用」与延后重跑须先验 `git merge-base` / 包路径 `git diff`，Bits 标红先查底层 Spark AIO（区分 `SIGABRT` 自动重试与 `0% + DID` 1 小时轮询超时假红）及真实 SCM 日志；**上线放量后联动 TEA + Slardar 三路巡检**（TEA 区分 200x 实时抽样与精确事件、保留 `result/zada...` 直链、结合合码时间线归因枚举 0 值；Slardar `alarm-history` 读 `data.count` / `data.alarm_histories` 并按 `6h/12h/24h/48h` 切片，`data list` 用 `op: "eq"` 精确查新页面 `pid` 并按 `release` 区分远古缓存噪音与存量问题放大）。

---

## 4. 内置工具脚本 | Utility Scripts

- **`scripts/fix-tea-dashboard-layout.cjs`**（Stage 8 执行脚本）：检测并修复 `internal-cli tea dashboard subscribe-reports` 将旧版 Tea 12 列坐标（`w = 3/4/6`）原样混入 Tea-Next 60 列网格（`w = 15/20/30`）导致的卡片挤压错位，支持 `--dry-run` 预览与 `PATCH` 后自动回读校验：
  ```bash
  node ~/.cursor/skills/jiangjiang-project-dev/scripts/fix-tea-dashboard-layout.cjs \
    --project-id <pid> --dashboard-id <did1,did2> [--dry-run]
  ```
