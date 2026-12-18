const first = '海风与耳机｜夏日色彩练习';
const search = (p) => p.getByLabel('搜索', { exact: true });
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('shining-mock-v2')));
const openTab = (p, name) => p.locator('.viewInbox .tabs button').filter({ hasText: name }).click();
const editTitle = (p) => p.getByPlaceholder('填写标题');
export const interactions = {
  'home.words': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.locator('article .words')).toContainText('列车钻出隧道');
    await expect(f.locator('article .title')).toHaveText('新刊试读｜沿着海岸线');
    await expect(f.locator('.cover img')).toHaveCount(0);
  },
  'home.count': async ({ preview, p, expect }) => {
    const f = await preview();
    for (const [n, label] of [
      [10000, '1.0万'],
      [9999, '9999'],
      [100000000, '1.0亿'],
    ]) {
      await p.getByLabel('点赞数', { exact: true }).fill(String(n));
      await expect(f.locator('article .by .link')).toHaveText(label);
    }
  },
  'home.columns': async ({ preview, expect, p }) => {
    const f = await preview();
    for (const [w, n] of [
      [674, 2],
      [675, 3],
      [959, 3],
      [960, 4],
    ]) {
      await f.locator('.feed').evaluate((el, w) => {
        el.style.width = w + 'px';
        el.style.maxWidth = 'none';
      }, w);
      await expect(f.locator('.column')).toHaveCount(n);
    }
  },
  'home.more': async ({ p, expect, check }) => {
    await p.locator('.end').scrollIntoViewIfNeeded();
    await check('已经到底了');
    const cards = p.locator('article .title');
    await expect(cards).toHaveCount(18);
    expect(new Set(await cards.allTextContents()).size).toBe(18);
  },
  'home.empty': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.locator('.empty')).toHaveText('没有找到相关内容');
    await expect(f.locator('.end,article')).toHaveCount(0);
  },
  'home.zone': async ({ p, click, expect }) => {
    await search(p).fill('列车');
    await click('绘画');
    await expect(search(p)).toHaveValue('');
    await expect(p.locator('article')).toHaveCount(3);
    expect((await p.locator('.title').allTextContents()).sort()).toEqual(
      [first, '紫藤花下的小夜曲', '猫咪表情包第二弹'].sort(),
    );
  },
  'home.sort': async ({ p, click, expect }) => {
    await click('筛选');
    await click('最热');
    await expect(p.locator('article').first()).toContainText('风起时');
    await click('重置');
    await expect(p.locator('article').first()).toContainText(first);
  },
  'home.date': async ({ p, click, check, expect }) => {
    await click('筛选');
    await p.getByLabel('起始日期').fill('2030-01-01');
    await check('没有找到相关内容');
    await click('重置');
    await check(first);
    await expect(p.getByLabel('起始日期')).toHaveValue('');
  },
  'home.following': async ({ p, click, expect }) => {
    await expect(p.locator('.categories .dot')).toHaveCount(1);
    await click('关注');
    await expect(p.locator('.categories .dot')).toHaveCount(0);
    await p.locator('.authors').getByText('晴空汽水').click();
    await expect(p.locator('article')).toHaveCount(2);
    await expect(p.locator('article .by .grow')).toHaveText(['晴空汽水', '晴空汽水']);
  },
  'home.order': async ({ p, btn, expect }) => {
    const tabs = p.locator('.categories .strip button');
    await expect(tabs.first()).toHaveText('综合');
    const before = await tabs.allTextContents();
    await btn('绘画').dragTo(btn('综合'));
    await expect(tabs.first()).toHaveText('绘画');
    await p.reload();
    await expect(tabs.first()).toHaveText('绘画');
    expect((await tabs.allTextContents()).sort()).toEqual(before.sort());
  },
  'home.people': async ({ p, click, expect, check, args }) => {
    await click('用户');
    await expect(p.locator('.userRow').first()).toBeVisible();
    await expect(p.locator('.viewHome')).not.toContainText(/\d+\s*位用户/);
    await expect(p.locator('.activeFilters')).toHaveCount(0);
    await search(p).fill(args.搜索);
    await expect(p.locator('.userRow')).toHaveCount(1);
    await expect(p.locator('.userRow')).toContainText('晴空汽水');
    await search(p).fill('4040404040');
    await check('没有找到相关用户');
    await p.locator('.activeFilters button').click();
    await expect(search(p)).toHaveValue('');
    await expect(p.locator('.activeFilters')).toHaveCount(0);
    await expect(p.locator('.userRow').first()).toBeVisible();
  },
  'home.fans': async ({ p, click, expect }) => {
    await click('用户');
    await click('筛选');
    await click('最多粉丝');
    await expect(p.locator('.userRow').first()).toContainText('兔子不吃糖');
    await click('最少粉丝');
    await expect(p.locator('.userRow').first()).toContainText('藤野栗');
  },
  'detail.zoom': async ({ p, goto, click, btn, expect }) => {
    await goto('/post/1');
    const photo = await p.locator('.gallery .photo img').elementHandle();
    await photo.evaluate((img) => img.decode());
    await click('预览图片');
    const stage = p.locator('.viewerStage');
    expect(await photo.evaluate((img) => img.isConnected)).toBe(true);
    await expect(stage.locator('.viewerSlide')).toHaveCSS('opacity', '1');
    await stage.locator('img').evaluate((img) => img.decode());
    await stage.dblclick();
    await expect(btn('还原大小')).toHaveText('250%');
    const image = stage.locator('.viewerImage');
    const before = await image.evaluate((el) => el.style.transform);
    await p.mouse.down();
    await p.mouse.move(830, 530, { steps: 5 });
    await p.mouse.up();
    await expect.poll(() => image.evaluate((el) => el.style.transform)).not.toBe(before);
    await p.keyboard.press('ArrowRight');
    await expect(btn('还原大小')).toHaveText('100%');
    await p.keyboard.press('Escape');
    await expect(btn('预览图片')).toBeFocused();
    await expect(p.locator('.gallery .counter')).toHaveText('2 / 3');
  },
  'detail.touch': async ({ p, goto, btn, click, expect }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    const device = await p.context().newCDPSession(p);
    await device.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await goto('/post/1');
    await click('预览图片');
    await p.locator('.viewerStage img').evaluate((img) => img.decode());
    const touch = (type, ...xs) =>
      device.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y: 410, id })) });
    await touch('touchStart', 145, 245);
    await touch('touchMove', 105, 285);
    await touch('touchMove', 95, 295);
    await touch('touchEnd');
    await expect(btn('还原大小')).toHaveText('200%');
    await click('还原大小');
    const close = await btn('退出预览').boundingBox();
    await touch('touchStart', 310);
    await touch('touchMove', 240);
    await touch('touchMove', 55);
    await touch('touchEnd');
    await expect(p.locator('.viewerCount')).toHaveText('2 / 3');
    await device.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: close.x + close.width / 2, y: close.y + close.height / 2 }],
    });
    await touch('touchEnd');
    await expect(p.locator('.gallery .counter')).toHaveText('2 / 3');
  },
  'detail.undo': async ({ p, goto, click, btn, expect }) => {
    await goto('/post/1');
    const like = btn('点赞帖子');
    await expect(like).toHaveText('328');
    await like.click();
    await expect(like).toHaveText('329');
    await click('撤销');
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await p.reload();
    await expect(like).toHaveText('328');
  },
  'detail.save': async ({ goto, p, click, expect, btn }) => {
    await goto('/post/1');
    const star = btn('收藏帖子');
    await expect(star).toHaveText('24');
    await star.click();
    await p.reload();
    await expect(star).toHaveText('25');
    await star.click();
    await expect(star).toHaveText('24');
    expect((await db(p)).favorites).not.toContain(1);
  },
  'detail.sort': async ({ goto, p, expect }) => {
    await goto('/post/1');
    const order = p.getByLabel('评论排序');
    for (const [key, body] of [
      ['最新', '收藏啦，下次部活见！'],
      ['最早', '好喜欢这个配色！'],
    ]) {
      await order.selectOption(key);
      await expect(p.locator('.reply p').first()).toHaveText(body);
    }
  },
  'detail.reply': async ({ goto, p, click, expect }) => {
    await goto('/post/1?comment=101');
    await click('回复');
    await p.locator('textarea').fill('调色参考');
    await click('发送');
    await p.reload();
    await expect(p.locator('.reply').filter({ hasText: '调色参考' })).toContainText('回复 @桃子乌龙');
    expect((await db(p)).posts[0].comments.at(-1).parent).toBe(101);
  },
  'detail.empty': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.getByText('还没有评论，来说点什么吧')).toBeVisible();
    await f.getByLabel('说点什么').click();
    await expect(f.locator('textarea')).toBeVisible();
  },
  'detail.delete': async ({ goto, p, click, expect, check }) => {
    await goto('/post/1');
    await click('说点什么');
    await p.locator('textarea').fill('临时评论');
    await click('发送');
    await click('删除评论');
    await click('取消');
    await check('临时评论');
    await click('删除评论');
    await click('确定');
    await expect(p.locator('.reply')).toHaveCount(2);
    await expect(p.getByText('临时评论')).toHaveCount(0);
  },
  'detail.share': async ({ goto, p, click, expect }) => {
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await goto('/post/2');
    await click('分享帖子');
    await expect
      .poll(() => p.evaluate(() => navigator.clipboard.readText()))
      .toBe('【夏天，开往海边的列车】' + p.url());
  },
  'detail.owner': async ({ goto, click, btn, expect }) => {
    await goto('/post/1');
    await click('帖子操作');
    await expect(btn('编辑')).toHaveCount(0);
    await goto('/post/6');
    await click('帖子操作');
    await expect(btn('编辑')).toBeVisible();
    await click('删除');
    await click('取消');
    await expect(btn('关闭详情')).toBeVisible();
  },
  'detail.userReport': async ({ goto, click, p, expect, btn }) => {
    await goto('/profile/1');
    await click('资料操作');
    await click('举报用户');
    await expect(btn('提交举报')).toBeDisabled();
    await p.getByPlaceholder('补充说明').fill('具体说明');
    await expect(btn('提交举报')).toBeEnabled();
  },
  'detail.cancel': async ({ goto, p, click, expect }) => {
    await goto('/post/1');
    await click('帖子操作');
    await p.locator('.content').getByText('举报', { exact: true }).click();
    await p.getByLabel('举报原因').selectOption('其他');
    await p.getByPlaceholder('补充说明').fill('暂缓');
    await click('提交举报');
    await click('取消');
    await expect(p.getByPlaceholder('补充说明')).toHaveValue('暂缓');
    await expect(p.getByLabel('举报原因')).toHaveValue('其他');
    expect((await db(p)).reports).toHaveLength(2);
  },
  'notification.contacts': async ({ p, goto, args, check, expect }) => {
    await goto('/notification');
    await search(p).fill(args.搜索);
    await expect(p.locator('.contact')).toHaveCount(1);
    await expect(p.locator('.contact')).toContainText('晴空汽水');
    await search(p).fill('4040000');
    await check('没有找到联系人');
  },
  'notification.find': async ({ p, goto, click, check, expect }) => {
    await goto('/notification/1');
    await click('搜索聊天记录');
    const q = p.getByPlaceholder('搜索聊天记录', { exact: true });
    await q.fill('画室');
    await expect(p.locator('.message')).toHaveCount(1);
    await check('这周六一起去画室吗？');
    await q.fill('不存在');
    await check('没有找到聊天记录');
    await q.fill('');
    await expect(p.locator('.message')).toHaveCount(2);
  },
  'notification.clear': async ({ p, goto, click, check, expect }) => {
    await goto('/notification/1');
    for (const action of ['取消', '确定']) {
      await click('会话设置');
      await click('清空聊天记录');
      await click(action);
      await check(action === '取消' ? '这周六一起去画室吗？' : '开始聊天吧');
    }
    expect((await db(p)).chats[2]).toHaveLength(2);
  },
  'notification.mute': async ({ p, goto, click, expect }) => {
    await goto('/notification/2');
    for (const name of ['消息免打扰', '置顶聊天', '恢复提醒', '取消置顶']) {
      await click('会话设置');
      await click(name);
      const d = await db(p);
      expect(d.muted.includes(2)).toBe(['消息免打扰', '置顶聊天'].includes(name));
      expect(d.pinned.includes(2)).toBe(['置顶聊天', '恢复提醒'].includes(name));
      expect(d.pinned).not.toContain(1);
    }
  },
  'notification.input': async ({ p, goto, btn, expect }) => {
    await goto('/notification/1');
    const input = p.locator('textarea');
    await input.fill('  ');
    await expect(btn('发送')).toBeDisabled();
    await input.fill('回车发送');
    await input.press('Control+Enter');
    await expect(input).toHaveValue('');
    await expect(p.locator('.message').last()).toContainText('回车发送');
  },
  'notification.mobile': async ({ p, goto, click, expect }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await goto('/notification/1');
    await click('返回会话');
    await p.locator('.contact').filter({ hasText: '夏目悠' }).click();
    await expect(p.locator('.log')).toContainText('新照片发到相册啦');
  },
  'notification.reactions': async ({ goto, p, expect }) => {
    await goto('/notification');
    await openTab(p, '赞和收藏');
    await expect(p.locator('.viewInbox')).toContainText('赞了你的帖子');
    await expect(p.locator('.viewInbox')).toContainText('收藏了你的帖子');
    await p.locator('.viewInbox .line p').first().click();
    await expect(p).toHaveURL(/post\/6$/);
  },
  'notification.follow': async ({ goto, p, expect }) => {
    await goto('/notification');
    await openTab(p, '新增关注');
    const b = p.locator('.line .follow').first();
    await expect(b).toHaveText('回关');
    await b.click();
    await expect(b).toHaveText('互相关注');
    await b.click();
    await expect(b).toHaveText('回关');
  },
  'notification.notice': async ({ goto, p, check, expect }) => {
    await goto('/notification');
    await openTab(p, '晒你通知');
    await check('欢迎来到晒你社区！分享你的第一篇创作吧。');
    await p.reload();
    await expect(p.locator('.tone4 .badge')).toHaveCount(0);
    await expect(p.locator('.tone1 .badge')).toHaveText('2');
  },
  'notification.memo': async ({ goto, p, click, expect }) => {
    await goto('/notification/1');
    await click('会话设置');
    await click('设置备注');
    await p.locator('dialog input').fill('画室同学');
    await click('保存');
    await search(p).fill('画室同学');
    await expect(p.locator('.contact')).toHaveCount(1);
    await click('首页');
    await expect(p.locator('article').first()).toContainText('画室同学');
  },
};
