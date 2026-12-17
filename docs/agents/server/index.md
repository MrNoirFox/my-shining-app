# 本地服务端

从 [启动脚本](../../../scripts/local.mjs) 进入。`npm run dev` 启动本机 PostgreSQL、MinIO、Go 和 Vite。`npm run dev:api` 省略前端。Go 监听 127.0.0.1，开发模式显式启用，其他模式拒绝启动。独立运行前设置环境变量，脚本不自动加载 .env。

## 定位

|职责|位置|
|---|---|
|接口定义|[community.proto](../../../server/community.proto) 和 [生成类型](../../../server/api/community.pb.go)|
|路由、事务、开发登录、会话、权限、去重及 SSE|[main.go](../../../server/main.go)|
|帖子、私信、资料、通知及统计|[community.go](../../../server/community.go)|
|举报、身份、角色、分区、部门和官网|[management.go](../../../server/management.go)|
|按访问者筛选的读模型|[snapshot.sql](../../../server/snapshot.sql)|
|图片与视频的上传、访问授权及 Range 请求|[media.go](../../../server/media.go)|
|数据库启动和建库|[database.mjs](../../../scripts/database.mjs)|
|增量迁移、初始化|[database.go](../../../server/database.go)、[初始结构](../../../server/migrations/001_community.sql)、[本地数据](../../../server/seed.json)|

前端 `src/api/client.ts` 以同源 JSON 请求 /api/shining.v1.Community/方法名。修改协议时安装 protoc-gen-go v1.36.9 并确保它在 PATH 中，从项目根目录运行以下命令。

```sh
node node_modules/protoc/protoc.cjs -Iserver -Inode_modules/protoc/include --go_out=server/api --go_opt=paths=source_relative server/community.proto
```

写操作在事务中校验会话、角色与资源归属。X-Request-ID 在同一账号和方法内去重。会话为七天 HttpOnly Cookie，数据库保存摘要。提交后通过 /api/events 发送变动信号，客户端重新拉取按身份过滤的快照。私信内容只通过本人快照返回。媒体上传走 /api/uploads，文件经 /api/media 返回。服务端分片上限 4 MiB，图片 100 MiB，视频 2 GiB。磁盘与 MinIO 两种存储使用同一套访问校验。

## 数据与配置

新增迁移按顺序写入 server/migrations，使用新文件名。`npm run db:init` 通过 pgx 事务及数据库锁应用未执行项，启动时也会自动执行。初始化仅在本地且官网表为空时写入示例，已有记录不重置。备份时同时保留数据库和媒体存储。

- `DATABASE_URL` 可指定专用开发库，缺省按本地脚本建库。勿指向生产数据。`SHINING_INVITE` 设置本地邀请码。
- `MEDIA_DRIVER=disk` 让本地脚本使用磁盘，需同时取消 S3_ENDPOINT。切换驱动不会搬迁既有对象。可通过 `S3_ENDPOINT`（主机与端口）、`S3_ACCESS_KEY`、`S3_SECRET_KEY`、`S3_BUCKET` 和 `S3_TLS` 接入独立兼容存储。`FFMPEG_PATH` 可覆盖自带程序。
- 直接运行 Go 时设置 `SHINING_MODE=local`、`DATABASE_URL`、`MEDIA_ROOT` 和可执行的 FFmpeg。`SHINING_PORT` 默认为 8000。开发脚本固定本机端口与媒体路径，Vite 可由 `SHINING_API_URL` 配置代理目标。

## 验证和部署准备

在 server 目录执行 `go test ./...`、`go vet ./...`。根目录运行 `npm run test:server`。测试使用单独的 shining_test 库，每批创建随机 schema 和临时存储，正常结束时回收。见[回归说明](../tests/index.md)。

前后端可分别构建。后续上线前需用真实身份提供方替换开发登录，禁用示例初始化和本地测试工作台，配置 HTTPS、Secure Cookie、密钥、备份与迁移流程。同源代理须保留 Host、支持视频 Range 请求并关闭 SSE 缓冲。大规模使用前需按需分页读取内容，评估跨实例事件、媒体后台任务与过期分片清理。当前未创建任何线上资源。
