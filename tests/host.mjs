// Local Vite workbench adapter.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { cases, scenarios, audit } from './adapter.mjs';
import { snapshot, report, summarize } from './snapshot.mjs';
const base = 'test-results/',
  current = base + 'current.json';
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const ids = () =>
  fs.existsSync(base)
    ? fs
        .readdirSync(base)
        .filter((i) => /^\d+$/.test(i) && fs.existsSync(base + i + '/report.json'))
        .sort()
        .reverse()
    : [];
const latest = () => (fs.existsSync(current) ? read(current) : { results: [], evidence: {}, folder: '' });

function load() {
  audit();
  return snapshot(
    latest(),
    ids().map((id) => summarize(read(base + id + '/report.json'))),
  );
}
let busy = false;
async function execute(origin, kind, keys) {
  if (busy) throw Error('已有任务正在运行');
  const all = scenarios.flatMap((s) => s.checks);
  const selected = [
    ...new Set(
      keys.map((k) =>
        kind === 'checks' ? all.find((c) => c.id === k)?.caseId : cases.find((c) => c.id === k)?.id,
      ),
    ),
  ];
  if (kind !== 'full' && (!selected.length || selected.includes(undefined))) throw Error('未知用例');
  const before = latest().folder;
  busy = true;
  try {
    await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          'tests/run.mjs',
          ...(kind === 'full'
            ? ['full']
            : ['group', selected.join(','), kind === 'checks' ? keys.join(',') : '']),
        ],
        { windowsHide: true, env: { ...process.env, BASE_URL: origin }, stdio: 'inherit' },
      );
      child.on('error', reject);
      child.on('close', resolve);
    });
    const run = latest();
    if (
      run.folder === before ||
      run.results.some((r) => r.status === 'pending') ||
      (kind === 'full' && !fs.existsSync(run.folder + '/report.json'))
    )
      throw Error('执行中断，请检查开发服务器日志');
    return load();
  } finally {
    busy = false;
  }
}
function install(server) {
  server.middlewares.use('/__regression', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const send = (data, code = 200) => {
      res.statusCode = code;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
    };
    try {
      const host = req.headers.host,
        origin = 'http://' + host;
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
        !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
        (req.headers.origin && req.headers.origin !== origin)
      )
        return send({ message: '仅允许本机访问' }, 403);
      const parts = new URL(req.url, origin).pathname.slice(1).split('/'),
        [route, id, file] = parts;
      if (req.method === 'GET') {
        if (route === 'snapshot') return send(load());
        if (route === 'report' && ids().includes(id)) return send(report(read(base + id + '/report.json')));
        if (route === 'progress') {
          const rows = latest().results;
          return send({
            running: busy,
            total: rows.length,
            done: rows.filter((r) => r.status !== 'pending').length,
            caseId: rows.find((r) => r.status === 'pending')?.id ?? null,
          });
        }
        if (
          (route === 'image' &&
            /^\d+$/.test(id) &&
            cases.some((c) =>
              ['.png', '.scene.png', '.diff.png', '.baseline.png', '.error.png'].some(
                (ext) => file === c.id + ext,
              ),
            )) ||
          (route === 'baseline' && cases.some((c) => c.id === id))
        ) {
          const name = route === 'image' ? base + id + '/' + file : 'tests/baselines/' + id + '.png';
          if (fs.existsSync(name)) {
            res.setHeader('Content-Type', 'image/png');
            return res.end(fs.readFileSync(name));
          }
        }
      } else if (
        req.method === 'POST' &&
        req.headers.origin === origin &&
        req.headers['content-type'] === 'application/json'
      ) {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 8192) throw Error('请求过长');
        }
        const data = JSON.parse(body);
        if (['full', 'checks', 'cases'].includes(route)) return send(await execute(origin, route, data));
        if (route === 'approve') {
          const run = latest(),
            key = data.caseId;
          if (
            busy ||
            !/^\d+$/.test(data.runId) ||
            run.folder !== base + data.runId ||
            !run.images?.includes(key) ||
            !cases.some((c) => c.id === key)
          )
            return send({ ok: false, message: '请重新执行此用例并确认当前截图' });
          fs.mkdirSync('tests/baselines', { recursive: true });
          fs.copyFileSync(run.folder + '/' + key + '.png', 'tests/baselines/' + key + '.png');
          return send({ ok: true });
        }
      }
      send({ message: '没有找到该记录' }, 404);
    } catch (error) {
      send({ message: error.message }, 400);
    }
  });
}
export function labHost() {
  return { name: 'shining-local-regression', configureServer: install, configurePreviewServer: install };
}
