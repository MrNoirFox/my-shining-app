# 社团官网

从 `src/page/site/index.ts` 进入。公开展示社团介绍、图集、部门、活动和热门动态。

|改动场景|源码|
|---|---|
|页面入口与交互|`src/page/site/components/Site.tsx`|
|共享会话与持久化|[状态层](../../store/index.md)|
|复用界面|[组件层](../../components/index.md)|
|浏览器验收|`tests/inventory.mjs` 中的 `site.*`，执行见 `tests/account.mjs` 与 `tests/flows.mjs`，见[回归](../../tests/index.md)|

基础信息读取 db.site，活动和部门使用公共数据。默认图集可由官网管理上传的宣传片替换。独立路径 /site 允许游客访问。
管理上传视频时首屏静音循环，图集按钮改为播放宣传片。

公开快照读取已发布内容，管理草稿按账号保留。server.site 验证草稿与发布权限。
