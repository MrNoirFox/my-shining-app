# 个人资料

从 `src/page/profile/index.ts` 进入。编辑资料与链接、关注关系、认证申请、私信及作品。

|改动场景|源码|
|---|---|
|页面入口与交互|`src/page/profile/components/Profile.tsx`|
|共享会话与持久化|[状态层](../../store/index.md)|
|复用界面|[组件层](../../components/index.md)|
|浏览器验收|`tests/inventory.mjs` 中的 `profile.*`，执行见 `tests/account.mjs` 与 `tests/flows.mjs`，见[回归](../../tests/index.md)|

从 db.me 获取当前用户 ID，本地服务端的 0 代表游客。server.profile 检查资料同步、关注列表权限和备注隔离。其他用户备注写 db.memo，外部链接先由 src/utils/index.ts 验证协议。身份审核和部门徽章独立存储。
profile.apply 覆盖认证提交与审核回显。个人链接按 trusted 规则决定是否显示离站确认。

资料编辑、头像更换和认证材料上传均跟随请求状态。检查上传期间阻止重复提交，失败时保留表单并给出提示，列表中的关注状态与详情保持一致。
