import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

export const root = path.join(os.homedir(), '.shining-app-gpt');
export function secret(name) {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const file = path.join(root, name);
  if (!fs.existsSync(file))
    fs.writeFileSync(file, randomBytes(24).toString('hex'), { flag: 'wx', mode: 0o600 });
  return fs.readFileSync(file, 'utf8').trim();
}
function run(file, args, allow = false) {
  const r = spawnSync(file, args, {
    windowsHide: true,
    encoding: 'utf8',
    stdio: args.includes('start') ? 'ignore' : 'pipe',
  });
  if (r.error) throw r.error;
  if (r.status !== 0 && !allow)
    throw Error(r.stderr || r.stdout || 'PostgreSQL 启动失败，请检查 ' + path.join(root, 'pg.log'));
  return r.status;
}
export async function database(test = false, stop = false) {
  const bin = await import(
    '@embedded-postgres/' + (process.platform === 'win32' ? 'windows' : process.platform) + '-' + process.arch
  );
  const pw = secret('pg-password'),
    dir = path.join(root, 'postgres'),
    port = 55432;
  const ctl = (...args) => run(bin.pg_ctl, ['-D', dir, ...args]);
  if (stop) {
    ctl('stop', '-m', 'fast');
    return;
  }
  if (!fs.existsSync(path.join(dir, 'PG_VERSION'))) {
    run(bin.initdb, [
      '-D',
      dir,
      '-U',
      'shining',
      '--encoding=UTF8',
      '--locale=C',
      '--auth=scram-sha-256',
      '--pwfile=' + path.join(root, 'pg-password'),
    ]);
  }
  if (run(bin.pg_ctl, ['-D', dir, 'status'], true) !== 0)
    ctl('start', '-l', path.join(root, 'pg.log'), '-o', '-p ' + port + ' -h 127.0.0.1', '-w');
  const client = new pg.Client({
    user: 'shining',
    host: '127.0.0.1',
    port,
    password: pw,
    database: 'postgres',
  });
  await client.connect();
  try {
    for (const name of ['shining_dev', 'shining_test']) {
      if (!(await client.query('select 1 from pg_database where datname=$1', [name])).rowCount)
        await client.query('CREATE DATABASE ' + name);
    }
    console.log(
      'PostgreSQL ' +
        (await client.query('show server_version')).rows[0].server_version +
        ' · 127.0.0.1:' +
        port +
        ' · shining_dev / shining_test',
    );
  } finally {
    await client.end();
  }
  return (
    'postgresql://shining:' +
    pw +
    '@127.0.0.1:' +
    port +
    '/' +
    (test ? 'shining_test' : 'shining_dev') +
    '?sslmode=disable'
  );
}
if (process.argv[1] === path.resolve('scripts/database.mjs'))
  await database(false, process.argv.includes('--stop'));
