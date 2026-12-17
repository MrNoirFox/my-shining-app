# 应用入口与测试工作台

`src/main.tsx` 挂载 React Redux Provider。普通路径加载业务路由，`/tests` 加载 `src/lab/index.tsx`，`/showcase.html` 由 Vite 独立构建。

## 工作台

`src/lab/test-page` 保留 noir-project-regression-init 的 React 模板。项目适配在同级目录，主题见 `src/lab/styles/shining.css`。更新模板时保留适配层并重新验证以下三条路径。

- 功能预览（`/tests?tab=preview`） 根据对象筛选可以独立演示的功能。左侧可搜名称、标签或场景，中间选择预设、容器宽度和主题，右侧支持表单与原始参数。小屏使用展开侧栏和展开参数面板。改参仅重建预览，运行原场景仍用登记的数据。
- 回归测试（`/tests?tab=regression`） 展示完整清单。后端联调分组仅执行测试，依赖独立账号、数据库和服务实例，不作为单组件预览。可从对象打开场景和检查项，也可按筛选结果、本组、失败项或全量运行。只有全量产生执行记录（`/tests?tab=regression&history=1`）。
- 覆盖分析（`/tests?tab=coverage`） 可按模块、对象、必要场景、规则筛选。覆盖情况表示是否有对应检查，执行结果仅来自当前批次。缺口条目包含上级汇总，查看待补场景时选择“必要场景”和“未覆盖”。

## 定位与扩展

1. 在 `tests/inventory.mjs` 定义分组、对象、场景、参数及预期。预览链接以 `object` 和 `scene` 指定对象及预设，回归详情使用 `detail`。路由、跨页流程和缺少实现的需求写明不能独立预览的原因。
2. `src/lab/registry.ts` 从场景字段生成表单，并维护枚举、范围与环境。新对象应保证同一对象下各场景参数结构一致。适配器见 `src/lab/api.ts`，接口类型见 `src/lab/test-page/types/contract.ts`。
3. `src/lab/Sample.tsx` 在同源 iframe 内初始化独立 Redux 数据、挂载正式组件。组合表单与消息等依赖原容器内部状态的功能，通过原有控件进入指定状态，`src/lab/styles/sample.css` 限定展示区域。草稿与上传使用 `src/store/storage.ts` 和 `src/components/media/files.ts` 的内存分支。
4. 运行 `npm run workbench` 验证令牌、参数、隔离、移动端、缺口和跳转。执行与报告验证见[本地回归](../tests/index.md)。
