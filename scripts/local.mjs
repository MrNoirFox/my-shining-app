import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { database, root, secret } from './database.mjs';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createServer } from 'node:net';
async function checkPort(port) {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}
import { randomBytes } from 'node:crypto';
const exe = process.platform === 'win32' ? '.exe' : '';
const bin = path.resolve('.local/bin');
const children = new Set();
function start(file, args, env) {
  const child = spawn(file, args, { stdio: 'inherit', windowsHide: true, env });
  children.add(child);
  child.on('exit', () => children.delete(child));
  return child;
}
function stop() {
  for (const child of children) child.kill();
}
process.on('exit', stop);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
async function ready(url, child) {
  for (let n = 0; n < 150; n++) {
    if (child.exitCode !== null) throw Error('服务异常退出 ' + url);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(600) });
      if (res.ok) return;
    } catch {}
    await delay(200);
  }
  throw Error('等待服务超时 ' + url);
}
export async function launchLocal({ test = false, migrate = false } = {}) {
  const port = test ? 18000 : 8000;
  if (!migrate) await checkPort(port);
  if (test) {
    await checkPort(15173);
    await checkPort(19010);
  }
  const schema = test ? 'test_' + randomBytes(8).toString('hex') : 'public';
  const dsn = process.env.DATABASE_URL && !test ? process.env.DATABASE_URL : await database(test);
  let client;
  if (test) {
    client = new pg.Client({ connectionString: dsn });
    await client.connect();
    await client.query('create schema ' + schema);
  }
  const url = new URL(dsn);
  if (test) url.searchParams.set('search_path', schema);
  mkdirSync(bin, { recursive: true });
  const built = path.join(bin, (test ? 'shining-test' : 'shining') + exe);
  const env = {
    ...process.env,
    SHINING_MODE: 'local',
    SHINING_PORT: String(port),
    DATABASE_URL: url.href,
    FFMPEG_PATH: process.env.FFMPEG_PATH || ffmpeg.path,
    MEDIA_ROOT: path.join(root, test ? schema : 'media'),
  };
  const command = (args) => execFileSync('go', args, { cwd: 'server', windowsHide: true, stdio: 'inherit' });
  command(['build', '-o', built, '.']);
  if (migrate) {
    execFileSync(built, ['migrate'], { env, stdio: 'inherit', windowsHide: true });
    return;
  }
  const minio = path.join(bin, 'minio' + exe);
  if (!test && !env.S3_ENDPOINT && process.env.MEDIA_DRIVER !== 'disk' && !existsSync(minio)) {
    console.log('Building local MinIO (first run)…');
    execFileSync('go', ['install', 'github.com/minio/minio@v0.0.0-20251015172955-9e49d5e7a648'], {
      env: { ...process.env, GOBIN: bin, GOMAXPROCS: '4' },
      stdio: 'inherit',
      windowsHide: true,
    });
  }
  if (test) {
    delete env.S3_ENDPOINT;
    env.SHINING_INVITE = 'SHINING';
    env.S3_TLS = 'false';
    env.S3_BUCKET = 'shining-test';
  }
  let objectStore;
  if (!env.S3_ENDPOINT && existsSync(minio) && process.env.MEDIA_DRIVER !== 'disk') {
    const key = secret('minio-key');
    const address = test ? '127.0.0.1:19010' : '127.0.0.1:19000';
    const consoleAddress = test ? '127.0.0.1:19011' : '127.0.0.1:19001';
    const m = (objectStore = start(
      minio,
      [
        'server',
        test ? path.join(env.MEDIA_ROOT, 'minio') : path.join(root, 'minio'),
        '--address',
        address,
        '--console-address',
        consoleAddress,
      ],
      {
        ...process.env,
        MINIO_ROOT_USER: 'shining-local',
        MINIO_ROOT_PASSWORD: key,
        MINIO_BROWSER_REDIRECT_URL: 'http://' + consoleAddress,
        MINIO_BROWSER: test ? 'off' : 'on',
        MINIO_UPDATE: 'off',
      },
    ));
    await ready('http://' + address + '/minio/health/ready', m);
    Object.assign(env, { S3_ENDPOINT: address, S3_ACCESS_KEY: 'shining-local', S3_SECRET_KEY: key });
  }
  const base = 'http://127.0.0.1:' + port;
  const api = start(built, [], env);
  await ready(base + '/api/health', api);
  console.log('Media:', env.S3_ENDPOINT || env.MEDIA_ROOT);
  return {
    base,
    api,
    client,
    schema,
    async close() {
      api.kill();
      objectStore?.kill();
      if (client) {
        await client.query('DROP SCHEMA ' + schema + ' CASCADE');
        await client.end();
        if (/^test_[0-9a-f]{16}$/.test(schema) && path.dirname(env.MEDIA_ROOT) === root)
          rmSync(env.MEDIA_ROOT, { force: true, recursive: true, maxRetries: 4 });
      }
    },
  };
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const mode = process.argv[2];
  const app = await launchLocal({ migrate: mode === 'migrate' });
  if (app) {
    app.api.on('exit', () => process.exit(1));
    if (mode !== 'api') {
      const web = start(process.execPath, ['node_modules/vite/bin/vite.js', '--strictPort'], process.env);
      web.on('exit', (code) => process.exit(code ?? 0));
    }
  }
}
