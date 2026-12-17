const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('shining-mock-v2')));
async function editProfile(t, tab) {
  await t.goto('/profile');
  await t.click('资料操作');
  await t.click(tab);
}
async function logout(click) {
  await click('更多');
  await click('退出登录');
  await click('确定');
}
async function settings(click, name) {
  await click('更多');
  await click(name);
}
const pending = async (p) =>
  (await db(p))?.applications.filter((a) => a.user === 0 && a.status === '待处理').map((a) => a.dept) ?? [];
export const account = {
  'profile.lists': async ({ goto, p, expect }) => {
    await goto('/profile');
    const cards = p.locator('.viewProfile article'),
      tab = (name) => p.locator('.viewProfile .tabs').getByText(name, { exact: true }).click();
    await expect(cards).toHaveCount(4);
    await tab('收藏');
    await expect(cards).toHaveCount(3);
    const search = p.getByLabel('搜索', { exact: true });
    await search.fill('列车');
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText('夏天，开往海边的列车');
    await search.clear();
    await expect(cards).toHaveCount(3);
    await tab('点赞');
    await expect(cards).toHaveCount(3);
    await expect(cards.filter({ hasText: '黄昏骑行' })).toHaveCount(1);
  },
  'profile.friends': async ({ goto, p, click, expect }) => {
    await goto('/profile');
    const list = p.locator('.viewProfile .stats'),
      input = p.getByPlaceholder('搜索昵称或 QQ 号'),
      names = p.getByRole('dialog').locator('b.clip');
    await list.getByRole('button', { name: /^关注/ }).click();
    await expect(names).toHaveCount(4);
    await input.fill('晴空汽水');
    await expect(names).toHaveText('晴空汽水');
    await click('关闭');
    await list.getByRole('button', { name: /^粉丝/ }).click();
    await expect(input).toHaveValue('');
    await expect(names).toHaveCount(5);
    await input.fill('晴空汽水');
    await expect(names).toHaveCount(0);
  },
  'profile.other': async ({ goto, btn, click, expect }) => {
    await goto('/profile/1');
    await expect(btn('私信')).toBeVisible();
    await click('资料操作');
    await expect(btn('修改备注')).toBeVisible();
    await expect(btn('修改昵称')).toHaveCount(0);
    await expect(btn('编辑资料')).toHaveCount(0);
  },
  'profile.missing': async ({ goto, check, p, expect }) => {
    await goto('/profile/99');
    await check('未找到用户');
    await expect(p.locator('.viewProfile')).toHaveCount(0);
  },
  'profile.empty': async (t) => {
    const { p, click, check, expect } = t;
    await editProfile(t, '修改昵称');
    await p.getByPlaceholder('昵称', { exact: true }).fill('  ');
    await click('保存');
    await check('昵称不能为空');
    await click('取消');
    await expect(p.locator('h1')).toHaveText('藤野栗');
  },
  'profile.links': async (t) => {
    const { p, click, check, expect } = t;
    await editProfile(t, '编辑个人链接');
    await click('添加链接');
    await p.getByPlaceholder('链接名称').fill('主页');
    const link = p.getByPlaceholder('https://');
    await link.fill('ftp://github.com/demo');
    await click('保存');
    await check('请输入链接名称和有效的 HTTP 或 HTTPS 地址');
    await link.fill('https://github.com/demo');
    await click('保存');
    await expect(p.locator('a.outside')).toHaveAttribute('href', 'https://github.com/demo');
  },
  'profile.invalid': async (t) => {
    await editProfile(t, '申请身份认证');
    await t.p.getByPlaceholder('认证标签').fill('摄影部');
    const before = await pending(t.p);
    await t.click('提交申请');
    await t.check('请填写认证标签和申请说明');
    t.expect(await pending(t.p)).toEqual(before);
  },
  'profile.replace': async (t) => {
    const { p, click, check, expect } = t;
    for (const name of ['绘画部', '摄影部']) {
      await editProfile(t, '申请身份认证');
      await p.getByPlaceholder('认证标签').fill(name);
      await p.getByPlaceholder('申请说明').fill('参加社团展览');
      await click('提交申请');
      if (name === '绘画部') await expect.poll(() => pending(p)).toEqual(['绘画部']);
    }
    await check('是否替换待审核的申请？');
    await p
      .getByRole('dialog')
      .filter({ hasText: '是否替换待审核的申请' })
      .getByRole('button', { name: '取消' })
      .click();
    expect(await pending(p)).toEqual(['绘画部']);
    await click('提交申请');
    await click('确定');
    await expect.poll(() => pending(p)).toEqual(['摄影部']);
  },
  'profile.follow': async ({ preview, expect }) => {
    const f = await preview(),
      button = f.locator('.follow');
    await expect(button).toHaveText('已关注');
    await button.click();
    await expect(button).toHaveText('关注');
    await button.click();
    await expect(button).toHaveText('已关注');
  },
  'profile.fan': async ({ preview, expect }) => {
    const f = await preview(),
      button = f.locator('.follow');
    await expect(button).toHaveText('回关');
    await expect(f.locator('body')).toContainText('粉丝：229');
    await button.click();
    await expect(button).toHaveText('互相关注');
    await expect(f.locator('body')).toContainText('粉丝：230');
  },
  'site.about': async ({ goto, p, click, expect }) => {
    await goto('/site');
    await click('发展历程');
    await expect(p.locator('#part0 .copy')).toHaveText('2026 社团春日创作展');
    await click('联系晒你');
    await expect(p.locator('#part0 .copy')).toHaveText('欢迎通过晒你 App 联系部门负责人。');
    await click('网站成员');
    await expect(p.locator('#part5 .copy')).toHaveText('晒你技术部');
  },
  'site.departments': async ({ goto, p, click, expect }) => {
    await goto('/site');
    await click('摄影部');
    await expect(p.locator('#part1 h1')).toHaveText('摄影部');
    await p.locator('#part4').getByText('夏目悠', { exact: true }).click();
    await expect(p.locator('#part4 small')).toHaveText('摄影部 · 夏目悠');
    await click('夏日创作集市');
    await expect(p.locator('#part2 small')).toHaveText('2026-06-20');
  },
  'site.hot': async ({ goto, p, click, expect }) => {
    await goto('/site');
    const posts = p.locator('#part3 article');
    await expect(posts).toHaveCount(8);
    await expect(posts.first()).toContainText('风起时 · 角色立绘练习');
    await click('全部动态');
    await expect(p).toHaveURL(new URL('/', p.url()).href);
    await expect(p.locator('.categories')).toBeVisible();
  },
  'site.empty': async ({ preview, expect }) => {
    const f = await preview();
    for (const section of ['#part1', '#part2']) await expect(f.locator(section)).toContainText('暂无信息');
  },
  'common.confirm': async ({ preview, expect }) => {
    const f = await preview(),
      dialog = f.getByRole('dialog');
    await expect(dialog).toContainText('确认清空当前内容？');
    await dialog.getByText('取消', { exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(f.getByText('已确认')).toHaveCount(0);
    await f.getByText('重新打开').click();
    await dialog.getByText('确定', { exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(f.getByText('已确认')).toBeVisible();
  },
  'common.register': async ({ click, p, check, expect, btn }) => {
    await logout(click);
    await click('登录');
    await click('首次加入社团');
    const invite = p.getByPlaceholder('邀请码 SHINING'),
      qq = p.getByPlaceholder('模拟 QQ 号');
    await invite.fill('ERROR');
    await qq.fill('12345');
    await click('QQ 一键登录');
    await check('请检查邀请码和 QQ 号');
    await invite.fill('SHINING');
    await qq.fill('123');
    await click('QQ 一键登录');
    await expect(invite).toBeVisible();
    await qq.fill('12345');
    await click('QQ 一键登录');
    await expect(btn('我')).toBeVisible();
    expect((await db(p)).people[0]).toMatchObject({ role: '社团成员', qq: '12345' });
  },
  'common.settings': async ({ p, click, expect }) => {
    const toggle = p.getByRole('switch', { name: '收到私信' });
    await settings(click, '通知设置');
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await p.reload();
    await settings(click, '通知设置');
    await expect(toggle).not.toBeChecked();
    await expect(p.getByRole('switch', { name: '允许系统通知推送' })).toBeDisabled();
  },
  'common.privacy': async ({ p, click, goto, btn, expect }) => {
    const option = p.locator('label').filter({ hasText: '允许私信' }).locator('select');
    await settings(click, '隐私设置');
    await option.selectOption('禁止私信');
    await p.reload();
    await settings(click, '隐私设置');
    await expect(option).toHaveValue('禁止私信');
    await goto('/profile/1');
    await expect(p.locator('.viewProfile')).toBeVisible();
    await expect(btn('私信')).toHaveCount(0);
  },
  'common.download': async ({ p, click, expect }) => {
    await settings(click, '下载移动客户端');
    const img = p.getByAltText('访问网页版二维码');
    await expect(img).toBeVisible();
    await img.evaluate((i) => i.decode());
    expect(await img.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
    await click('关闭');
    await expect(img).toHaveCount(0);
    await expect(p.locator('.categories')).toBeVisible();
  },
  'common.single': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.getByLabel('预览图片')).toBeVisible();
    await expect(f.getByRole('button', { name: /上一张|下一张/ })).toHaveCount(0);
  },
  'common.wrap': async ({ preview, expect }) => {
    const f = await preview(),
      photo = f.getByLabel('预览图片'),
      count = f.locator('.counter');
    await expect(count).toHaveText('3 / 3');
    await photo.click();
    await expect(f.getByLabel('退出预览')).toBeVisible();
    await photo.press('ArrowRight');
    await expect(count).toHaveText('1 / 3');
    await photo.press('ArrowLeft');
    await expect(count).toHaveText('3 / 3');
    await photo.press('Escape');
    await expect(f.getByLabel('退出预览')).toHaveCount(0);
    await expect(photo).toBeVisible();
  },
  'common.mentions': async ({ preview, expect }) => {
    const f = await preview(),
      input = f.locator('textarea'),
      choice = f.locator('.popup .accent');
    await input.fill('你好 @');
    await expect(choice).toContainText('晴空汽水');
    await input.press('ArrowDown');
    await expect(choice).toContainText('赤羽');
    await input.press('ArrowUp');
    await expect(choice).toContainText('晴空汽水');
    await input.press('Escape');
    await expect(choice).toHaveCount(0);
    await expect(input).toHaveValue('你好 @');
  },
  'common.max': async ({ preview, expect }) => {
    const f = await preview(),
      input = f.locator('textarea');
    await input.press('End');
    await f.getByRole('button', { name: '@ 用户' }).click();
    await expect(input).toHaveValue('创作中@');
    await input.press('Enter');
    await expect(input).toHaveValue('创作中@');
    await expect(f.locator('.meter')).toHaveText('4/4');
  },
  'common.time': async ({ preview, p, expect }) => {
    const f = await preview();
    for (const [n, label] of [
      [0, '刚刚'],
      [1, '1 分钟前'],
      [59, '59 分钟前'],
      [60, '1 小时前'],
      [1439, '23 小时前'],
      [1440, '1 天前'],
    ]) {
      await p.getByLabel('分钟前', { exact: true }).fill(String(n));
      await expect(f.locator('.stack span')).toHaveText(label);
    }
  },
  'common.number': async ({ preview, p, expect }) => {
    const f = await preview();
    for (const [n, label] of [
      [9999, '9999'],
      [10000, '1.0万'],
      [100000000, '1.0亿'],
    ]) {
      await p.getByLabel('数量', { exact: true }).fill(String(n));
      await expect(f.locator('.stack h2')).toHaveText(label);
    }
  },
  'common.notfound': async ({ goto, p, check, click, expect }) => {
    await goto('/post/999');
    await check('没有找到此内容');
    await click('返回首页');
    await expect(p.locator('.categories')).toBeVisible();
    await expect(p.getByText('没有找到此内容')).toHaveCount(0);
  },
  'common.storage': async ({ p, click, expect }) => {
    await p.evaluate(() => localStorage.setItem('shining-mock-v2', '{bad'));
    await p.reload();
    const heart = p.locator('article .by .link').first();
    await expect(heart).toHaveText('328');
    await click('点赞');
    await expect(heart).toHaveText('329');
    expect((await db(p)).liked).toContain(1);
  },
  'common.redirect': async ({ p, goto, click, expect, check }) => {
    await logout(click);
    await goto('/notification/1');
    await expect(p.getByRole('dialog')).toContainText('登录 Shining!');
    await p.getByLabel('模拟身份').selectOption('社团成员');
    await click('QQ 一键登录');
    await expect(p).toHaveURL(/notification\/1$/);
    await check('这周六一起去画室吗？');
  },
};
