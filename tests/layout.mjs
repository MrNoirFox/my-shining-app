import { launch } from './browser.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const errors = [];
try {
  for (const width of [390, 1024, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 844 } });
    await p.addInitScript(() => {
      window.__SHINING_MOCK__ = true;
    });
    p.on('pageerror', (e) => errors.push(e.message));
    for (const route of [
      '/',
      '/notification',
      '/release',
      '/management',
      '/profile',
      '/profile/1',
      '/post/1',
      '/site',
    ]) {
      await p.goto((process.env.BASE_URL || 'http://localhost:5173') + route);
      await p.waitForSelector(
        route === '/site' ? 'header.ready' : route.includes('post') ? '.actions' : 'main',
      );
      await p.waitForTimeout(350);
      const overflowing = await p.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.strip,.scroll'))
          .map((e) => e.tagName + '.' + e.className)
          .slice(0, 4),
      );
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
        errors.push([width, route, overflowing]);
    }
    console.log(width, 'checked');
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
