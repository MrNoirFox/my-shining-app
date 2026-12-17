import { launch } from './browser.mjs';
import { expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const browser = await launch();
const url = process.env.BASE_URL || 'http://localhost:5173';
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const tokens = [
    ...new Set(
      [...readFileSync('src/styles/tokens.css', 'utf8').matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]),
    ),
  ].sort();
  for (const address of [url + '/showcase.html', pathToFileURL('showcase.html').href]) {
    await p.goto(address);
    const shown = [];
    await expect(p.getByRole('tab')).toHaveCount(7);
    for (const tab of await p.getByRole('tab').all()) {
      await tab.click();
      shown.push(...(await p.locator('article button').allTextContents()));
      expect(
        await p
          .locator('article code')
          .evaluateAll((nodes) => nodes.every((n) => n.textContent.trim().length > 0)),
      ).toBeTruthy();
      expect(
        await p
          .locator('.demo')
          .evaluateAll((nodes) => nodes.every((n) => n.offsetHeight <= 115 && n.firstElementChild)),
      ).toBeTruthy();
    }
    expect(shown.sort()).toEqual(tokens);
    await p.locator('#search').fill('--surface');
    await expect(p.locator('article')).toHaveCount(2);
    await p.locator('#theme').click();
    await expect(p.locator('html')).toHaveAttribute('data-dark', 'true');
    await p.setViewportSize({ width: 390, height: 844 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await p.setViewportSize({ width: 1440, height: 900 });
    console.log(address, tokens.length, 'tokens OK');
  }
  p.setDefaultTimeout(9000);
  const open = (path) => p.goto(url + '/tests' + path);
  await open('');
  const frame = p.frameLocator('iframe');
  const title = frame.locator('article .title');
  const view = (name) => p.getByRole('radio', { name });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const label = (name) => p.getByLabel(name, { exact: true });
  await expect(title).toHaveText('海风与耳机｜夏日色彩练习');
  await label('标题').fill('预览 · 社团活动');
  await expect(title).toHaveText('预览 · 社团活动');
  await button('重置示例').click();
  await expect(title).toHaveText('海风与耳机｜夏日色彩练习');
  await label('选择场景').selectOption('scenario.home.words');
  await expect(frame.locator('.words')).toContainText('列车钻出隧道');
  await label('容器宽度').selectOption('390');
  await expect.poll(() => frame.locator('body').evaluate(() => innerWidth)).toBe(390);
  await p.getByRole('combobox',{name:/主题/}).selectOption('深色');
  await expect(frame.locator('html')).toHaveAttribute('data-dark', 'true');
  await label('搜索对象').fill('官网编辑器');
  await p.getByTitle('官网编辑器', { exact: true }).click();
  await p.evaluate(() => localStorage.setItem('site-draft', '{"test":"preview isolation"}'));
  await frame.getByLabel('社团名称').fill('独立预览');
  await frame.getByRole('button', { name: '保存草稿', exact: true }).click();
  expect(await p.evaluate(() => localStorage.getItem('site-draft'))).toBe('{"test":"preview isolation"}');
  await p.evaluate(() => localStorage.removeItem('site-draft'));
  await view('覆盖分析').click();
  await label('覆盖情况').selectOption('未覆盖');
  await label('搜索覆盖项').fill('release.retry');
  const gap = p.locator('.workRow').filter({ hasText: '必要场景' });
  await gap.locator('summary').click();
  await expect(gap).toContainText('单分片自动重试');
  await gap.getByText('查看回归').click();
  await expect(p.locator('.regSheet')).toContainText('此场景还没有检查项');
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 390, height: 844 });
  await open('?tab=preview&object=card');
  await expect(title).toBeVisible();
  await p.getByTitle('展开侧栏').click();
  await expect(view('功能预览')).toBeVisible();
  await button('关闭导航').click({ position: { x: 370, y: 120 } });
  await button('展开参数面板').click();
  await button('收起参数面板').click();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await p.setViewportSize({ width: 1440, height: 900 });
  await open('?tab=regression&object=card&detail=scenario.home.like');
  await expect(p.locator('.regUnit')).toHaveCount(2);
  console.log('Preview, coverage, regression, mobile UI OK');
  if (process.argv.includes('--execute')) {
    const run = async (button, full = false) => {
      const response = p.waitForResponse(
        (r) => r.url().endsWith('/__regression/' + (full ? 'full' : 'checks')),
        { timeout: 480000 },
      );
      await button.click();
      const res = await response;
      const data = await res.json();
      expect(res.ok(), data.message).toBeTruthy();
      const failed = data.results.filter((r) => r.kind !== 'visual' && r.status !== 'ok');
      console.log(
        data.runId,
        data.results.length,
        'checks',
        failed.map((r) => r.checkId),
      );
      expect(failed).toEqual([]);
      return data;
    };
    const scene = await run(p.locator('.regSheetFoot .regPrimary'));
    expect(scene.results.map((r) => r.checkId).sort()).toEqual(['home.like.check', 'home.like.image']);
    await expect(button('批准本次截图为基线')).toBeVisible();
    const single = await run(p.locator('.regUnit').filter({ hasText: '帖子点赞可逆' }).locator('.regRunOne'));
    expect(single.results.map((r) => r.checkId)).toEqual(['home.like.check']);
    expect(single.runId).not.toBe(scene.runId);
    await p.keyboard.press('Escape');
    const group = await run(button('运行本组'));
    expect(group.results.map((r) => r.checkId).sort()).toEqual([
      'home.count.check',
      'home.like.check',
      'home.like.image',
      'home.words.check',
    ]);
    const all = await run(button('运行全量回归'), true);
    expect(all.results.filter((r) => r.kind !== 'visual')).toHaveLength(all.coverage.validCases);
    expect(all.reports[0].runId).toBe(all.runId);
    await expect(button('返回执行记录')).toBeVisible({ timeout: 12000 });
    await button('返回执行记录').click();
    await button('查看报告').first().click();
    await expect(button('返回执行记录')).toBeVisible();
    await expect(button('批准本次截图为基线')).toHaveCount(0);
    console.log('Report reopened', all.reports[0]);
  }
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}
