# 发布

从 `src/page/release/index.ts` 进入。新建、编辑、草稿恢复、媒体排序和封面裁剪。

|改动场景|源码|
|---|---|
|页面入口与交互|`src/page/release/components/Editor.tsx`|
|共享会话与持久化|[状态层](../../store/index.md)|
|复用界面|[组件层](../../components/index.md)|
|浏览器验收|`tests/inventory.mjs` 中的 `release.*`，执行见 `tests/administration.mjs` 与 `tests/flows.mjs`，见[回归](../../tests/index.md)|

src/page/release/components/Cropper.tsx 在浏览器内裁切。草稿按帖子 ID 隔离，0 表示新建。发布前需校验内容和分区，确认后提交 Publish，后端在一个事务内更新帖子和清理当前用户的对应草稿。server.publish、server.media 和 server.video 覆盖发布、文件授权、视频转码和分段读取。
离开保护和媒体缓存保护的浏览器用例为 release.leave 与 release.storage。

`src/page/release/components/DraftState.tsx` 显示保存状态和内容、分区完成情况。保存回包只确认送出的版本，保留后续输入。Editor.tsx 逐项处理上传，按已完成项展示进度。重试跳过成功项，按原顺序插入补传素材。发布前需处理失败项。检查 server.editing 和 server.batch。
