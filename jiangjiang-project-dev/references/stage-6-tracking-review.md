# Stage 6: 埋点评审对齐、全量落地与 ByteIO 三方验收对账 | Tracking Review, Implementation & ByteIO Three-Way Audit

`[疆疆 added 2026-11-09, updated 2026-11-30]`

当疆疆给出埋点评审会逐字稿、飞书埋点文档链接（如 `sheets/...?sheet=pg4jYt`）或 ByteIO 需求/测试计划链接（如 `byteio/demand/detail`、`byteio/debugger/plan`），要求查看埋点改动方案、补充客户端埋点协作项、全量落地埋点代码，或全量比对「飞书埋点表最新版 × ByteIO 最新规则 × 最新代码」时，严格按本文件执行。  
Follow this file strictly when 疆疆 provides the event tracking review transcript, Feishu tracking spreadsheet, or ByteIO demand/plan links to align, implement, or run a three-way tracking audit across Feishu, ByteIO, and code.

---

## 1. 拉全埋点表格并与评审逐字稿交叉对账 | Cross-Check Sheet vs. Transcript

1. **使用 `lark-cli sheets` 完整读取埋点表（严禁漏读右侧列）**：
   - 先调 `lark-cli sheets +workbook-info --as user --spreadsheet-token "<token>"` 获取子表 `sheet_id` 与行列范围；
   - 再调 `lark-cli sheets +csv-get --as user --spreadsheet-token "<token>" --sheet-id "<sheet_id>"` 读取数据；
   - **【防漏读铁律】**：检查返回 JSON 中的 `current_region`（例如 `A1:T131`）。若第一次只读了 `A1:P131`，**必须再读一次 `K1:T131` 覆盖全列**——因为最核心的 `param取值`（枚举值定义）、`备注`、`埋点触发时机` 都在 `Q~T` 列，漏读会导致枚举值靠猜出错！
2. **逐字稿与埋点表逐项交叉对账（识别表格残留与跨端边界）**：
   - **识别会上已拍板删掉但表格未同步删的字段/事件**：例如会上已决定不埋某参数（如中触 `with_gallery_goal`）或复用原有页面埋点不再新增事件（如 FAQ 规则页），但 DS 会后尚未从表格删掉。必须明确标出并提醒 DS 更新表格，防止埋点 QA 按旧表验收提假 Bug。
   - **严格区分上报端（`FE` vs `Client`）**：
     - 标为 `FE` 的事件/参数由前端在对应 Lynx 包中通过 `app.sendLogV3` 或 `IndicatorEventLogger.send` 实现；
     - 标为 `Client` 的事件/参数（如客户端送礼成功 `livesdk_send_gift`、礼物面板原生气泡 `livesdk_gift_panel_beacon_bubble`）归入客户端协作项。

---

## 2. 客户端协作项同步至飞书技术方案并 `@` 双端开发 | Sync Client Items & Mention Owners

1. **在飞书前端技术方案中补充 `Client` 协作表（中英文同步）**：
   - 在 `Event Log / 埋点方案` 章节用 `<cite type="doc" doc-id="<sheet_token>" file-type="sheets">` 挂载埋点文档链接，并写明前端与客户端各自负责的埋点序号；
   - 在 `TBD / 待确认点` 下新增 `<h2>Client</h2>` 表格（编号 `C1, C2...`），写清客户端负责的埋点事件名、新增参数名与枚举值、以及前端通过 JSB（如 `business.sendGiftV2`）透传给客户端的字段契约。
2. **反查真实客户端开发并 `@` 到文档**：
   - 通过 `internal-cli --json meego workitem get --url "<meego_url>" --fields '["_all"]'` 读取 `[iOS]` 与 `[Android]` 角色的真实负责人邮箱；
   - 用 `lark-cli contact +search-user --as user --query "<email>"` 查出 `open_id`；
   - 在 `Reference / 参考` 表的 `iOS` / `Android` 行、`Event Log / 埋点方案` 正文及 `Client` 表的 `Owner` 列中，使用 `<cite type="user" user-id="ou_xxx"></cite>` `@` 两位客户端开发。

---

## 3. 送礼新渠道 `gift_enter_from` 三方闭环检查 | `gift_enter_from` Tri-Party Loop

当埋点表为新场景定义了新的 `gift_enter_from` 值（例如展馆众筹 Pin 卡送礼定为 `'gallery_pin_card'`，以区分于 Gallery Goal Pin 卡的 `'gallery_goal_pin_card'`）时，必须同时检查三方闭环：
1. **前端（FE）**：在对应送礼调用点将 `eventData.giftEnterSource` / `giftEnterMethod` / `giftEnterPage` 及 `eventData.extra.gift_enter_from` 设为该新枚举值；
2. **服务端（Server）**：若服务端有「有效送礼计值渠道白名单」，必须提醒服务端将该新枚举值加入白名单，否则会出现「埋点报对了但服务端不累计业务进度」的严重断层；
3. **数仓（DW / DS）**：提醒 DS/数仓将该新枚举值纳入对应业务营收统计表。

---

## 4. 前端埋点代码落地、全量复查与表格单元格评论 | FE Tracking Implementation, Full Audit & Sheet Cell Comments

`[疆疆 updated 2026-11-10]`

1. **注意点位生命周期与去重**：
   - 页面级/组件级 `show` 埋点注意防止重复曝光；
   - **同一按钮切换状态时加状态守卫防误报**：例如详情页主播侧按钮在 `Pin to LIVE` 与 `Unpin` 之间切换时，`livesdk_gift_gallery_gift_pin_button` 的 `show` 与 `click` 必须加 `!pinState.isPinned` 判断，仅在按钮为 `Pin to LIVE` 时上报，切勿在点击 `Unpin` 时误报为 `Pin` 点击；
   - 弹窗 `leave` 埋点的 `duration` 注意核对单位（表格要求单位是**秒**还是**毫秒**）；
   - 从外部 Deep-link（如 `gift_panel_beacon_bubble` / `gift_tray`）直接打开详情半屏时，首次打开报外部来源，若用户在同会话内关掉详情半屏回到展馆主页再点开其他礼物，来源应切回 `'main_page'`。
2. **全量地毯式埋点复查（Event-by-Event Audit）**：
   - 当疆疆要求「埋点整体检查下是否有遗漏」时，重新拉取埋点表最新 revision 与表格上的全部评论（`lark-cli drive file.comments list --params '{"file_token":"<sheet_token>","file_type":"sheet"}'`），逐事件、逐字段核对：
     1. 每个必传参数在对应触发时机下是否真能从当前上下文或 IM 消息中拿到？
     2. 若单条增量 IM 消息可能省略公共字段（如 Pin IM 省略 `class_type`），是否已回退读取 Store 缓存（如 `IndicatorStore.getState().classType`）兜底？
     3. 当同一埋点事件被多个入口共用（如 `livesdk_gift_gallery_gift_pin_card` 同时覆盖 `entrance = 'gallery_goal'` 与 `'gift_gallery_detail'`）时，各入口下无法获取的跨端字段（如 Goal IM 无展馆段位 `class_type`）是否已向 DS 和服务端透明说明？
3. **把需要提醒 DS / 服务端的事项直接评论到埋点表格对应单元格**：
   - 使用 `lark-cli drive +add-comment --as user --doc "<sheet_url>" --block-id "<sheetId>!<Col><Row>"` 在具体参数所在单元格（如 `pg4jYt!K81`、`pg4jYt!Q103`）添加局部评论并 `@` 对应负责人；
   - **CLI 参数避坑**：`--content` 数组里的每个 `{"type":"text","text":"..."}` 元素严禁只传纯空格字符串（如 `" "`），否则会被 `lark-cli` 校验器以 `requires non-empty text` 拒绝；连续 `@` 多人时直接相邻放置 `mention_user` 元素即可。
4. **`sab-kit logger` 强校验包必须跑 `rushx logger`**：
   - 若目标包（如 `giftgallery-indicator`）使用 `sab-kit logger`（存在 `src/shared/logger/overwrite.ts` 与 `src/shared/logger/sdk/events.ts`），在修改 `overwrite.ts` 的枚举类型后，**必须执行 `rushx logger`** 重新生成 `sdk/types.ts` 和 `sdk/events.ts` 的 `_oneOf([...])` 校验器，否则运行时新增枚举值会被旧 validator 拦截。
5. **验证与文档同步**：
   - 运行涉及包的 `rushx lint`、`rushx typecheck`、单测及根目录 `node scripts/large-screen/check.cjs --base origin/master`；
   - 将埋点落地情况更新回本地 `<feature>-fe-plan.md` 并同步至飞书 `FE Plan`。

---

## 5. 飞书埋点表 × ByteIO 线上规则 × 最新代码三方全量对账 | Three-Way Tracking Audit (Feishu × ByteIO × Code)

`[疆疆 added 2026-11-30]`

当 DS 将飞书埋点表导入 ByteIO 并生成 RD 自测计划与 QA 测试计划后，疆疆要求「完整比对埋点文档最新版、ByteIO 最新链接、最新代码」或排查 ByteIO 测试计划报错时，按以下 SOP 执行端到端三方对账：

### 5.1 实时拉齐三方最新真值（严禁复用过期缓存）

1. **飞书埋点表最新版（含右侧枚举列与评论串）**：
   - 调 `lark-cli sheets +workbook-info --as user --spreadsheet-token "<token>"` 确认最新 `revision` 与 `modified_time`；
   - 调 `lark-cli sheets +csv-get` 分两段拉满 `A1:P<N>` 与 `K1:T<N>`（确保 `Q~T` 列的 `param取值`、备注、触发时机无遗漏）；
   - 调 `lark-cli drive file.comments list --params '{"file_token":"<token>","file_type":"sheet","page_size":50}' --as user` 拉取全部评论串（注意飞书电子表格评论接口 `file_type` 必须传 `"sheet"`，传 `"spreadsheet"` 会报参数校验错误），核查评论区拍板的口径变更是否已写回单元格。
2. **ByteIO 线上最新规则与测试计划（`tracking-cli`）**：
   - 通过 `tracking-cli`（国际业务加 `--region sg`）实时拉取三层数据：
     - **需求单（Demand）最新规则（`new_rule`）**：核对参数类型、枚举集合与 `is_required`（`1/0`）是否与飞书最新 `revision` 一致；
     - **RD 自测计划 & QA 测试计划（Plan / Suite）**：拉取绑定的用例集（`Suite`）全量展开用例、每条子用例的 `filter_condition_str`、与需求最新规则的 `diff`（`old_rule` vs `new_rule`），以及已有的真机校验记录（`verify_records`）。
3. **代码侧最新分支实现与主干基线对比**：
   - 逐事件追踪所有涉及包的实际调用点，并用 `git diff origin/master...HEAD` 区分某处行为是**本分支新增边界遗漏**还是 **`origin/master` 存量历史逻辑**（见 `jiangjiang-coding`「区分 new 错与 pre-existing 错」及「严禁侵入非本功能 `else` 分支」）。

### 5.2 ByteIO 平台规则三大高频必挂陷阱（排查平台误报，避免前端盲改背锅）

ByteIO 会根据埋点表参数枚举自动笛卡尔展开生成上百条 QA 子用例。即便前端代码 100% 符合业务预期，以下三类平台规则缺陷也会导致 QA 跑测试计划时 **100% 必挂或跨业务误杀**，对账时必须逐条扫描：

1. **【陷阱 B1】条件上报参数在飞书 `O` 列（`是否必传`）误填 `TRUE`**：
   - **成因与后果**：`param描述` 明确写了“仅在 `is_team_up = 1` 时上报”或“当 `action_type = leave` 时上报”，但飞书 `O` 列仍标为 `TRUE`。ByteIO 导入后将该参数全局设为 `req=1`，当自动展开出反向枚举子用例（如 `is_team_up == 0`、`action_type == popup_show / button_click`）时，前端按约不传该字段，ByteIO 直接判缺参 FAIL。
   - **处置**：定位飞书具体行号（如 `Row 26`、`Row 39-40`），输出可直接转发 DS/QA 的精简同步文案，请 DS 将对应单元格 `是否必传` 改为 `FALSE` 并同步 ByteIO（或针对同文件已有先例的场景与疆疆确认是否前端双保险补传 `0`）。
2. **【陷阱 B2】QA 测试计划用例集（`Suite`）未同步需求最新 `new_rule`（`req=0` 滞后）**：
   - **成因与后果**：DS 后续在飞书与 ByteIO 需求中把 `room_id`（从个人主页/开播前预览页进入时无 `room_id`）或某条件字段如 `gallery_goal_update_type`（结束 Goal `action_type=end` 时不报）改成了 `FALSE`（`req=0`），但早期生成的 QA `Suite` 仍停留在旧快照 `req=1`，导致非直播间入口或结束态必挂。
   - **处置**：通过 `Suite` 与需求的 `diff`（对比 `old_rule.is_required` vs `new_rule.is_required`）精准列出未同步的事件与字段，提醒 QA 在用例集一键同步（Accept `new_rule`）。
3. **【陷阱 B3】多业务共用事件的 QA 用例 `filter_condition` 漏加业务类型限定**：
   - **成因与后果**：当同一公共埋点（如 `livesdk_live_goal_page_button_show`、`livesdk_live_goal_page_click`）被同直播间多个子业务共用（例如普通礼物目标 `goal_type="gift"` 与展馆目标 `goal_type="gallery"` 都有 `button_type="send"`），若 QA 用例过滤条件只写 `button_type = send` 而漏写 `AND goal_type = gallery`，但断言规则要求 `goal_type == "gallery"`，同房间触发其他子业务的 `send` 就会被该用例误捕获并判 FAIL。
   - **处置**：逐条检查公共事件子用例的 `filter_condition_str`，列出需补齐 `AND <biz_type_key> = <biz_value>` 的精确用例 ID（`test_case_id`）。

### 5.3 前端埋点代码三类高频边界自检清单

对账代码实现时，重点核查以下三类常规自测极易漏掉的边界：

1. **多阶段玩法全周期枚举覆盖 + 单项 Deep-link 直达下标回退（严守对照组隔离）**：
   - **为什么容易漏**：新玩法往往包含 `Preview（预热） / Active（进行中） / Summary（总结期）` 三个阶段，且支持从气泡/托盘/Pin 卡通过单礼物 ID 直达详情页（此时全量列表 `normal_gifts` 可能为空、仅特殊列表 `ops_gifts` 含单礼物，且 Swiper 初始 `currentIndex` 尚未 settle 仍为 `-1`）。
   - **核查要点**：
     - 计算礼物类型（如 `'special_gift'` vs 历史对照组 `'limited_gift'`）时，必须覆盖**全部活动阶段（含 `Summary` 总结期）**及单礼物自身的玩法标记（如 `ops_gifts[].team_up_info`），切勿只判 `isActive || isPreview`；
     - 点击/送礼埋点在 `currentIndex < 0` 时必须按 `String(gift_id)` 回退查找列表真实下标，防止因 `index < 0` 误落回 `'normal_gift'`；
     - **严守对照组零侵入**：纯对照组（未命中实验且非新玩法房间）必须保持原有返回值（如 `'limited_gift'`），不得粗暴全局替换破坏存量线上口径。
2. **可选子对象数值强转 `Number(opt?.count)` 产生 `NaN → null` 挂死 `integer` 必传校验**：
   - **为什么容易漏**：未点亮/无进度数据项常不返 `sponsor_info` 等子对象。`Number(undefined)` 结果为 `NaN`，经 JSB / `JSON.stringify` 序列化后变成 `null`，在 ByteIO `type=integer, req=1` 规则下必挂。
   - **核查要点**：所有上报为 `integer` 的计数/进度字段统一写 `Number(opt?.count) || 0`，禁止裸写 `Number(opt?.count)`。
3. **Android Native Proto3 默认 `false` 与提交接口新 ID 回包剥离扩展字段的标记保留**：
   - **为什么容易漏**：Android 桥接常将未赋值的 proto3 `bool` 序列化为显式 `false`，且提交接口（如 `commit_v2` 替换目标返回新 `goal_id`）回包常省略 `sub_goals[].gift` 新字段或 `goal_extra_info` JSON 扩展串，导致紧随其后的 `setting_success` 等埋点把玩法标记误报为 `'0'`。
   - **核查要点**：在严格限定「同业务 Tab + 同非零礼物 ID + `target > 1`（排除单礼物目标）」门控内，同时从草稿子项与草稿 `goal_extra_info` 识别并合并保留玩法标记，对其他业务与非新玩法草稿保持 100% 原引用透传。

### 5.4 三方对账标准交付结构（先报告 + `AskQuestion` 确认再改代码）

对账完成后，在未获明确修改指令前**先不动业务代码与 Git**，按四部分结构化交付：
1. **三方基线快照**：飞书文档最新 `revision` + ByteIO 需求与 RD/QA 测试计划状态 + 代码分支 `HEAD` commit；
2. **全量事件三方对齐矩阵表**：逐事件列出飞书行号、上报端（`FE` / `Client`）、飞书 ↔ ByteIO 一致性、代码对齐状态与剩余问题编号；
3. **代码侧问题清单（`C1, C2...`）与平台规则缺陷清单（`B1, B2...` + 可直接复制给 DS/QA 的精简同步文案）**：代码问题明确标注「本分支边界」还是「`origin/master` 存量行为在 QA 用例下的触发风险」，并附精确源码行号与零侵入修复方案；
4. **调用 `AskQuestion`** 请疆疆拍板需要执行的代码修复范围。
