# Stage 7: PPE 联调部署、QA 用例对账与合码前全量走查 | PPE Deployment, QA Case Audit & Pre-Merge Review

`[疆疆 added 2026-11-19]`

当疆疆在完成功能与埋点开发（Stage 4 ~ Stage 6）后，要求部署 PPE 测试环境、排查为什么某包没发包/看不到新 UI、核对 QA 测试用例脑图是否有错漏、或要求 `rebase origin/master` 后完整检查全部分支新增功能时，严格按本文件执行。  
Follow this file strictly when 疆疆 asks to deploy to PPE, troubleshoot missing Spark/Gecko packages, audit QA test cases, or run a full post-rebase branch audit before merge/testing.

---

## 1. BITS 开发任务与 Spark AIO（`CUSTOM`）部署标准创建流程与门禁 | BITS & Spark AIO Standard Creation SOP & Gates

> `[疆疆 updated 2026-12-08]` 凡在 `TikTok直播前端`（`space_id: 4084736770`）创建涉及 Spark AIO（`CUSTOM` / `tiktok_spark_deploy`）包的 BITS 开发任务，**固定按以下 4 步 SOP 执行**，严禁跳过任意一步：

1. **Step 1 · 固定模版选择（禁止误选 `44698`）**：
   - 只要改动包含任意 `CUSTOM`（`tiktok_spark_deploy`）包，固定沿用默认模版 **`Web 开发任务`（`workflowId: 34566`, `teamflowId: 0`）**（`auto_trigger_first_time: false`，不会在替换原子前误跑失败，也不会提前生成冗余发布单）；
   - **严禁**自作主张改选 `44698`（`需求开发 - 营收互动 Lynx`）——该模版创建即自动触发 `SCM编译`（`scm_compile_beta`），而纯 Spark AIO 项目（如 `giftgallery-indicator`，无 SCM 绑定）会立刻报 `scm_repo_not_found`，且即使绑定了 SCM 也只会打空包不会发 Spark AIO。
2. **Step 2 · 单任务收敛与全量真实构建包绑定**：
   - 按四信号（`@tiktok-spark/deployment-solution` + `spark build` + `defineSparkConfig` + `Deployment(R)SpeedyPlugin`）核验各改动包归属：已迁移选 `CUSTOM`（`tiktok_spark_deploy|<name>`, `I18N`），未迁移保留 `HYBRID`（`I18N`）；
   - 同一个需求涉及的所有前端包（`HYBRID` + `CUSTOM` 混合）必须合并绑定在**同一个** BITS 开发任务与同一个语义化 `ppe_<feature>` 泳道下；
   - 若因更换模版新建了替代开发任务，确认新任务覆盖全部项目后，用 `devops-cli devops dev-task close <old_id>` 关闭旧任务，防止重复触发。
3. **Step 3 · 【核心暗坑·运行前强制门禁】创建后立刻将全部 `CUSTOM` 子流水线切换为 `[Spark AIO] 部署原子`**：
   - BITS 平台（无论 `44698` 还是 `34566` 模板）为 `CUSTOM`（`tiktok_spark_deploy`）项目首次生成的子流水线，默认都只有 1 个 `SCM编译`（`job_atoms/scm_compile_beta`）占位节点——**跑绿了也只打 tar 包，根本不会部署到 PPE / Gecko；无 SCM 绑定的包更会直接报错**！
   - **建单后、触发运行前必做**：
     1. 调 `devops-cli devops dev-task process info --task-id <new_dev_task_id>` 拿到全部 `project_type: 100`（`CUSTOM`）子流水线 `pipeline_id`；
     2. 逐个调 `internal-cli --json bits pipelines get <sub_pipeline_id>` 检查 `data.pipeline.stages[0].jobs[0].uses`；
     3. 只要仍是 `job_atoms/scm_compile_beta`，立刻参照同包历史成功流水线（如 `#3084780` 的 `1258373570306` / `1258285034498`）用 `internal-cli --json bits pipelines set --pipeline-id <sub_pipeline_id> --file <dsl.json> --yes` 升级为 `job_atoms/spark_aio_deployment@5.0.0`，写入本次真实的 `code_path`、`deploy_env: "ppe"`、`ppe_lane: "ppe_<feature>"`、`repo_name: "tiktok/live_revenue_monorepo"` 与 `scm_configs`（更新 `revision` 为当前分支），并回读确认 `uses === "job_atoms/spark_aio_deployment@5.0.0"`。
   - **高频 Spark AIO 包参数速查**（`tiktok/live_revenue_monorepo`）：
     - `gift-gallery-main`：`projectUniqueId: tiktok_spark_deploy|gift-gallery-main`，`code_path: subspaces/tiktok_live_lynx/gift-gallery-main`，`scm_repo_name: tiktok/live/tt_live_lynx_gift_gallery_main`
     - `giftgallery-indicator`：`projectUniqueId: tiktok_spark_deploy|giftgallery-indicator`，`code_path: subspaces/tt_live_lynx_giftgallery_indicator/giftgallery-indicator`，`scm_repo_name: tiktok/live/giftgallery_indicator`
4. **Step 4 · 触发真实发包与 Flinx Developer 权限前置排查**：
   - 确认所有 `CUSTOM` 子流水线已切为 `job_atoms/spark_aio_deployment@5.0.0` 后，再触发运行（`internal-cli --json bits pipelines run --pipeline-id <sub_pipeline_id> --yes` 或 `devops-cli devops dev-task pipeline run`）；
   - 若 `[Spark AIO] 部署原子` 报 `403: [ProjectAccess] no permission for projectId: ..., you are not project developer`，立即通过 `internal-cli --json bits job-run <job_run_id> --pipeline-run-id <run_id>` 提取输出里的 `flinx_url`（形如 `https://<internal-fe-platform>/project/<id>/settings`）列给疆疆申请 Developer 权限；疆疆回复审批通过后立即重跑子流水线并盯到 `jobStatus: 14 (SUCCESS)`。
5. **合码后增量修复分支（`fix/*`）的最小范围开发任务与历史流水线复用** `[疆疆 added 2026-12-04]`：
   - 当主特性分支已合入 `master`、后续针对 QA / 线上缺陷单（如单个埋点或样式修复）单拉 `fix/*` 分支时，不要继续复用包含 6 个包的已合入大任务，而是新建**仅绑定本次实际改动包**的最小范围 BITS 开发任务，并将已合入/无用的旧开发任务关闭；
   - 新任务中 `CUSTOM` 包同样严格按上方 Step 1 ~ Step 3 替换为 `job_atoms/spark_aio_deployment@5.0.0`，严禁凭猜测乱改仓库 `package.json` 或试错其它模板。

---

## 2. Spark Platform 短链多入口与参数白名单双检 | Spark Short-Link Dual Check

1. **同一 `template.js` 的全部 `spark_page` 入口全覆盖**：
   - 同一个页面常有多个路由短链（如直播间中触进展馆走 `gift_gallery_index`，礼物面板右上角气泡进详情走 `gift_gallery_index_and_detail`，新建独立卡片走 `gift_gallery_pin_card`）。
   - 用 `internal-cli spark-platform` 搜索空间下关联该包的所有 `linkKey`，逐一检查 `link env list` 并补齐 `ppe_<feature>` 环境配置，防止从旁路入口进入时落回线上老包（表现为“API 返回正常但完全看不到新 UI”）。
2. **`nonStrict: false` 短链的新增 Query 参数透传白名单**：
   - Spark 短链默认只向 Lynx 页面转发 `deployConfig` 中 `value.s`（`&param=!(param~1)`）与 `value.d`（`{"param":{}}`）显式声明的参数！
   - 若本次跳转新增了 URL 参数（如 `show_team_up`、`scroll_target`、`detail_gift_id`），必须检查目标短链（如 `goal_faq_page`）是否已声明透传；未声明时必须同步更新 `ppe_<feature>`（并在上线清单中提醒同步更新线上生效版本）。若接口返回 `no permission for linkId`，把短链管理页 URL 发给疆疆申请写权限后再写入。

---

## 3. QA 测试用例脑图（BITS / ByteTest）交叉审计 | QA Test Case Mindmap Audit

当疆疆给出 BITS 测试用例链接（`/quality/case/caseDetail/<caseId>?projectId=<pid>`）时：
1. 使用 `internal-cli --json bytest case get --id <caseId> --product-id <pid> --space-id <sid>` 直接拉取完整 `TestCaseMind` JSON 树（不依赖人工截图，不漏深层子节点）；
2. 逐分支对照**最新定稿 PRD + 各轮评审会拍板决议 + 最新 Figma 状态矩阵 + 服务端 IDL + 埋点表**，分两张表输出可直接发给 QA 的审查结论：
   - **（一）现有用例中的错误 / 过期描述（❌ 需修改）**：标明脑图完整路径、当前错误写法、最新正确预期及拍板来源；
   - **（二）脑图完全遗漏的核心与边界场景（➕ 需补充）**：重点覆盖多段位主题色、空状态/达成态、低版本客户端交叉兼容、连麦嘉宾隔离、横竖屏旋转保持、Opt-out 与地区合规（EEA）等。
3. **若 QA 测试验收涉及 ByteIO 埋点测试计划（`byteio/debugger/plan`）或埋点三方对账**：统一按 [`stage-6-tracking-review.md` §5（飞书埋点表 × ByteIO 线上规则 × 最新代码三方全量对账）](stage-6-tracking-review.md#5-飞书埋点表--byteio-线上规则--最新代码三方全量对账--three-way-tracking-audit-feishu--byteio--code) 执行，不在此重复定义。

---

## 4. Rebase 主干后的并行独立子 Agent 全量走查与合码门禁 | Post-Rebase Adversarial Audit & Pre-Merge Gate

当疆疆要求 `rebase origin/master` 并完整检查当前分支新增功能时：
1. **拉取最新主干并精细合并**：
   - 先用 `git fetch origin master` 查看 `HEAD..origin/master` 落在当前涉及包内的所有上游新提交（如其他同学刚合入的活动功能）；
   - 执行 `git rebase origin/master`；对发生冲突及 Git `Auto-merging` 自动合并的文件**必须逐行通读全文**，并跑全量单测确认主干他人新功能（代码、埋点、Starling 词条）**100% 零丢失、零回归**。
2. **分包派发独立只读 `explore` 子 Agent 做对抗式逐行走查**：
   - 严禁由写代码的主 Agent 自己扫一眼说“没问题”。按包边界并行启动 2~3 个全新上下文的只读 `explore` 子 Agent，对着 `git diff origin/master..HEAD` 逐行排查 [`tiktok-live-lynx.md`](../../jiangjiang-coding/references/tiktok-live-lynx.md) 与 [`pitfalls.md`](../../jiangjiang-coding/references/pitfalls.md) 中的高发缺陷（Protobuf3 `0/"0"/""` 与 `??` 短路、Native IM 剥离新字段、`x-overlay-ng` 弹窗层级与 `minHeight` 裁剪、`lynx-rtl` 二次翻转、ICU 复数缺 `other` 分支、`I18n.t` 插值、共享容器 `unsubscribeEvent`、EEA/Opt-out/神秘人边界）；
   - 主 Agent 亲自核实子 Agent 报告的每一处源码行号，剔除误报后按 **P0（阻断） / P1（高危） / P2（体验/埋点细节）** 汇总并给 `AskQuestion` 选项供疆疆拍板。
3. **修复验证与合入 `master` 前最终收口清单**：
   - 修复后跑通全部涉及包的 `doctor`、`lint`、`typecheck`、单元测试（补充回归单测）、生产态 `build` 以及仓库根目录 `node scripts/large-screen/check.cjs --base origin/master`；
   - **合码上线前必检两项**：
     1. 服务端 `org/api_idl` 特性分支合入 `master` 后，将各前端包 `sab.config.js` 的临时 IDL `branch` 切回 `'master'`；
     2. 将新建或新增了透传参数的 Spark 短链同步发布到 **线上（Online / Production）** 环境。
4. **修复影响面收窄 vs `origin/master` 同源缺陷实锤核查** `[疆疆 added 2026-12-04]`：
   - 修复单业务/单 tab 问题（如 `gallery_goal_update_type`）时，若疆疆追问“有没有影响到本来的逻辑 / 收窄范围”，立即将改动严格收窄至目标 tab（其余 tab 100% 恢复 `origin/master` 原逻辑）；
   - 若疆疆进一步提示“看看 `origin/master` 上其他 tab 是不是真的也有问题，如果确实有问题可以一起改”，必须先在 `origin/master` 上逐行核查其余 tab（如 `gift`、`superfan`）的真实状态流转与口径定义，只有在定位到确凿同源 bug（精确到文件行号与复现路径）后才统一修复，并补齐各 tab 的回归单测。
