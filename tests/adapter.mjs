import { liveTests } from './live.mjs';
import { account } from './account.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { groups, objects, inventory, requirements } from './inventory.mjs';
import { original } from './flows.mjs';
import { interactions } from './interactions.mjs';
import { administration } from './administration.mjs';
export { groups, objects, inventory, requirements };
export const actions = new Map();
for (const suite of [original, interactions, administration, account, liveTests])
  for (const [id, run] of Object.entries(suite)) {
    assert(!actions.has(id), '重复用例 ' + id);
    actions.set(id, run);
  }
export const cases = [...actions].map(([id]) => {
  const scene = inventory.find((s) => s.key === id);
  assert(scene, '用例缺少必要场景 ' + id);
  return {
    id,
    covers: ['rule.' + id, ...(id === 'home.like' ? ['rule.home.like.image'] : [])],
    assertions: [scene.note],
  };
});
const kindOf = (r) =>
  r.id.endsWith('.image') ? 'visual' : r.layer === 'interaction' ? 'interaction' : 'assertion';
export const scenarios = inventory.map((scene) => ({
  ...scene,
  checks: requirements
    .filter((rule) => rule.sceneId === scene.id)
    .flatMap((rule) =>
      cases
        .filter((c) => c.covers.includes(rule.id))
        .map((c) => {
          const kind = kindOf(rule);
          return {
            id: c.id + (kind === 'visual' ? '.image' : '.check'),
            caseId: c.id,
            ruleId: rule.id,
            kind,
            title: kind === 'visual' ? '首页视觉对比' : scene.label,
            source: c.id.startsWith('server.') ? '本地后端' : '本地模拟',
            steps: [{ action: scene.label, points: [rule.title] }],
          };
        }),
    ),
}));
export const catalog = { groups, objects, scenarios, requirements, cases };
function unique(list) {
  const seen = new Set();
  for (const x of list) {
    assert(x.id && !seen.has(x.id), '空或重复 ID ' + x.id);
    seen.add(x.id);
  }
  return seen;
}
export function audit(scope = catalog) {
  const { groups, objects, scenarios, requirements, cases } = scope;
  const domains = unique(groups),
    items = unique(objects),
    scenes = unique(scenarios),
    rules = unique(requirements),
    raw = unique(cases);
  assert(domains.size && items.size && rules.size);
  unique(scenarios.flatMap((s) => s.checks));
  for (const g of groups) {
    if (g.parentId) assert(domains.has(g.parentId));
    assert(
      objects.some((o) => o.groupId === g.id) || groups.some((h) => h.parentId === g.id),
      '空模块 ' + g.id,
    );
  }
  for (const o of objects)
    assert(
      domains.has(o.groupId) && scenarios.some((s) => s.objectId === o.id),
      '缺少对象归属或场景 ' + o.id,
    );
  for (const s of scenarios) {
    assert(items.has(s.objectId) && requirements.some((r) => r.sceneId === s.id), '无效场景 ' + s.id);
    for (const k of s.checks) {
      const r = requirements.find((x) => x.id === k.ruleId);
      assert(
        raw.has(k.caseId) &&
          r?.sceneId === s.id &&
          kindOf(r) === k.kind &&
          cases.find((c) => c.id === k.caseId).covers.includes(k.ruleId),
        '无效检查 ' + k.id,
      );
    }
  }
  for (const r of requirements) assert(scenes.has(r.sceneId) && r.title.trim(), '无效规则 ' + r.id);
  for (const c of cases) {
    const linked = scenarios.filter((s) => s.checks.some((k) => k.caseId === c.id));
    assert(linked.length === 1 && typeof actions.get(c.id) === 'function', '用例归属错误 ' + c.id);
    assert(
      c.assertions.length &&
        c.assertions.every((a) => a.trim()) &&
        c.covers.length &&
        new Set(c.covers).size === c.covers.length,
      '无有效断言 ' + c.id,
    );
    for (const id of c.covers)
      assert(
        rules.has(id) && linked[0].checks.some((k) => k.caseId === c.id && k.ruleId === id),
        '无效映射 ' + id,
      );
  }
  for (const id of actions.keys()) assert(raw.has(id), '漏登记用例 ' + id);
  return requirements.filter((r) => !cases.some((c) => c.covers.includes(r.id)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const run = existsSync('test-results/current.json')
    ? JSON.parse(readFileSync('test-results/current.json', 'utf8'))
    : null;
  const results = run?.results.filter((row) => cases.some((c) => c.id === row.id)) ?? [];
  console.log(JSON.stringify({ requirements, cases, results }));
}
