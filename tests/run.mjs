import { expect } from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { audit, catalog, cases, actions, scenarios, groups, objects, requirements } from './adapter.mjs';
const [mode, filter, requestedChecks] = process.argv.slice(2);
const gaps = audit();
if (mode === 'audit') {
  const mutations = [
    (s) => s.scenarios.pop(),
    (s) => (s.objects[0].groupId = 'unknown'),
    (s) => (s.scenarios[0].checks[0].caseId = 'unknown'),
    (s) => (s.scenarios.filter((r) => r.checks.length)[1].checks[0].caseId = s.cases[0].id),
    (s) => (s.scenarios[1].id = s.scenarios[0].id),
    (s) => (s.scenarios[0].checks = []),
    (s) => (s.cases[0].assertions = [' ']),
    (s) => (s.objects = s.objects.filter((o) => o.groupId !== 'notification')),
    (s) => s.requirements.shift(),
  ];
  for (const change of mutations) {
    const copy = structuredClone(catalog);
    change(copy);
    assert.throws(() => audit(copy));
  }
  const extra = structuredClone(catalog);
  extra.requirements.push({ ...extra.requirements[0], id: 'extra' });
  assert(audit(extra).some((r) => r.id === 'extra'));
  console.log(
    groups.filter((g) => !g.parentId).length,
    'domains',
    objects.length,
    'objects',
    scenarios.length,
    'scenes',
    requirements.length,
    'rules',
    cases.length,
    'cases',
    gaps.length,
    'gaps, 10 negative controls OK',
  );
  for (const r of gaps) console.log('未覆盖', r.id, r.title);
  if (gaps.some((r) => !scenarios.find((s) => s.id === r.sceneId)?.gap)) process.exitCode = 1;
  process.exit();
}
const current = 'test-results/current.json',
  base = 'tests/baselines/';
if (mode === 'approve') {
  const run = JSON.parse(fs.readFileSync(current));
  assert(run.images.includes(filter) && process.argv[4] === '--human-approved');
  fs.mkdirSync(base, { recursive: true });
  fs.copyFileSync(run.folder + '/' + filter + '.png', base + filter + '.png');
  console.log('已保存人工基线，请重新执行全量回归');
  process.exit();
}
const checkIds = requestedChecks?.split(',');
const selected = cases.filter((c) => {
  if (!filter) return true;
  if (mode === 'group') return filter.split(',').includes(c.id);
  const scene = scenarios.find((s) => s.key === c.id);
  const group = objects.find((o) => o.id === scene.objectId).groupId;
  return (
    c.id === filter ||
    c.id.startsWith(filter + '.') ||
    filter === scene.objectId ||
    filter === group ||
    groups.some((g) => g.id === group && g.parentId === filter)
  );
});
assert(selected.length, '未找到用例');
const folder = 'test-results/' + Date.now(),
  results = selected.map(({ id }) => ({ id, status: 'pending' })),
  images = [],
  evidence = {};
fs.mkdirSync(folder, { recursive: true });
const snapshot = () => JSON.stringify({ folder, results, images, evidence, checkIds });
fs.writeFileSync(current, snapshot());
const stack = selected.some((c) => c.id.startsWith('server.'))
  ? await (await import('../scripts/test-stack.mjs')).testStack()
  : null;
const browser = await launch();
try {
  for (const r of results) {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    });
    const errors = [];
    const live = r.id.startsWith('server.');
    if (!live)
      await p.addInitScript(() => {
        window.__SHINING_MOCK__ = true;
      });
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(live ? 12000 : 4500);
    const btn = (name) => p.getByRole('button', { name, exact: true }).first();
    const check = (text) => expect(p.getByText(text, { exact: true }).first()).toBeVisible();
    const snap = async () => {
      if (mode !== 'full' && mode !== 'group') return;
      if (mode === 'group' && requestedChecks && !requestedChecks.split(',').includes(r.id + '.image'))
        return;
      await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
      const file = r.id + '.png',
        actual = await p.screenshot({ path: folder + '/' + file, animations: 'disabled' });
      images.push(r.id);
      if (!fs.existsSync(base + file)) {
        evidence[r.id].visual = 'blocked';
        return;
      }
      const baseline = fs.readFileSync(base + file);
      fs.copyFileSync(base + file, folder + '/' + r.id + '.baseline.png');
      if (!actual.equals(baseline)) {
        evidence[r.id].visual = 'fail';
        const diff = await p.evaluate(
          async (src) => {
            const c = document.createElement('canvas');
            c.width = innerWidth;
            c.height = innerHeight;
            const ctx = c.getContext('2d');
            for (const data of src) {
              const i = new Image();
              i.src = 'data:image/png;base64,' + data;
              await i.decode();
              ctx.drawImage(i, 0, 0);
              ctx.globalCompositeOperation = 'difference';
            }
            return c.toDataURL().split(',')[1];
          },
          [actual.toString('base64'), baseline.toString('base64')],
        );
        fs.writeFileSync(folder + '/' + r.id + '.diff.png', Buffer.from(diff, 'base64'));
      } else evidence[r.id].visual = 'pass';
    };
    const start = Date.now(),
      data = (evidence[r.id] = {});
    try {
      if (!live) await p.clock.setFixedTime(new Date('2026-12-16T05:00:00Z'));
      await p.goto(live ? stack.url : process.env.BASE_URL || 'http://localhost:5173');
      const scene = scenarios.find((s) => s.key === r.id);
      const goto = (path) => p.goto(new URL(path, p.url()).href);
      const preview = async () => {
        await goto('/tests?tab=preview&object=' + scene.objectId + '&scene=' + scene.id);
        const frame = p.frameLocator('iframe');
        await frame.locator('[data-live-preview]').waitFor({ state: 'attached', timeout: 12000 });
        return frame;
      };
      await actions.get(r.id)({
        p,
        goto,
        preview,
        args: scene.args,
        click: (n) => btn(n).click(),
        check,
        btn,
        expect,
        snap,
      });
      assert.deepEqual(errors, []);
      if (mode === 'full')
        await ((await p.locator('iframe.shPreview').count()) ? p.locator('iframe.shPreview') : p).screenshot({
          path: folder + '/' + r.id + '.scene.png',
          animations: 'disabled',
        });
      data.functional = 'pass';
      r.status = data.visual || 'pass';
    } catch (e) {
      r.status = data.functional = 'fail';
      data.error = e.message;
      console.error(r.id, e.message.slice(0, 480), errors);
      await p.screenshot({ path: folder + '/' + r.id + '.error.png' }).catch(() => {});
    } finally {
      data.at = Date.now();
      data.ms = data.at - start;
      await p.close();
      console.log(r.id, r.status);
      fs.writeFileSync(current, snapshot());
    }
  }
} finally {
  await browser.close();
  await stack?.close();
  if (mode === 'full' && !filter)
    fs.writeFileSync(
      folder + '/report.json',
      JSON.stringify({ folder, results, images, evidence, catalog }),
      { flag: 'wx' },
    );
}
if (results.some((r) => r.status !== 'pass')) process.exitCode = 1;
