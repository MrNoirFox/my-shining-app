# 公共组件

在 `src/components/` 下定位。shell/Shell.tsx 导航、搜索和更多菜单，feed/Feed.tsx 最短列分发，detail/Detail.tsx 详情与回复，media/Gallery.tsx 和 media/files.ts 负责浏览和上传，shared/Modal.tsx、shared/User.tsx、shared/Mentions.tsx 负责通用输入展示，dialogs/Dialogs.tsx 处理登录和设置。

通过各子目录 index.ts 引入以保持页面独立。

消息通知通过评论 ID 定位详情中的高亮项。上传图片顺序解码并压缩，真实上传经 /api/uploads 分片提交，模拟用例使用 IndexedDB，预览使用内存。缓存清理只影响浏览器数据。更多菜单内含通知、隐私、存储与主题。视频依赖浏览器格式支持，用户交互后才可能有声播放。

交互反馈集中在 `src/components/feedback/`。Toggle.tsx 按账号、动作和目标共享请求状态。帖子点赞、评论点赞和收藏在原图标位置显示等尺寸的加载图标，计数先更新，服务端拒绝后恢复原值。关注等待确认后更新。Receipt 负责重试和撤销，Batch.tsx 展示素材或权限处理明细。操作期间重复点击同一目标不会再次提交。server.reaction 覆盖等待、失败回退、重试和撤销。

详情中的评论和各条回复在当前详情内分别暂存输入，Ctrl 或 ⌘ 加 Enter 发送。按 Comment 返回的 ID 定位新评论。Gallery.tsx 负责原位翻页，全屏时保留并隐藏原图。Lightbox.tsx 按原图实际显示区域计算展开位置和比例，图片保持不透明，背景和工具栏独立过渡。翻页恢复原倍率，退出时保留图序并归还焦点。验证见 detail.zoom、detail.touch、detail.undo、common.wrap 和 server.feedback。
