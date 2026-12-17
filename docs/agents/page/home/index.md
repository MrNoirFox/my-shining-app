# 首页

从 `src/page/home/index.ts` 进入。分区切换、条件筛选、关注和用户列表。

|改动场景|源码|
|---|---|
|页面入口与交互|`src/page/home/components/Home.tsx`|
|共享会话与持久化|[状态层](../../store/index.md)|
|复用界面|[组件层](../../components/index.md)|
|浏览器验收|`tests/inventory.mjs` 中的 `home.*`、`detail.*`，执行见 `tests/interactions.mjs` 与 `tests/flows.mjs`，见[回归](../../tests/index.md)|

分类和作者联动，切换时重置筛选。帖子卡片和详情由公共组件处理，防止互动计数分叉。
home.theme 验证手机主题持久化。home.report 从详情的“帖子操作”菜单发起举报，验证管理页的目标记录。

连接本地服务时，Feed 负责关键词、分区、作者、日期范围和排序，按游标分页返回编号，前端与快照合并。推荐优先显示自己最近十分钟发布的帖子。server.feed 验证筛选和相邻页。

首次加载和换条件时，Feed 骨架与卡片共用容器宽度和列数。同一条件刷新时保留当前作品，失败提供重试。切换查询会中止上次请求。server.connection 覆盖断线重连、骨架与刷新失败时的内容保留。
