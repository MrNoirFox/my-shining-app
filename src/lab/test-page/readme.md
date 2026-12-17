# React 测试工作台

直接复制本目录到测试路由，保留现有布局、交互、样式和执行器钩子。入口依赖 React、React Router 的 useSearchParams 和 CSS 导入，容器需有高度。项目适配放在模板旁，通常只需阅读 [TestAdapter 类型](types/contract.ts) 和本页。已有纯函数测试使用 Node 测试环境，可留在测试目录。

```tsx
import { TestPage, type TestAdapter } from './test-page';
import { load, run, report, approve, previews } from './project-adapter';
const adapter: TestAdapter = { name: '项目测试', load, run, report, approve, previews };
export const Tests = () => <TestPage adapter={adapter} />;
```

- 适配器保持引用稳定。load 返回一个一致快照。groups 用 parentId 表达层级，根节点省略 parentId。对象关联 groupId，场景关联 objectId。名称、来源和标签均由项目提供。目录 ID 稳定且唯一，分组无环。
- previews 按对象 ID 提供真实 Render 组件，消费 args、scene 与 environment。按需传 schema、validate、容器 widths 和环境 options。使用隔离的 Provider、路由或依赖即可复现对象，避免用整页代替局部。不可预览时省略渲染器并提供 noPreviewReason。
- 场景 args 来自同一份预设。临时编辑仅更新本地预览。默认场景由 defaultSceneId 指定，未指定取首项。预览切换或重置时重新挂载。
- run 接受全量或去重的 caseIds 与所选 checkIds，执行中回报进度，返回新 runId 的完整快照。宿主负责执行隔离、状态判定和并发控制。每条结果匹配运行、检查、原始用例与检查类型。将协议 pass / pending 映射为 ok / todo。
- 仅全量写入不可变报告。report 返回所选历史批次自带的场景、步骤和结果。示例图 sampleUrl 与视觉三图分开，图片字段是该次产物的可访问 URL。可选 approve 仅响应人工点击，宿主复核批次与实际截图，批准后需重跑。
- coverage 由宿主根据独立需求、模块和必要场景提供，按统计层级逐项给出覆盖、来源、原因和关联 ID。遗漏项保留原身份，无法定位的项目不提供跳转。没有独立范围时传 null。
- 主题在项目侧对 .testFrame 覆盖 --test-* 变量。扩展时保留[核心体验](../../toolkit/page-blueprint.md)，项目专有分组、业务组件和请求路径留在适配层。
