import type { RegressionScenarioView, RegressionStatus } from '../types/contract';
export { countScenes, ratioOf, stepFailureOf } from './regression-state';
/** 状态文案 */
export const STATUS_TEXT: Readonly<Record<RegressionStatus, string>> = {
  ok: '通过',
  fail: '失败',
  blocked: '阻塞',
  todo: '未运行',
};

/** 状态点用色 */
export const STATUS_TONE: Readonly<Record<RegressionStatus, string>> = {
  ok: 'pass',
  fail: 'error',
  blocked: 'changed',
  todo: 'idle',
};

/** 场景的检查类型条数 */
export function checkKindsOf(scene: RegressionScenarioView): {
  assertion: number;
  visual: number;
  interaction: number;
} {
  const kinds = { assertion: 0, visual: 0, interaction: 0 };
  for (const check of scene.checks) kinds[check.kind] += 1;
  return kinds;
}

/** 检查类型摘要 */
export function checkKindsText(scene: RegressionScenarioView): string {
  const kinds = checkKindsOf(scene);
  const parts: string[] = [];
  if (kinds.assertion > 0) parts.push('断言 ' + kinds.assertion);
  if (kinds.visual > 0) parts.push('视觉 ' + kinds.visual);
  if (kinds.interaction > 0) parts.push('交互 ' + kinds.interaction);
  return parts.join(' · ');
}

/** 一组用例的未通过条数 */
export function failingCount<T>(rows: readonly T[], statusOf: (item: T) => RegressionStatus): number {
  return rows.filter((item) => {
    const status = statusOf(item);
    return status === 'fail' || status === 'blocked';
  }).length;
}

/** 耗时文案 */
export function durationText(ms: number): string {
  if (!ms) return '—';
  return ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : ms + ' ms';
}

/** 时间文案 */
export function timeText(at: number): string {
  return new Date(at).toLocaleString('zh-CN', { hour12: false });
}
