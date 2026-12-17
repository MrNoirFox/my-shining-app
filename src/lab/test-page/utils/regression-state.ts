/**
 * 回归状态派生
 *
 * 职责：检查项结果隔离、场景状态、统计与比例条百分比。
 * 边界：纯函数，不执行、不取数、不依赖视图注册表。
 */
import type {
  RegressionCheckResultView,
  RegressionCheckView,
  RegressionScenarioView,
  RegressionStatus,
} from '../types/contract';

/** 只读取指定批次的同一检查，绝不以历史结果补缺。 */
export function resultOfCheck(
  check: RegressionCheckView,
  runId: string | null,
  results: readonly RegressionCheckResultView[]
) {
  if (!runId) return;
  const hit = results.find(
    (r) =>
      r.runId === runId && r.checkId === check.id && r.caseId === check.caseId && r.kind === check.kind
  );
  if (hit?.visual && hit.visual.runId !== runId) return;
  return hit;
}
/** 场景统计 */
export interface ScenarioCounts {
  /** 总数 */
  all: number;
  /** 通过 */
  ok: number;
  /** 失败 */
  fail: number;
  /** 阻塞 */
  blocked: number;
  /** 未运行 */
  todo: number;
}

/** 按状态计数 */
export function countScenes(
  scenes: readonly RegressionScenarioView[],
  statusOf: (scene: RegressionScenarioView) => RegressionStatus
): ScenarioCounts {
  const counts: ScenarioCounts = { all: scenes.length, ok: 0, fail: 0, blocked: 0, todo: 0 };
  for (const scene of scenes) counts[statusOf(scene)] += 1;
  return counts;
}

/** 比例条百分比：通过绿、失败红，其余留灰底 */
export function ratioOf(statuses: readonly RegressionStatus[]): { pass: string; fail: string } {
  const total = statuses.length;
  if (total === 0) return { pass: '0%', fail: '0%' };
  const pass = statuses.filter((item) => item === 'ok').length;
  const fail = statuses.filter((item) => item === 'fail').length;
  return { pass: (pass / total) * 100 + '%', fail: (fail / total) * 100 + '%' };
}

/** 一条业务步骤的失败事实：按检查类别落到对应步骤 */
export function stepFailureOf(
  check: RegressionCheckView,
  index: number,
  result: RegressionCheckResultView | undefined
): string | undefined {
  if (result === undefined) return undefined;
  if (check.kind === 'assertion') return index === 0 ? result.message : undefined;
  if (check.kind === 'visual') return index === check.steps.length - 1 ? result.message : undefined;
  const failedIndex = result.steps.findIndex((step) => !step.ok);
  if (failedIndex < 0) return undefined;
  const end = check.steps[index]?.detailAt ?? Math.min(index, result.steps.length - 1);
  const start = index === 0 ? 0 : (check.steps[index - 1]?.detailAt ?? index - 1) + 1;
  if (failedIndex < start || failedIndex > end) return undefined;
  const failed = result.steps[failedIndex];
  return failed === undefined
    ? undefined
    : failed.detail
      ? failed.label + '：' + failed.detail
      : failed.label;
}
