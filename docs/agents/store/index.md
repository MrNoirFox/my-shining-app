# 状态与同步

`src/store/model.ts` 通过 Redux Toolkit 的 community 和 screen 管理业务状态与界面。跳转见 `src/store/links.ts`。客户端见 `src/api/client.ts`，服务端见[接口与配置](../server/index.md)。

- 正常页面先请求 Snapshot，再挂载界面。db.me 标识当前用户，0 表示访客。登录凭据由浏览器保存于 HttpOnly Cookie。首次请求失败会显示重试入口。
- 写入使用 submit 顺序提交，成功后重新拉取快照。其他窗口通过 SSE 和重新聚焦刷新，Redux 不保存密钥。Feed 单独查询顺序。主题存在本机，业务数据使用 PostgreSQL，媒体经受控接口读取。
- `src/store/seed.ts` 提供前端初值和隔离演示。功能预览使用 iframe 内存数据，常规前端回归通过 Playwright 的初始化脚本启用模拟，使用 shining-mock-v2 和 IndexedDB。仅需前端演示时可在启动 Vite 前设置 `VITE_DATA_MODE=mock`。旧演示存储不会自动导入开发库。
- 运行 `npm run test:server` 检查登录、跨会话同步、可见性及持久化。

`src/store/model.ts` 中 submit 串行写入，区分写入失败、已写入但快照刷新失败、已同步。commit 保留布尔返回值。评论、发布和私信使用 submission，在同一编辑或发送上下文中重试结果不确定的相同内容时，沿用 X-Request-ID。换账号、修改内容或确认提交后使用新标识。服务端按账号、动作和请求标识去重。成功写入后即使快照失败，也不可自动重发。
