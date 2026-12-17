import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const files = (dir) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => path.join(f.parentPath, f.name));
const css = fs.readFileSync('src/styles/tokens.css', 'utf8');
const tokens = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((x) => x[1]));
const labStyles = [...files('src/lab/test-page/styles'), ...files('src/lab/styles')]
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');
const labVars = new Set([...labStyles.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
for (const [, name] of labStyles.matchAll(/var\((--[\w-]+)/g))
  assert(labVars.has(name) || labStyles.includes('var(' + name + ','), '工作台缺少变量 ' + name);
for (const f of files('src').filter(
  (x) => x.endsWith('.css') && !x.startsWith(path.join('src', 'lab')) && !x.endsWith('tokens.css'),
)) {
  const source = fs.readFileSync(f, 'utf8');
  const styles = source;
  for (const [, token] of styles.matchAll(/var\((--[\w-]+)/g))
    assert(tokens.has(token) || new RegExp(token + '\\s*:').test(styles), f + ' 未定义 ' + token);
  assert(
    !/(#[a-f\d]{3,8}\b|\d+(\.\d+)?(px|rem|ms)\b|rgba?\()/i.test(styles.replace(/@media[^{]+/g, '')),
    f + ' 样式存在未令牌化的值',
  );
}
const docs = files('docs/agents');
for (const f of docs) {
  const source = fs.readFileSync(f, 'utf8');
  for (const [, to] of source.matchAll(/\]\(([^)]+)\)/g))
    assert(fs.existsSync(path.resolve(path.dirname(f), to)), f + ' 链接失效 ' + to);
  for (const [, to] of source.matchAll(/`((?:src|tests)\/[^\s`]+)`/g)) assert(fs.existsSync(to), to);
}
for (const name of fs.readdirSync('src/page'))
  for (const index of ['docs/agents/index.md', 'docs/agents/page/index.md'])
    assert(fs.readFileSync(index, 'utf8').includes(name + '/index.md'));
console.log(tokens.size, 'tokens,', docs.length, 'knowledge files OK');
