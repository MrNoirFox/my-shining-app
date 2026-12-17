import fs from 'node:fs';
import { catalog } from './adapter.mjs';
const status = (s) => (s === 'pass' ? 'ok' : s === 'fail' || s === 'blocked' ? s : 'todo');
function outcome(values) {
  if (values.includes('fail')) return 'fail';
  if (values.includes('blocked')) return 'blocked';
  return !values.length || values.includes('todo') ? 'todo' : 'ok';
}
const layer = { interaction: '交互', business: '业务规则', flow: '用户流程', display: '展示' };
const numberOf = (run) => run.folder?.split('/').pop() || null;
export function summarize(run) {
  const id = numberOf(run);
  const count = (s) => run.results.filter((r) => r.status === s).length;
  return {
    id,
    runId: id,
    at: Number(id),
    total: run.results.length,
    status: outcome(run.results.map((r) => status(r.status))),
    passed: count('pass'),
    failed: count('fail'),
    blocked: count('blocked'),
    durationMs: Object.values(run.evidence || {}).reduce((sum, e) => sum + (e.ms || 0), 0),
  };
}
function project(run, scope) {
  const runId = numberOf(run),
    results = [];
  const scenarios = scope.scenarios.map((s) => {
    const checks = s.checks;
    const states = checks.map((check) => {
      const key = check.caseId,
        e = run.evidence?.[key],
        image = check.kind === 'visual';
      const value = image ? e?.visual : e?.functional;
      if (!value || (run.checkIds && !run.checkIds.includes(check.id))) return 'todo';
      const asset = (ext) =>
        fs.existsSync(run.folder + '/' + key + ext)
          ? '/__regression/image/' + runId + '/' + key + ext
          : undefined;
      const message = image
        ? value === 'blocked'
          ? '缺少人工确认的视觉基线'
          : value === 'fail'
            ? '与人工基线不一致'
            : undefined
        : e.error;
      const visual = image
        ? { runId, actual: asset('.png'), baseline: asset('.baseline.png'), diff: asset('.diff.png') }
        : undefined;
      const result = image && (!visual.actual || !visual.baseline) ? 'blocked' : status(value);
      results.push({
        runId,
        checkId: check.id,
        caseId: key,
        kind: check.kind,
        status: result,
        ms: e.ms,
        at: e.at,
        message,
        visual,
        steps: [{ label: check.title, ok: result === 'ok', detail: message }],
      });
      return result;
    });
    const shot = s.key + '.scene.png';
    const sampleUrl =
      runId && fs.existsSync(run.folder + '/' + shot)
        ? '/__regression/image/' + runId + '/' + shot
        : undefined;
    return { ...s, sampleUrl, tags: [layer[s.layer]], status: outcome(states) };
  });
  return { runId, results, scenarios };
}
export function report(run) {
  const scope = run.catalog ?? catalog;
  const { results, scenarios } = project(run, scope);
  return {
    summary: summarize(run),
    rows: run.results.map((row) => {
      const scene = scenarios.find((s) => s.checks.some((k) => k.caseId === row.id));
      const obj = scope.objects.find((o) => o.id === scene?.objectId);
      const checks = results.filter((r) => r.caseId === row.id);
      return {
        caseId: row.id,
        status: status(row.status),
        groupName: obj?.name ?? '已归档',
        category: layer[scene?.layer] ?? '历史用例',
        label: scene?.label ?? row.id,
        message: checks.find((r) => r.message)?.message,
        results: checks,
        scene: scene ?? {
          id: row.id,
          label: row.id,
          note: '旧报告未保存场景',
          args: {},
          status: status(row.status),
          checks: [],
        },
      };
    }),
  };
}
// Roll up independent requirement rows. A passing result never creates a coverage row.
function coverage(scope, scenarios, results) {
  const rows = [];
  function add(type, item, children, refs, reason) {
    const ids = [...new Set(children.flatMap((c) => c.caseIds))];
    const complete = children.length > 0 && children.every((c) => c.coverage === '已覆盖');
    const missing = children.filter((c) => c.coverage !== '已覆盖').length;
    const row = {
      scope: type,
      id: item.id,
      title: item.name ?? item.label ?? item.title,
      source: item.source,
      ...refs,
      coverage: complete ? '已覆盖' : ids.length ? '部分覆盖' : '未覆盖',
      caseIds: ids,
      reason: reason ?? (missing ? '仍有 ' + missing + ' 项需要补测' : '已关联全部必要检查'),
      status: outcome(children.map((c) => c.status)),
    };
    rows.push(row);
    return row;
  }
  const byObject = new Map();
  for (const obj of scope.objects) {
    const sceneRows = scenarios
      .filter((s) => s.objectId === obj.id)
      .map((s) => {
        const refs = { groupId: obj.groupId, objectId: obj.id, sceneId: s.id };
        const rules = scope.requirements
          .filter((r) => r.sceneId === s.id)
          .map((r) => {
            const checks = s.checks.filter((k) => k.ruleId === r.id);
            return add(
              '规则',
              { ...r, source: s.source },
              checks.map((k) => ({
                caseIds: [k.caseId],
                coverage: '已覆盖',
                status: results.find((x) => x.checkId === k.id)?.status ?? 'todo',
              })),
              refs,
              checks.length ? '已登记独立检查' : (s.gap ?? '尚无可执行检查'),
            );
          });
        return add('必要场景', s, rules, refs, s.gap ?? s.note);
      });
    byObject.set(obj.id, add('对象', obj, sceneRows, { groupId: obj.groupId, objectId: obj.id }));
  }
  for (const g of scope.groups.filter((g) => !g.parentId)) {
    const sub = scope.groups.filter((h) => h.parentId === g.id).map((h) => h.id);
    const items = scope.objects
      .filter((o) => o.groupId === g.id || sub.includes(o.groupId))
      .map((o) => byObject.get(o.id));
    add('模块', g, items, { groupId: g.id });
  }
  return { validCases: scope.cases.length, rows };
}
export function snapshot(run, reports) {
  const { groups, objects } = catalog;
  const live = project(run, catalog);
  return { ...live, groups, objects, reports, coverage: coverage(catalog, live.scenarios, live.results) };
}
