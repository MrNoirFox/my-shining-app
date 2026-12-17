# 公共组件

在 `src/components/` 下定位。shell/Shell.tsx 导航、搜索和更多菜单，feed/Feed.tsx 最短列分发，detail/Detail.tsx 详情与回复，media/Gallery.tsx 和 media/files.ts 负责浏览和上传，shared/Modal.tsx、shared/User.tsx、shared/Mentions.tsx 负责通用输入展示，dialogs/Dialogs.tsx 处理登录和设置。

通过各子目录 index.ts 引入以保持页面独立。

消息通知通过评论 ID 定位详情中的高亮项。上传图片顺序解码并压缩，真实上传经 /api/uploads 分片提交，模拟用例使用 IndexedDB，预览使用内存。缓存清理只影响浏览器数据。更多菜单内含通知、隐私、存储与主题。视频依赖浏览器格式支持，用户交互后才可能有声播放。
