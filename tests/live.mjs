import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
const headers = { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', 'X-Shining': '1' };
async function api(p, method, data = {}, status = 200, key = randomUUID()) {
  const response = await p.request.post(new URL('/api/shining.v1.Community/' + method, p.url()).href, {
    headers: { ...headers, 'X-Request-ID': key },
    data,
  });
  const result = await response.json();
  expect(response.status(), method + ' ' + (result.message ?? '')).toBe(status);
  return result;
}
const state = (p) => api(p, 'Snapshot');
const sign = (p, account) => api(p, 'SignIn', { account });
const article = { zone: '绘画', ratio: 1, title: '联调作品', body: '本地发布检查' };
const click = (p, name) => p.getByRole('button', { name, exact: true }).first().click();
async function login(p, account) {
  await click(p, '登录');
  await p.getByLabel('开发账号').selectOption(String(account));
  await click(p, '本地登录');
  await expect(p.getByRole('button', { name: '我', exact: true })).toBeVisible();
}
async function peer(p, run) {
  const other = await p.context().browser().newPage();
  try {
    await other.goto(new URL('/', p.url()).href);
    await run(other);
  } finally {
    await other.context().close();
  }
}
export const liveTests = {
  'server.session': async ({ p }) => {
    const guest = await state(p);
    expect(guest.logged).toBe(false);
    expect(guest.people.every((person) => !person.qq)).toBe(true);
    expect(guest.reports).toEqual([]);
    await api(p, 'Publish', article, 401);
    await api(p, 'SignIn', { invite: 'wrong', qq: '202612171' }, 400);
    const registration = { invite: 'SHINING', qq: '202612171' };
    await api(p, 'SignIn', registration);
    const { me, people } = await state(p);
    expect(people.find((u) => u.id === me).role).toBe('社团成员');
    await api(p, 'ChangeRoles', { users: [me], role: '超级管理员' }, 403);
    await api(p, 'SignOut');
    expect((await state(p)).logged).toBe(false);
    await api(p, 'SignIn', registration, 400);
    await sign(p, me);
    expect((await state(p)).me).toBe(me);
  },
  'server.feedback': async ({ p, goto }) => {
    await sign(p, 1);
    const { id } = await api(p, 'Publish', { ...article, title: '评论回执测试' });
    await goto('/post/' + id);
    const keys = [];
    await p.route('**/shining.v1.Community/Comment', async (route) => {
      keys.push(route.request().headers()['x-request-id']);
      if (keys.length > 1) return route.continue();
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort('failed');
    });
    await click(p, '评论');
    const input = p.locator('.commentComposer textarea');
    const body = '只出现一条评论';
    await input.fill(body);
    await input.press('Control+Enter');
    await expect(p.locator('.commentComposer [role=alert]')).toContainText('发送结果待确认');
    await expect(input).toHaveValue(body);
    await click(p, '重新发送');
    await expect(input).toHaveCount(0);
    expect(keys[0]).toBeTruthy();
    expect(keys).toEqual([keys[0], keys[0]]);
    await expect(p.locator('.reply p').filter({ hasText: body })).toHaveCount(1);
    const post = (await state(p)).posts.find((t) => t.id === id);
    expect(post.comments.map((c) => c.body)).toEqual([body]);
    await api(p, 'Delete', { id, kind: 'post' });
  },
  'server.editing': async ({ p }) => {
    await login(p, 1);
    await click(p, '发布');
    const title = p.getByPlaceholder('填写标题');
    await title.fill('第一版');
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await p.route(
      '**/shining.v1.Community/Draft',
      async (route) => {
        await gate;
        await route.continue();
      },
      { times: 1 },
    );
    try {
      await click(p, '保存');
      await expect(p.locator('.draftLine')).toContainText('正在保存');
      await title.fill('第二版');
    } finally {
      release();
    }
    await expect(p.locator('.draftLine')).toContainText('有未保存的修改');
    await expect(title).toHaveValue('第二版');
    expect((await state(p)).drafts[0].title).toBe('第一版');
    await click(p, '保存');
    await expect(p.locator('.draftLine')).toContainText('草稿已保存');
    await p.reload();
    await expect(title).toHaveValue('第二版');
    await api(p, 'Delete', { id: 0, kind: 'draft' });
  },
  'server.connection': async ({ p }) => {
    const fail = (route) => route.fulfill({ status: 503, json: { message: '暂时不可用' } });
    await p.route('**/shining.v1.Community/Snapshot', fail);
    await p.reload();
    await expect(p.getByRole('alert')).toContainText('暂时无法连接到社区');
    await p.unroute('**/shining.v1.Community/Snapshot', fail);
    const feed = '**/shining.v1.Community/Feed';
    let resume;
    const gate = new Promise((resolve) => {
      resume = resolve;
    });
    const hold = async (route) => {
      await gate;
      await route.continue().catch(() => {});
    };
    await p.route(feed, hold);
    try {
      await click(p, '重新连接');
      await expect(p.getByLabel('加载作品中')).toBeVisible();
      await expect(p.locator('.skCard').first()).toBeVisible();
      await expect(p.locator('.viewHome')).not.toContainText(/正在查找作品|正在刷新|加载中|篇作品/);
    } finally {
      resume();
    }
    const first = p.locator('article .title').first();
    await expect(first).toBeVisible();
    const title = await first.textContent();
    await p.unroute(feed, hold);
    // Hold a tab change across the skeleton delay and inspect its very first render.
    let releaseTab;
    const tabGate = new Promise((resolve) => {
      releaseTab = resolve;
    });
    const holdTab = async (route) => {
      await tabGate;
      await route.continue().catch(() => {});
    };
    await p.route(feed, holdTab);
    try {
      const kept = await p.getByRole('button', { name: '绘画', exact: true }).evaluate(async (tab) => {
        const card = document.querySelector('article');
        tab.click();
        await Promise.resolve();
        return card.isConnected && !document.querySelector('.skCard');
      });
      expect(kept).toBe(true);
      await expect(p.locator('.skCard').first()).toBeVisible();
    } finally {
      releaseTab();
    }
    await expect(first).toBeVisible();
    await p.unroute(feed, holdTab);
    await click(p, '综合');
    await expect(p.locator('.viewHome [aria-busy=true]')).toHaveCount(0);
    await expect(first).toHaveText(title);
    await p.route(feed, fail);
    await click(p, '综合');
    await expect(p.getByRole('alert')).toContainText('刷新失败');
    await expect(first).toHaveText(title);
    await p.unroute(feed, fail);
    await click(p, '重新加载');
    await expect(p.getByRole('alert')).toHaveCount(0);
    await expect(p.locator('.skCard')).toHaveCount(0);
    await expect(first).toHaveText(title);
    await expect(p.locator('.viewHome')).not.toContainText(/\d+\s*篇作品/);
  },
  'server.reaction': async ({ p, goto }) => {
    await sign(p, 1);
    const { id } = await api(p, 'Publish', { ...article, title: '回退验收' });
    await goto('/post/' + id);
    const like = p.locator('.actions .pulseTarget').first();
    const likes = async () => (await state(p)).posts.find((t) => t.id === id).likes;
    const glyph = like.locator('.actionGlyph');
    await expect(glyph.locator('.lucide-heart')).toBeVisible();
    // Measure layout independently of the detail panel's opening transform.
    const iconSize = () => glyph.evaluate((el) => [el.offsetWidth, el.offsetHeight]);
    const size = await iconSize();
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await p.route(
      '**/shining.v1.Community/React',
      async (route) => {
        await gate;
        await route.fulfill({ status: 400, json: { message: '暂时无法点赞' } });
      },
      { times: 1 },
    );
    try {
      await like.click();
      await expect(glyph.locator('.markStatus.busy')).toBeVisible();
      await expect(glyph.locator('.lucide-heart')).toHaveCount(0);
      await expect(like.locator('svg')).toHaveCount(1);
      expect(await iconSize()).toEqual(size);
    } finally {
      release();
    }
    await expect(p.locator('.miniReceipt')).toContainText('暂时无法点赞');
    await expect(glyph.locator('.lucide-heart')).toBeVisible();
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await expect(like.locator('.actionCount')).toHaveText('0');
    expect(await likes()).toBe(0);
    await click(p, '重试');
    await expect(p.locator('.miniReceipt')).toContainText('已点赞');
    expect(await likes()).toBe(1);
    await click(p, '撤销');
    await expect(p.locator('.miniReceipt')).toContainText('已取消点赞');
    expect(await likes()).toBe(0);
    await api(p, 'Delete', { id, kind: 'post' });
  },
  'server.batch': async ({ p }) => {
    await login(p, 1);
    await click(p, '发布');
    let count = 0;
    await p.route('**/api/uploads/**', (route) =>
      ++count === 1 ? route.fulfill({ status: 400, body: '素材上传被拒绝' }) : route.continue(),
    );
    await p.getByLabel('添加素材').setInputFiles(['static/images/1.webp', 'static/images/2.webp']);
    await expect(p.locator('.batchBox')).toContainText('1 项失败');
    const imgs = p.locator('.media img');
    await expect(imgs).toHaveCount(1);
    const second = await imgs.first().getAttribute('src');
    await click(p, '重试');
    await expect(p.locator('.batchBox')).toContainText('已完成');
    await expect(imgs).toHaveCount(2);
    await expect(imgs.last()).toHaveAttribute('src', second);
    expect(count).toBe(3);
  },
  'server.publish': async ({ p }) => {
    await login(p, 1);
    await click(p, '发布');
    await p.getByPlaceholder('填写标题').fill('跨账号发布验收');
    await p.getByLabel('选择分区').selectOption('绘画');
    await click(p, '保存');
    await expect(p.getByText('草稿已保存', { exact: true })).toBeVisible();
    await p.reload();
    await expect(p.getByPlaceholder('填写标题')).toHaveValue('跨账号发布验收');
    await click(p, '发布帖子');
    await click(p, '确定');
    await expect(p.locator('article .title').filter({ hasText: '跨账号发布验收' })).toBeVisible();
    const db = await state(p),
      post = db.posts.find((t) => t.title === '跨账号发布验收');
    expect(post.author).toBe(1);
    expect(db.drafts).toEqual({});
    await sign(p, 3);
    await api(p, 'Publish', { ...article, id: post.id }, 400);
    await api(p, 'Delete', { id: post.id, kind: 'post' }, 400);
    expect((await state(p)).posts.find((t) => t.id === post.id).title).toBe(post.title);
    await sign(p, 1);
    await api(p, 'Publish', { ...article, id: post.id, title: '编辑后的联调作品' });
    expect((await state(p)).posts.filter((t) => t.id === post.id)).toHaveLength(1);
    await api(p, 'Delete', { id: post.id, kind: 'post' });
    expect((await state(p)).posts.some((t) => t.id === post.id)).toBe(false);
  },
  'server.interact': async ({ p }) => {
    await sign(p, 3);
    const { id } = await api(p, 'Publish', article);
    await peer(p, async (other) => {
      await sign(other, 4);
      const reaction = { id, kind: 'like', enabled: true };
      await Promise.all([api(other, 'React', reaction), api(other, 'React', reaction)]);
      const key = randomUUID();
      const msg = { id, body: '只提交一次' };
      const reply = await api(other, 'Comment', msg, 200, key);
      await api(other, 'Comment', msg, 200, key);
      const db = await state(p),
        post = db.posts.find((t) => t.id === id);
      expect(post.likes).toBe(1);
      expect(post.comments).toHaveLength(1);
      expect(db.events.filter((e) => e.post === id && e.actor === 4)).toHaveLength(2);
      await api(p, 'Comment', { id, parent: reply.id, body: '回复' });
      await api(p, 'Comment', { id: 1, parent: reply.id, body: '跨帖引用' }, 400);
      await api(other, 'React', { ...reaction, enabled: false });
      await api(other, 'React', { ...reaction, kind: 'favorite' });
      await api(other, 'React', { kind: 'comment', enabled: true, id: reply.id });
      const after = (await state(p)).posts.find((t) => t.id === id);
      expect(after.likes).toBe(0);
      expect(after.saved).toBe(1);
      expect(after.comments[0].likes).toBe(1);
      await api(other, 'Delete', { kind: 'comment', id: reply.id });
      expect((await state(p)).posts.find((t) => t.id === id).comments).toEqual([]);
      await api(p, 'Read', { id: 1 });
      expect((await state(p)).alerts[0]).toBe(0);
    });
  },
  'server.chat': async ({ p, goto }) => {
    await login(p, 4);
    await goto('/notification/5');
    await peer(p, async (other) => {
      await login(other, 5);
      await other.goto(new URL('/notification/4', p.url()).href);
      await expect(other.locator('.composer')).toBeVisible();
      await p.locator('.composer textarea').fill('双窗口实时私信');
      await click(p, '发送');
      await expect(other.locator('.log')).toContainText('双窗口实时私信', { timeout: 9000 });
      await api(other, 'Conversation', { kind: 'clear', id: 4 });
      expect((await state(other)).chats[4]).toEqual([]);
      expect((await state(p)).chats[5].at(-1).text).toBe('双窗口实时私信');
      await api(other, 'Preferences', { privacy: { 允许私信: '禁止私信' } });
      await api(p, 'Message', { id: 5, body: '不应送达' }, 403);
    });
  },
  'server.profile': async ({ p }) => {
    await sign(p, 6);
    await api(p, 'UpdateProfile', {
      name: '编辑者',
      bio: '临时简介',
      dept: '音乐部',
      links: [{ label: '网站', url: 'https://example.com' }],
    });
    await api(
      p,
      'UpdateProfile',
      { name: '危险链接', links: [{ label: '链接', url: 'javascript:void(0)' }] },
      400,
    );
    await api(p, 'Follow', { id: 8, enabled: true });
    await api(p, 'Remark', { id: 8, text: '摄影同学' });
    await api(p, 'Preferences', { privacy: { 我的关注: '隐藏' }, settings: { 收到私信: false } });
    expect((await state(p)).memo[8]).toBe('摄影同学');
    await sign(p, 8);
    const db = await state(p);
    expect(db.fans).toContain(6);
    expect(db.memo[8]).toBeUndefined();
    const person = db.people.find((u) => u.id === 6);
    expect(person.name).toBe('编辑者');
    expect(person.lists.我的关注).toBeNull();
  },
  'server.moderate': async ({ p }) => {
    await sign(p, 7);
    const { id } = await api(p, 'Publish', { ...article, title: '待处理作品' });
    await sign(p, 8);
    await api(p, 'Report', { kind: '帖子', target: id, reason: '其他', description: '联调检查' });
    expect((await state(p)).reports).toHaveLength(0);
    await sign(p, 2);
    const report = (await state(p)).reports.find((r) => r.target === id);
    await api(p, 'ReviewReport', { id: report.id, approve: true }, 400);
    await api(p, 'ReviewReport', { id: report.id, approve: true, reason: '处理联调作品' });
    await sign(p, 8);
    const after = await state(p);
    expect(after.posts.some((t) => t.id === id)).toBe(false);
    expect(after.announcements.join()).toContain('处理联调作品');
  },
  'server.roles': async ({ p }) => {
    await sign(p, 9);
    await api(p, 'Apply', { description: '认证标签', reason: '审核测试' });
    await api(p, 'Apply', { description: '新标签', reason: '更新申请' });
    await sign(p, 2);
    const pending = (await state(p)).applications.filter((a) => a.user === 9);
    expect(pending).toHaveLength(1);
    await api(p, 'ReviewApplication', { id: pending[0].id, approve: true });
    await api(p, 'ChangeRoles', { users: [9], role: '管理员' }, 403);
    await sign(p, 10);
    await api(p, 'ChangeRoles', { users: [9, 10], role: '管理员' }, 403);
    expect((await state(p)).people.find((u) => u.id === 9).role).toBe('社团成员');
    await api(p, 'ChangeRoles', { users: [9], role: '管理员' });
    await sign(p, 9);
    expect((await state(p)).people.find((u) => u.id === 9)).toMatchObject({
      credential: '新标签',
      role: '管理员',
    });
    await api(p, 'Activity');
    expect((await api(p, 'Stats')).activeUsers).toBeGreaterThan(0);
  },
  'server.group': async ({ p }) => {
    await sign(p, 10);
    const names = ['联调分区'];
    await api(p, 'EditGroup', { action: 'add', zones: true, names });
    await api(p, 'EditGroup', { action: 'add', zones: true, names }, 400);
    await sign(p, 3);
    await api(p, 'Draft', { ...article, zone: names[0] });
    await sign(p, 10);
    await api(p, 'EditGroup', { action: 'rename', zones: true, names, destination: '临时分区' });
    const { id } = await api(p, 'Publish', { ...article, zone: '临时分区' });
    await api(p, 'EditGroup', { action: 'delete', zones: true, names: ['临时分区'], destination: '摄影' });
    await api(p, 'EditGroup', { action: 'rename', zones: false, names: ['摄影部'], destination: '影像部' });
    await sign(p, 3);
    const data = await state(p);
    expect(data.drafts[0].zone).toBe('摄影');
    expect(data.posts.find((t) => t.id === id).zone).toBe('摄影');
    expect(data.people.find((u) => u.id === 1).dept).toBe('影像部');
  },
  'server.site': async ({ p }) => {
    await sign(p, 10);
    const { site, activities, departments } = await state(p);
    const form = { site: { ...site, heading: '本地社团' }, activities, departments };
    await api(p, 'EditSite', { ...form, draft: true });
    expect((await state(p)).siteDraft.site.heading).toBe('本地社团');
    expect((await state(p)).site.heading).toBe(site.heading);
    await api(p, 'EditSite', form);
    await api(p, 'Announce', { text: '联调通知' });
    await sign(p, 1);
    const data = await state(p);
    expect(data.site.heading).toBe('本地社团');
    expect(data.announcements).toContain('联调通知');
    expect(data.alerts[3]).toBeGreaterThan(0);
    await api(p, 'EditSite', form, 403);
    await sign(p, 10);
    await api(p, 'Announce', { id: data.announcementIds[data.announcements.indexOf('联调通知')] });
    expect((await state(p)).announcements).not.toContain('联调通知');
  },
  'server.media': async ({ p }) => {
    await sign(p, 3);
    const data = readFileSync('static/images/1.webp'),
      key = randomUUID().replaceAll('-', '').repeat(2);
    const send = async (offset, end) => {
      const res = await p.request.put(
        new URL('/api/uploads/' + key + '?size=' + data.length + '&offset=' + offset, p.url()).href,
        { headers: { 'Content-Type': 'image/webp', 'X-Shining': '1' }, data: data.subarray(offset, end) },
      );
      expect(res.status()).toBe(200);
      return res.json();
    };
    expect((await send(0, 100)).offset).toBe(100);
    expect((await send(0, 100)).offset).toBe(100);
    const { src } = await send(100, data.length);
    const file = new URL(src, p.url()).href;
    expect((await (await p.request.get(file)).body()).equals(data)).toBe(true);
    await sign(p, 4);
    expect((await p.request.get(file)).status()).toBe(404);
    await api(p, 'Publish', { ...article, media: [{ src }] }, 403);
    await sign(p, 3);
    await api(p, 'Publish', { ...article, media: [{ src }] });
    await api(p, 'SignOut');
    expect((await (await p.request.get(file)).body()).equals(data)).toBe(true);
  },
  'server.video': async ({ p }) => {
    await sign(p, 5);
    const { execFileSync } = await import('node:child_process');
    const { default: ffmpeg } = await import('@ffmpeg-installer/ffmpeg');
    const data = execFileSync(
      process.env.FFMPEG_PATH || ffmpeg.path,
      [
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=c=blue:s=96x96:d=1',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        'frag_keyframe+empty_moov',
        '-f',
        'mp4',
        'pipe:1',
      ],
      { windowsHide: true },
    );
    const key = randomUUID().replaceAll('-', '').repeat(2);
    const upload = await p.request.put(
      new URL('/api/uploads/' + key + '?size=' + data.length + '&offset=0', p.url()).href,
      { headers: { 'Content-Type': 'video/mp4', 'X-Shining': '1' }, data },
    );
    expect(upload.status()).toBe(200);
    const file = await p.request.get(new URL((await upload.json()).src, p.url()).href, {
      headers: { Range: 'bytes=0-15' },
    });
    expect(file.status()).toBe(206);
    expect(file.headers()['content-type']).toBe('video/mp4');
    expect((await file.body()).subarray(4, 8).toString()).toBe('ftyp');
  },
  'server.ban': async ({ p }) => {
    await api(p, 'SignIn', { invite: 'SHINING', qq: '202612172' });
    const target = (await state(p)).me;
    await peer(p, async (other) => {
      await sign(other, 7);
      await api(other, 'Report', { kind: '用户', target, reason: '其他', description: '验证临时封禁' });
      await sign(other, 2);
      const report = (await state(other)).reports.find((r) => r.kind === '用户' && r.target === target);
      await api(other, 'ReviewReport', {
        id: report.id,
        approve: true,
        reason: '联调封禁',
        duration: '1 天',
      });
      expect((await state(p)).logged).toBe(false);
      await api(p, 'Publish', article, 401);
      await api(p, 'SignIn', { account: target }, 400);
    });
  },
  'server.feed': async ({ p }) => {
    await sign(p, 1);
    const first = await api(p, 'Feed', { sort: '最新', limit: 3 });
    const second = await api(p, 'Feed', { sort: '最新', limit: 3, cursor: first.cursor });
    expect(new Set([...first.ids, ...second.ids]).size).toBe(6);
    expect((await api(p, 'Feed', { keyword: '海风与耳机', zone: '绘画' })).ids).toEqual([1]);
    expect((await api(p, 'Feed', { keyword: '海风与耳机', zone: '摄影' })).ids).toEqual([]);
  },
};
