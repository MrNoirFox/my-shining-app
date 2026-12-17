# 消息

从 `src/page/notification/index.ts` 进入。检索聊天、实时私信、互动和通知。

|改动场景|源码|
|---|---|
|页面入口与交互|`src/page/notification/components/Inbox.tsx`|
|共享会话与持久化|[状态层](../../store/index.md)|
|复用界面|[组件层](../../components/index.md)|
|浏览器验收|`tests/inventory.mjs` 中的 `notification.*`，执行见 `tests/interactions.mjs` 与 `tests/flows.mjs`，见[回归](../../tests/index.md)|

联系人 ID 决定 db.chats 的会话，切换时清除对应未读。私信经 Message 写入，Conversation 管理已读、置顶、免打扰和单方清空。服务端依据收件人隐私设置判断是否可发送。用 server.chat 检查两窗口收发、单方清空与禁收。
评论通知使用 comment 参数定位原帖评论。聊天时间经 src/utils/index.ts 统一格式化。
