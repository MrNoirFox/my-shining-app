import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
const cache = path.join(process.env.LOCALAPPDATA || '.', 'ms-playwright');
const local =
  fs.existsSync(cache) &&
  fs
    .readdirSync(cache)
    .filter((d) => /^chromium-\d+$/.test(d))
    .reverse()
    .map((d) => path.join(cache, d, 'chrome-win64/chrome.exe'))
    .find((f) => fs.existsSync(f));
export const launch = () =>
  chromium.launch({ executablePath: process.env.CHROMIUM_PATH || local || undefined });
