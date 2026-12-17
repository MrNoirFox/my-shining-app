/**
 * 回归状态派生测试
 *
 * 职责：覆盖批次隔离、计数与比例条。
 * 边界：只测纯函数，不渲染页面、不执行用例。
 */
import { describe, it } from 'node:test';
import { deepStrictEqual as equal } from 'node:assert/strict';

import type {
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionScenarioView,
  RegressionStatus,
} from '../types/contract';

import { countScenes, ratioOf, resultOfCheck, stepFailureOf } from './regression-state';

/** 造一个检查项 */
function check(kind: RegressionCheckView['kind'], caseId = 'case'): RegressionCheckView {
  return {
    id: caseId + '#' + kind,
    kind,
    caseId,
    title: '检查',
    source: 'sample',
    steps: [{ action: '展示', points: ['可见'] }],
  };
}

/** 造一个场景 */
function scene(checks: RegressionCheckView[]): RegressionScenarioView {
  return {
    id: 'component:kind:scene',
    objectId: 'kind',
    status: 'todo',
    label: '场景',
    note: '',
    checks,
    args: {},
  };
}

describe('当前批次', () => {
  it('不混入历史结论与其他运行的截图', () => {
    const c = check('visual');
    const r: RegressionCheckResultView = {
      ...c,
      checkId: c.id,
      runId: 'a',
      status: 'ok',
      ms: 1,
      at: 1,
      steps: [],
    };
    equal(resultOfCheck(c, 'b', [r]), undefined);
    equal(resultOfCheck(c, 'a', [{ ...r, visual: { runId: 'b' } }]), undefined);
    equal(resultOfCheck(c, 'a', [r]), r);
  });
});
describe('统计口径', () => {
  it('一个场景多项检查里一项失败，失败场景只加一', () => {
    const scenes = [scene([check('assertion'), check('visual')]), scene([check('assertion', 'other')])];
    const statusOf = (item: RegressionScenarioView): RegressionStatus =>
      item.checks.some((entry) => entry.kind === 'visual') ? 'fail' : 'ok';
    const counts = countScenes(scenes, statusOf);
    equal(counts, { all: 2, ok: 1, fail: 1, blocked: 0, todo: 0 });
  });

  it('十个场景六通过两失败两未运行时比例是 60% 与 20%', () => {
    const statuses: RegressionStatus[] = [
      ...Array.from({ length: 6 }, (): RegressionStatus => 'ok'),
      ...Array.from({ length: 2 }, (): RegressionStatus => 'fail'),
      ...Array.from({ length: 2 }, (): RegressionStatus => 'todo'),
    ];
    equal(ratioOf(statuses), { pass: '60%', fail: '20%' });
  });

  it('空列表不产生 NaN 或 Infinity', () => {
    equal(ratioOf([]), { pass: '0%', fail: '0%' });
  });
});

describe('失败定位', () => {
  const toggle: RegressionCheckView = {
    id: 'comment-toggle-860#interaction',
    kind: 'interaction',
    caseId: 'comment-toggle-860',
    title: '长评展开与收起（860px）',
    source: 'sample',
    steps: [
      { action: '展示两条长评和一条短评', points: ['折叠'], detailAt: 0 },
      { action: '点击第一条长评的「展开」', points: ['完整显示'], detailAt: 2 },
      { action: '按 Enter 收起第一条长评', points: ['恢复折叠'], detailAt: 4 },
    ],
  };

  it('最后一步失败只落在第三步，前两步不显示', () => {
    const result: RegressionCheckResultView = {
      runId: 'a',
      checkId: toggle.id,
      caseId: toggle.caseId,
      kind: 'interaction',
      status: 'fail',
      ms: 10,
      at: 1,
      message: '键盘收起：正文仍处于展开状态',
      steps: [
        { label: '初始两条折叠', ok: true, detail: '折叠', ms: 1 },
        { label: '展开第一条', ok: true, detail: '已点击', ms: 1 },
        { label: '正文完整且第二条仍折叠', ok: true, detail: '完整', ms: 1 },
        { label: '键盘收起', ok: false, detail: '正文仍处于展开状态', ms: 1 },
      ],
    };
    equal(stepFailureOf(toggle, 0, result), undefined);
    equal(stepFailureOf(toggle, 1, result), undefined);
    equal(stepFailureOf(toggle, 2, result), '键盘收起：正文仍处于展开状态');
  });

  it('断言失败落在第一步，视觉失败落在最后一步', () => {
    const assertion = check('assertion');
    const visual: RegressionCheckView = {
      ...check('visual'),
      steps: [
        { action: '展示当前场景', points: ['完整渲染'] },
        { action: '对比本次运行图和基线图', points: ['与基线一致'] },
      ],
    };
    const failed: RegressionCheckResultView = {
      runId: 'a',
      checkId: assertion.id,
      caseId: 'case',
      kind: 'assertion',
      status: 'fail',
      ms: 1,
      at: 1,
      message: '断言未通过：期望 3 个，实际 2 个',
      steps: [],
    };
    equal(stepFailureOf(assertion, 0, failed), '断言未通过：期望 3 个，实际 2 个');
    equal(stepFailureOf(visual, 0, failed), undefined);
    equal(stepFailureOf(visual, 1, failed), '断言未通过：期望 3 个，实际 2 个');
  });
});
