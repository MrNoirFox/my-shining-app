export const original = {
  'home.like': async ({ p, click, check, btn, expect, snap }) => {
    await check('海风与耳机｜夏日色彩练习');
    await snap();
    const first = p.locator('article').first(),
      heart = first.locator('.by .link'),
      second = p.locator('article').nth(1).locator('.by .link');
    const before = await second.innerText();
    await expect(heart).toHaveText('328');
    await heart.click();
    if (process.env.INJECT) await heart.evaluate((el) => (el.textContent = '330'));
    await expect(heart).toHaveText('329');
    await expect(second).toHaveText(before);
    await heart.click();
    await expect(heart).toHaveText('328');
  },
  'home.search': async ({ p, click, check, btn, expect, snap }) => {
    await check('海风与耳机｜夏日色彩练习');
    await p.getByLabel('搜索', { exact: true }).fill('不存在的关键词');
    await check('没有找到相关内容');
    await click('清空搜索');
    await check('海风与耳机｜夏日色彩练习');
  },
  'home.post': async ({ p, click, check, btn, expect, snap }) => {
    await click('海风与耳机｜夏日色彩练习');
    await expect(p).toHaveURL(/post\/1$/);
    await click('说点什么');
    await p.locator('textarea').fill('社团回归评论');
    await click('发送');
    await check('社团回归评论');
    await p.reload();
    await check('社团回归评论');
  },
  'home.mobile': async ({ p, click, check, btn, expect, snap }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await check('海风与耳机｜夏日色彩练习');
    await expect(p.locator('.column')).toHaveCount(2);
    await expect.poll(() => p.evaluate(() => document.body.scrollWidth)).toBe(390);
  },
  'notification.chat': async ({ p, click, check, btn, expect, snap }) => {
    await p.locator('nav button').filter({ hasText: '消息' }).click();
    await p.locator('aside button').filter({ hasText: '晴空汽水' }).click();
    await p.locator('textarea').fill('回归私信');
    await click('发送');
    await expect(p.locator('.message').last()).toContainText('回归私信');
    await p.locator('aside button').filter({ hasText: '夏目悠' }).click();
    await expect(p.locator('.message').last()).toContainText('新照片发到相册啦');
    await expect(p.locator('.message').filter({ hasText: '回归私信' })).toHaveCount(0);
  },
  'release.publish': async ({ p, click, check, btn, expect, snap }) => {
    await click('发布');
    await p.getByPlaceholder('填写标题').fill('回归测试新帖');
    await p.getByLabel('选择分区').selectOption({ label: '绘画' });
    await click('保存');
    await check('草稿已保存');
    await p.reload();
    await expect(p.getByPlaceholder('填写标题')).toHaveValue('回归测试新帖');
    await click('发布帖子');
    await click('确定');
    await expect(p).toHaveURL(/\/$/);
    await expect(p.locator('article').first()).toContainText('回归测试新帖');
  },
  'release.cover': async ({ p, click, check, btn, expect, snap }) => {
    await click('发布');
    await p.getByLabel('选择封面').setInputFiles('static/images/1.webp');
    await click('3:4');
    await click('完成裁剪');
    await expect(btn('移除封面')).toBeVisible();
    await click('发布帖子');
    await expect(p.getByRole('status')).toHaveText('请选择分区');
  },
  'management.zone': async ({ p, click, check, btn, expect, snap }) => {
    await click('管理');
    await click('分区编辑');
    await p.getByPlaceholder('输入名称，用逗号批量添加').fill('手作');
    await click('新增分区');
    await check('手作');
    await click('发布');
    await p.getByLabel('选择分区').selectOption({ label: '手作' });
    await expect(p.getByLabel('选择分区')).toHaveValue('手作');
  },
  'management.review': async ({ p, click, check, btn, expect, snap }) => {
    await click('管理');
    await click('驳回');
    await click('取消');
    await expect(btn('删除帖子')).toBeVisible();
    await click('驳回');
    await click('确定');
    await expect(btn('删除帖子')).toHaveCount(0);
    await click('已处理');
    await check('已驳回');
  },
  'profile.identity': async ({ p, click, check, btn, expect, snap }) => {
    await click('我');
    await click('编辑资料');
    await p.getByPlaceholder('昵称', { exact: true }).fill('小栗子');
    await click('保存');
    await expect(p.locator('h1')).toHaveText('小栗子');
    await click('首页');
    await check('小栗子');
  },
  'profile.message': async ({ p, click, check, btn, expect, snap }) => {
    await click('晴空汽水');
    await click('私信');
    await expect(p).toHaveURL(/notification\/1$/);
    await check('这周六一起去画室吗？');
  },
  'site.content': async ({ p, click, check, btn, expect, snap }) => {
    await click('管理');
    await click('官网编辑');
    await p.getByLabel('社团名称').fill('晒你创作社');
    await click('更新官网');
    await click('确定');
    await check('官网已更新');
    await p.goto(new URL('/site', p.url()).href);
    await expect(p.locator('header h1')).toHaveText('晒你创作社');
    await click('社团图集');
    await expect(btn('下一张')).toBeVisible();
    await click('退出预览');
  },
  'home.guest': async ({ p, click, check, btn, expect, snap }) => {
    await click('更多');
    await click('退出登录');
    await click('确定');
    await expect(btn('登录')).toBeVisible();
    await click('点赞');
    await expect(p.getByRole('dialog')).toContainText('登录 Shining!');
    await p.getByLabel('模拟身份').selectOption({ label: '社团成员' });
    await click('QQ 一键登录');
    await expect(btn('我')).toBeVisible();
    await expect(btn('管理')).toHaveCount(0);
  },
  'home.report': async ({ p, click, check, btn, expect, snap }) => {
    await click('海风与耳机｜夏日色彩练习');
    await click('帖子操作');
    await p.locator('.content').getByText('举报', { exact: true }).first().click();
    await p.getByPlaceholder('补充说明').fill('回归举报证据');
    await click('提交举报');
    await click('确定');
    await check('举报已提交');
    await click('关闭详情');
    await click('管理');
    await expect(p.locator('main .line').first()).toContainText('回归举报证据');
    await expect(p.locator('main .line').first()).toContainText('海风与耳机');
  },
  'home.gallery': async ({ p, click, check, btn, expect, snap }) => {
    await click('海风与耳机｜夏日色彩练习');
    await click('预览图片');
    await click('下一张');
    await check('2 / 3');
    await click('退出预览');
    await expect(btn('关闭详情')).toBeVisible();
    await click('关闭详情');
    await expect(p).toHaveURL(/\/$/);
  },
  'release.leave': async ({ p, click, check, btn, expect, snap }) => {
    await click('发布');
    await p.getByPlaceholder('填写标题').fill('测试离开保护');
    await click('首页');
    await click('取消');
    await expect(p.getByPlaceholder('填写标题')).toHaveValue('测试离开保护');
    await click('首页');
    await click('确定');
    await expect(p).toHaveURL(/\/$/);
    await click('发布');
    await expect(p.getByPlaceholder('填写标题')).toHaveValue('测试离开保护');
  },
  'home.theme': async ({ p, click, check, btn, expect, snap }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await click('更多');
    await click('深色模式');
    await expect(p.locator('html')).toHaveAttribute('data-dark', 'true');
    await p.reload();
    await expect(p.locator('html')).toHaveAttribute('data-dark', 'true');
    await click('海风与耳机｜夏日色彩练习');
    await click('关闭详情');
    await expect(p).toHaveURL(/\/$/);
    await click('更多');
    await click('浅色模式');
    await expect(p.locator('html')).toHaveAttribute('data-dark', 'false');
  },
  'profile.apply': async ({ p, click, check, btn, expect, snap }) => {
    await click('我');
    await click('资料操作');
    await click('申请身份认证');
    await p.getByPlaceholder('认证标签').fill('绘画部部长');
    await p.getByPlaceholder('申请说明').fill('本届评选结果');
    await click('提交申请');
    await click('管理');
    await click('身份认证');
    await click('通过');
    await click('确定');
    await click('我');
    await check('绘画部部长');
  },
  'notification.comment': async ({ p, click, check, btn, expect, snap }) => {
    await p.locator('nav button').filter({ hasText: '消息' }).click();
    await p.getByRole('button', { name: /评论和 @/ }).click();
    const row = p.locator('main .line').first(),
      content = await row.locator('p').innerText();
    await row.locator('p').click();
    await expect(p.locator('.highlight')).toContainText(content);
  },
  'release.storage': async ({ p, click, check, btn, expect, snap }) => {
    await click('发布');
    await p.getByLabel('添加素材').setInputFiles('static/images/1.webp');
    await expect(btn('预览素材')).toBeVisible();
    await click('更多');
    await click('存储空间');
    await click('一键清除');
    await check('已清理未使用的媒体缓存');
    await click('关闭');
    await click('保存');
    await check('草稿已保存');
    await p.reload();
    await expect(btn('预览素材').locator('img')).toBeVisible();
  },
};
