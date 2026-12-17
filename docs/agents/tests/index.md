# 本地回归

先运行 `npm run dev` 并打开 工作台（`/tests`）。配置见 regression.profile.json。本机 Vite 开发与预览服务都通过 `tests/host.mjs` 提供 /__regression 接口。前端用例在独立上下文注入模拟开关，后端联调用例单独启动本机服务。执行需要本机 Node、Chromium 和 Go。可通过 BASE_URL 指定站点，通过 CHROMIUM_PATH 指定浏览器。

## 范围与职责

- 本地后端联调见 `tests/live.mjs` 和 [隔离启动器](../../../scripts/test-stack.mjs)。使用 15173 的前端、18000 的 API、独立测试库中的临时 schema 与本轮媒体目录。存在 MinIO 可执行文件且选择默认驱动时使用 19010 端口，否则测试磁盘存储。

- `tests/inventory.mjs` 按需求和实际入口维护独立范围。分组按用户查找功能的位置组织，可独立操作和判断的能力单列，在多处消费的交互归入公共能力。需要核对前后页面状态的路径单列到跨模块流程。图标和样式随所在对象检查。未实现或缺少环境的场景也保留来源、预期和原因。
- `tests/adapter.mjs` 关联检查项和原始用例，执行 `node tests/adapter.mjs` 可读取 requirements、cases、results。新增对象先登记预期，再编写有真实断言的执行函数。保持旧用例 ID，避免影响历史与基线。
- `tests/flows.mjs` 保留原有入口与流程，`tests/interactions.mjs` 检查首页、详情与消息，`tests/administration.mjs` 检查发布与管理，`tests/account.mjs` 检查资料、官网与公共能力。正式入口验证真实操作和刷新，孤立状态、格式边界等通过独立预览验证。
- `tests/run.mjs` 调用 `tests/browser.mjs`，每条原始用例使用独立浏览器上下文。当前结果写入 test-results/current.json。全量另存批次目录中的 report.json、场景图与视觉证据。失败先看 evidence 的 error 和对应 .error.png。
- `tests/snapshot.mjs` 从清单汇总覆盖，并按本批检查项映射结果。未运行项不会借用旧批次。新报告冻结清单，旧版报告若缺少清单只能按保留的 ID 补充名称，结果与图片只取原批次。

## 命令

|命令|用途|
|---|---|
|`npm run audit`|查漏、重复、空断言、失效引用和归属。显式登记的缺口照常输出，意外漏项报错|
|`npm run test:server`|单独执行后端联调，不访问开发库|
|`npm test`|只执行功能，支持追加 `-- detail`、`-- card`、`-- profile.replace` 等范围。模块兼容旧用例前缀，精确按对象选择可使用工作台|
|`npm run full`|全部原始用例及视觉对比，存在失败或阻塞时返回非零|
|`npm run workbench`|运行 `tests/workbench.mjs`。加 `-- --execute` 从页面依次运行场景、单项、整组、全量并重开报告。验证的是页面和功能结果，视觉状态见报告|
|`npm run layout`|通过 `tests/layout.mjs` 检查 390、1024、1440 三种视口|
|`npm run verify`|通过 `tests/verify.mjs` 检查令牌、知识库和页面登记。新增页面同步两份入口表|
|`npm run check`、`npm run build`|检查类型及构建产物|

候选基线在 帖子点赞详情（`/tests?tab=regression&object=card&detail=scenario.home.like`）。人工核对本批首页图后才可点击批准，或运行 `npm run approve -- home.like --human-approved`，然后重新全量执行。场景图只帮助定位。不要并发启动 CLI 和页面执行，它们共用当前批次文件。

详见[验收记录](../../acceptance.md)和[工作台结构](../lab/index.md)。

交互反馈回归见 detail.zoom、detail.touch、detail.undo。后端场景 server.connection 检查连接与刷新恢复，server.reaction 检查点赞回退、重试和撤销，server.feedback 在服务端处理评论后主动丢弃响应并核对重试标识及数据库结果，server.editing 验证保存途中继续输入，server.batch 验证只重试失败项。故障注入在各用例独立的浏览器页面内完成。
