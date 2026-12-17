const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('shining-mock-v2')));
const title = (p) => p.getByPlaceholder('填写标题');
const input = (p) => p.getByPlaceholder('输入名称，用逗号批量添加');
const photo = 'static/images/1.webp';
async function manage(t, tab) {
  await t.goto('/management');
  if (tab) await t.click(tab);
}
async function logout(click) {
  await click('更多');
  await click('退出登录');
  await click('确定');
}
async function submitNote(t) {
  await manage(t, '通知管理');
  await t.p.getByPlaceholder('输入通知内容').fill('明天画室暂停开放');
  await t.click('发布通知');
  await t.click('确定');
}
export const administration = {
  'release.empty': async ({ p, goto, click, check, expect }) => {
    await goto('/release');
    for (const s of ['', '  ']) {
      await title(p).fill(s);
      await click('发布帖子');
      await check('请添加封面、图片视频或正文');
      await expect(p.locator('dialog')).toHaveCount(0);
    }
  },
  'release.limit': async ({ p, goto, expect }) => {
    await goto('/release');
    for (const n of [19, 20, 21]) {
      await title(p).fill('画'.repeat(n));
      await expect(title(p)).toHaveValue('画'.repeat(Math.min(20, n)));
    }
  },
  'release.reset': async ({ p, goto, click, expect, args }) => {
    await goto('/release');
    await title(p).fill(args.标题);
    await click('保存');
    await click('重置');
    await click('取消');
    await expect(title(p)).toHaveValue(args.标题);
    await click('重置');
    await click('确定');
    await p.reload();
    await expect(title(p)).toHaveValue('');
    expect((await db(p)).drafts[0]).toBeUndefined();
  },
  'release.confirm': async ({ p, goto, click, expect, args }) => {
    await goto('/release');
    await title(p).fill(args.标题);
    await p.getByLabel('选择分区').selectOption(args.分区);
    await click('发布帖子');
    await click('取消');
    await expect(title(p)).toHaveValue(args.标题);
    await expect(p.getByLabel('选择分区')).toHaveValue(args.分区);
    expect((await db(p)).posts).toHaveLength(18);
  },
  'release.mention': async ({ p, goto, expect }) => {
    await goto('/release');
    const body = p.locator('.mentions textarea');
    await body.fill('一起创作吧 @晴空');
    await body.press('Enter');
    await expect(body).toHaveValue('一起创作吧 @晴空汽水 ');
  },
  'release.move': async ({ p, goto, click, expect, btn }) => {
    await goto('/release');
    await p.getByLabel('添加素材').setInputFiles([photo, 'static/images/2.webp']);
    const media = p.locator('.media img');
    await expect(media).toHaveCount(2);
    const src = await media.first().getAttribute('src');
    await click('素材操作');
    await expect(btn('前移')).toBeDisabled();
    await click('后移');
    await expect(media.last()).toHaveAttribute('src', src);
    await click('素材操作');
    await click('删除');
    await expect(media).toHaveCount(1);
    await expect(media).toHaveAttribute('src', src);
  },
  'release.invalid': async ({ p, goto, check, expect }) => {
    await goto('/release');
    const file = p.getByLabel('添加素材');
    await file.setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('demo') });
    await check('文件格式不支持');
    await file.setInputFiles(photo);
    await expect(p.locator('.media img')).toHaveCount(1);
  },
  'release.max': async ({ p, goto, check, expect }) => {
    await goto('/release');
    const file = p.getByLabel('添加素材');
    await file.setInputFiles(Array(19).fill(photo));
    await check('19/20');
    await file.setInputFiles([photo, photo]);
    await check('超出可添加的媒体数量');
    await check('19/20');
    await file.setInputFiles(photo);
    await check('20/20');
    await expect(file).toHaveCount(0);
  },
  'release.cropCancel': async ({ p, goto, click, expect }) => {
    await goto('/release');
    const upload = p.getByLabel('选择封面');
    await upload.setInputFiles(photo);
    await click('完成裁剪');
    const img = p.locator('.cover img');
    await expect(img).toBeVisible();
    const src = await img.getAttribute('src');
    await upload.setInputFiles('static/images/2.webp');
    await click('关闭');
    await expect(img).toHaveAttribute('src', src);
    await click('移除封面');
    await expect(img).toHaveCount(0);
    await expect(upload).toBeAttached();
  },
  'release.edit': async ({ p, goto, click, expect }) => {
    await goto('/post/6');
    await click('帖子操作');
    await click('编辑');
    await title(p).fill('全新标题');
    await click('保存修改');
    await click('确定');
    await expect(p).toHaveURL(/post\/6$/);
    await expect(p.locator('.viewDetail h1')).toHaveText('全新标题');
    const d = await db(p);
    expect(d.posts).toHaveLength(18);
    expect(d.posts.find((x) => x.id === 6).comments).toHaveLength(2);
  },
  'release.denied': async ({ p, goto, check, expect }) => {
    await goto('/release/1');
    await check('帖子不存在或无权编辑');
    await expect(title(p)).toHaveCount(0);
    expect((await db(p)).posts[0].title).toContain('海风与耳机');
  },
  'management.remove': async (t) => {
    const { p, click, btn, goto, expect, check } = t;
    await manage(t);
    await click('删除帖子');
    await expect(btn('下一步')).toBeDisabled();
    await p.getByPlaceholder('请输入处理原因').fill('重复内容');
    await click('下一步');
    await click('确定');
    await click('已处理');
    await expect(p.locator('.report')).toContainText('已删除');
    await goto('/post/12');
    await check('没有找到此内容');
  },
  'management.noReports': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.getByText('暂无举报记录')).toBeVisible();
    await expect(f.locator('.report')).toHaveCount(0);
  },
  'management.grant': async (t) => {
    const { p, click, btn, expect } = t;
    await manage(t, '权限管理');
    await expect(btn('批量变更')).toBeDisabled();
    await expect(p.getByLabel('选择藤野栗')).toBeDisabled();
    await p.getByLabel('选择晴空汽水').check();
    await click('批量变更');
    await click('确定');
    const d = await db(p);
    expect(d.people[1].role).toBe('管理员');
    expect(d.people[3].role).toBe('社团成员');
  },
  'management.role': async ({ p, click, expect, btn }) => {
    await logout(click);
    await click('登录');
    await p.getByLabel('模拟身份').selectOption('管理员');
    await click('QQ 一键登录');
    await click('管理');
    await expect(btn('驳回')).toBeVisible();
    await expect(btn('权限管理')).toHaveCount(0);
  },
  'management.deny': async (t) => {
    const { p, click, expect, check } = t;
    await manage(t, '身份认证');
    await click('驳回');
    await p.getByPlaceholder('请输入处理原因').fill('缺少证明');
    await click('下一步');
    await click('确定');
    await click('已处理');
    await check('已驳回');
    expect((await db(p)).announcements[0]).toContain('缺少证明');
  },
  'management.noApps': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.getByText('暂无认证申请')).toBeVisible();
    await expect(f.getByRole('button', { name: '通过' })).toHaveCount(0);
  },
  'management.invalid': async (t) => {
    const { p, click, check, expect } = t;
    await manage(t, '分区编辑');
    for (const v of ['绘画', '综合', '分'.repeat(13)]) {
      await input(p).fill(v);
      await click('新增分区');
      await check('名称重复或超过 12 个字符');
      expect((await db(p)).zones).toHaveLength(12);
    }
    await input(p).fill('分'.repeat(12));
    await click('新增分区');
    await check('分'.repeat(12));
  },
  'management.migrate': async (t) => {
    const { p, goto, click, expect } = t;
    await goto('/release');
    await title(p).fill('迁移草稿');
    await p.getByLabel('选择分区').selectOption('绘画');
    await click('保存');
    await manage(t, '分区编辑');
    await click('删除');
    await p.locator('dialog select').selectOption('摄影');
    await click('下一步');
    await click('确定');
    const d = await db(p);
    expect(d.zones).not.toContain('绘画');
    expect(d.posts[0].zone).toBe('摄影');
    expect(d.drafts[0].zone).toBe('摄影');
    await goto('/release');
    await expect(p.getByLabel('选择分区')).toHaveValue('摄影');
  },
  'management.last': async ({ preview, expect }) => {
    const f = await preview();
    await expect(f.getByRole('button', { name: '删除', exact: true })).toBeDisabled();
  },
  'management.departments': async (t) => {
    const { p, click, expect } = t;
    await manage(t, '部门编辑');
    await input(p).fill('配音部，动画部');
    await click('新增部门');
    await p.getByLabel('动画部').check();
    await click('批量删除');
    await click('确定');
    await expect(p.getByLabel('动画部')).toHaveCount(0);
    await expect(p.getByLabel('配音部')).toBeVisible();
  },
  'management.badge': async (t) => {
    const { p, click, expect } = t;
    await manage(t, '部门编辑');
    await click('重命名');
    await p.getByPlaceholder('新名称').fill('美术部');
    await click('保存名称');
    await click('我');
    await expect(p.locator('.viewProfile .tags').first()).toContainText('美术部');
  },
  'management.draft': async (t) => {
    const { p, click, expect, goto } = t;
    await manage(t, '官网编辑');
    const field = p.getByLabel('社团名称');
    await field.fill('官网新草稿');
    await click('保存草稿');
    await goto('/site');
    await expect(p.locator('header h1')).toHaveText('晒你动漫社');
    await manage(t, '官网编辑');
    await expect(field).toHaveValue('官网新草稿');
    await click('重置');
    await click('确定');
    await expect(field).toHaveValue('晒你动漫社');
  },
  'management.heading': async (t) => {
    const { p, click, check, expect } = t;
    await manage(t, '官网编辑');
    await p.getByLabel('社团名称').fill('  ');
    await click('更新官网');
    await check('请填写名称');
    await expect(p.locator('dialog')).toHaveCount(0);
  },
  'management.activity': async (t) => {
    const { p, click, expect } = t;
    await manage(t, '官网编辑');
    const titles = p.getByPlaceholder('活动标题');
    await click('新增活动');
    await expect(titles).toHaveCount(3);
    await titles.last().fill('画展');
    await expect(titles.last()).toHaveValue('画展');
    await p.getByRole('button', { name: '删除活动' }).last().click();
    await expect(titles).toHaveCount(2);
    await expect(titles.first()).toHaveValue('春日音乐会');
  },
  'management.note': async (t) => {
    const { p, click, btn, expect } = t;
    await manage(t, '通知管理');
    const note = p.getByPlaceholder('输入通知内容');
    await note.fill(' ');
    await expect(btn('发布通知')).toBeDisabled();
    await note.fill('置顶公告');
    await click('发布通知');
    await click('取消');
    expect((await db(p)).announcements).toHaveLength(1);
    await click('发布通知');
    await click('确定');
    await expect(p.locator('main .line p').first()).toHaveText('置顶公告');
  },
  'management.deleteNote': async (t) => {
    const { click, btn, expect } = t;
    await manage(t, '通知管理');
    await click('删除');
    await click('取消');
    await expect(btn('删除')).toBeVisible();
    await click('删除');
    await click('确定');
    await expect(btn('删除')).toHaveCount(0);
  },
  'management.broadcast': async (t) => {
    await submitNote(t);
    await t.goto('/notification');
    await t.p.reload();
    await t.p.locator('.tone4').click();
    await t.expect(t.p.locator('.viewInbox .line p').first()).toHaveText('明天画室暂停开放');
  },
};
