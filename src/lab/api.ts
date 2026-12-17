import type * as T from './test-page/types/contract';
const root = '/__regression/';
async function request<T>(path: string, data?: unknown): Promise<T> {
  const res = await fetch(
    root + path,
    data === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) },
  );
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('请通过 npm run dev 或 npm run preview 打开本机测试页。');
  const body = await res.json();
  if (!res.ok) throw Error(body.message);
  return body;
}

import { register, previews } from './registry';
export const adapter: T.TestAdapter = {
  name: 'Shining! · 测试工作台',
  previews,
  async load() {
    const snapshot = await request<T.Snapshot>('snapshot');
    register(snapshot);
    return snapshot;
  },
  async run(plan, progress) {
    let active = true;
    const timer = setInterval(async () => {
      try {
        const p = await request<{ done: number; total: number; running: boolean }>('progress');
        if (active && p.running) progress(p.done, p.total);
      } catch {
        /* The execution response carries the final error. */
      }
    }, 600);
    try {
      return await request<T.Snapshot>(plan.full ? 'full' : 'checks', plan.full ? [] : plan.checkIds);
    } finally {
      active = false;
      clearInterval(timer);
    }
  },
  report: (id) => request<T.RegressionReportView>('report/' + encodeURIComponent(id)),
  approve: (caseId, runId) => request<{ ok: boolean; message?: string }>('approve', { caseId, runId }),
};
