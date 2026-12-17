# 管理

从 `src/page/management/index.ts` 进入。举报、身份、权限、分区、部门、官网和通知。

|改动场景|源码|
|---|---|
|页面入口与交互|`src/page/management/components/Manage.tsx`|
|共享会话与持久化|[状态层](../../store/index.md)|
|复用界面|[组件层](../../components/index.md)|
|浏览器验收|`tests/inventory.mjs` 中的 `management.*`，执行见 `tests/administration.mjs` 与 `tests/flows.mjs`，见[回归](../../tests/index.md)|

src/page/management/components/Groups.tsx 同步分区引用和部门徽章。SiteForm.tsx 在同目录保存官网草稿，发布后才写入公开数据。超级管理员才能变更权限，路由和导航同时限制管理入口。
处理举报后对应内容退出公开列表，并写入归档。公告和审核结果写入通知中心。

服务端按账号检查权限，删除内容以 removed 标记留档，封禁撤销现有会话。server.moderate、server.ban、server.roles、server.group、server.site 覆盖管理操作，见[服务端](../../server/index.md)。

权限管理的选择数、确认和结果明细见 Manage.tsx 与公共 Batch 组件。一次 ChangeRoles 请求提交整批账号，明细统一反映该次请求的结果。失败保留选择并允许再次确认。检查 management.grant 与 server.roles。
