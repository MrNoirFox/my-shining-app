# Shining! 晒你动漫社

本地全栈开发版。前端使用 React 19、Redux Toolkit、TypeScript 和 Vite，后端使用 Go、ConnectRPC、PostgreSQL 17、MinIO 和 FFmpeg。界面与交互参考 [develop 文档](https://github.com/Gachikoi/shining-acg-app/tree/develop/docs) 和七张设计稿。品牌来自上游版本 `17c79230`，演示插画和头像采用本地素材。

## 本机运行

准备 Node.js 22.12+ 和 Go 1.26.5。首次安装在项目根目录执行以下命令。依赖下载与首次编译 MinIO 需要网络和一些时间。后续启动只需第二条命令。

```sh
npm ci
npm run dev
```

- 打开[社区](http://localhost:5173/)或[官网](http://localhost:5173/site)。首次进入是游客。点“登录”，选择开发账号，点“本地登录”。藤野栗可管理角色，夏目悠可审核举报与认证，晴空汽水是普通成员。也可以用邀请码 `SHINING` 和 5 至 12 位虚构 QQ 号创建成员。
- 用普通窗口和隐私窗口分别登录两个账号，从个人主页发私信，检查实时送达。普通标签页共用 Cookie。开发登录允许直接选账号，请勿填写真实个人信息或向外网开放。
- 首页可搜索、分区筛选、互动、分享和举报。发布页支持保存草稿、媒体排序和裁剪。管理页可调整分区、部门、发布公告和编辑官网。官网草稿在“更新官网”后才公开。
- [健康检查](http://localhost:5173/api/health) 正常返回 `shining-ready`。Ctrl+C 停止当前开发服务，`npm run db:stop` 单独停止数据库。重启保留数据。

## 本地服务

|服务|地址|用途|
|---|---|---|
|Vite|localhost:5173|同源代理 /api 到 Go|
|Go|127.0.0.1:8000|ConnectRPC、事件流、上传和媒体读取|
|PostgreSQL|127.0.0.1:55432|用户 shining，开发库 shining_dev，独立测试库 shining_test|
|MinIO|127.0.0.1:19000|私有桶 shining-dev，控制台端口 19001，账号 shining-local|

本地数据目录为 `~/.shining-app-gpt`。数据库在 postgres，媒体在 minio，分片在 media。随机密码分别存入 pg-password 和 minio-key，请勿提交或分享。清除浏览器数据只会清理会话与本机偏好。旧演示数据保留在原浏览器中，不会自动写入数据库。

`npm run infra` 只启动 PostgreSQL，`npm run db:init` 执行迁移，`npm run dev:api` 启动数据库、存储和 API，`npm run dev:web` 单独启动前端。修改 Go 源码或迁移后重启后端。`npm run build` 输出前端到 build，`npm run preview` 需搭配已启动的 API。

## 测试与设计令牌

- [功能预览](http://localhost:5173/tests) 使用隔离的示例数据，可切换场景、主题与宽度。[设计令牌](http://localhost:5173/showcase.html) 支持分类、搜索、切换主题与复制。
- [回归测试](http://localhost:5173/tests?tab=regression) 支持单项、场景、分组和全量执行。选择“本地后端联调”可检查真实接口。前端用例使用独立的模拟数据，后端用例启动隔离的 Go 服务、测试库和临时媒体目录。[覆盖分析](http://localhost:5173/tests?tab=coverage) 列出缺口和检查状态。
- 浏览器可通过 `npx playwright install chromium` 安装或设置 `CHROMIUM_PATH`。`npm run test:server` 运行后端联调。启动开发服务后，`npm test` 执行全部功能用例，`npm run full` 增加截图比对并保存报告。视觉基线需人工核对。请避免多个回归批次同时运行。
- `npm run check`、`npm run verify`、`npm run audit` 分别检查类型、令牌及文档链接、回归映射。`npm run layout` 检查三种视口，`npm run workbench -- --execute` 从测试页面触发全量回归。详见[验收记录](docs/acceptance.md)。

## 使用范围

仅供本地开发。账号选择器、种子数据和本地邀请码限开发模式。私信由服务器保存，未实现端到端加密和系统推送。视频在本机同步转码，上传失败按分片自动重试，关闭页面后无法续传。当前按访问者加载社区快照，适合小规模联调。

[服务端说明](docs/agents/server/index.md) 记录配置、迁移、存储与后续部署条件。[项目索引](docs/agents/index.md) 按业务模块列出入口。
