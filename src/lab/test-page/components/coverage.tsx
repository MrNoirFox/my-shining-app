import { useState } from 'react';
import type { CoverageRow, Snapshot } from '../types/contract';
import { belongs, groupText, matches } from '../utils/catalog';
import { STATUS_TEXT } from '../utils/regression';
import { Copy } from './copy';

type Props = {
  data: Snapshot;
  objectId?: string | undefined;
  groupId?: string | undefined;
  jump: (row: CoverageRow, preview: boolean) => void;
  canPreview: (id: string) => boolean;
};
export function Coverage({ data, objectId, groupId, jump, canPreview }: Props) {
  const [scope, setScope] = useState('');
  const [state, setState] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const coverage = data.coverage;
  if (!coverage) return <p className="regHint">宿主尚未提供独立范围，无法计算覆盖。</p>;
  const objects = new Map(data.objects.map((o) => [o.id, o]));
  const names = (row: CoverageRow) => {
    const groupId = row.groupId ?? objects.get(row.objectId ?? '')?.groupId;
    return [
      ...(groupId ? groupText(data, groupId) : []),
      objects.get(row.objectId ?? '')?.name,
      row.objectId,
      row.sceneId,
    ];
  };
  const rows = coverage.rows.filter(
    (r) =>
      (!objectId || objectId === r.objectId) &&
      belongs(data.groups, r.groupId ?? objects.get(r.objectId ?? '')?.groupId, groupId)
  );
  const gaps = rows.filter((r) => !['已覆盖', '不适用'].includes(r.coverage));
  const shown = rows.filter(
    (r) =>
      (!scope || scope === r.scope) &&
      (!state || r.coverage === state) &&
      (!status || r.status === status) &&
      matches(query, ...names(r), r.id, r.title, r.source, r.reason, ...r.caseIds)
  );
  const reset = () => {
    setScope('');
    setState('');
    setStatus('');
    setQuery('');
  };
  const prompt = (r: CoverageRow) =>
    [
      '请依据原始需求核对并补测以下缺口，保留独立预期并验证结果。',
      r.scope,
      r.title,
      r.id,
      ...names(r),
      r.source,
      r.reason,
      r.coverage,
      r.status && STATUS_TEXT[r.status],
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    <div className="regPage">
      <div className="regTop">
        <h2>覆盖分析</h2>
        <p className="regSubtle">按独立清单统计已覆盖 / 适用总数，部分覆盖保留为缺口。执行结论单列。</p>
      </div>
      <div className="workStats">
        {(['模块', '对象', '必要场景', '规则'] as const).map((type) => {
          const items = rows.filter((r) => r.scope === type && r.coverage !== '不适用');
          return (
            <button
              key={type}
              type="button"
              aria-pressed={type === scope}
              onClick={() => setScope(scope === type ? '' : type)}
            >
              {type}
              <b>
                {items.length
                  ? items.filter((r) => r.coverage === '已覆盖').length + ' / ' + items.length
                  : '—'}
              </b>
            </button>
          );
        })}
        <div>
          有效用例（全项目）<b>{coverage.validCases}</b>
        </div>
        <div>
          缺口条目<b>{gaps.length}</b>
        </div>
      </div>
      <div className="regFilterLine">
        <select
          className="paramInput"
          aria-label="覆盖情况"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="">全部覆盖情况</option>
          {[...new Set(rows.map((r) => r.coverage))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          className="paramInput"
          aria-label="执行结果"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">全部执行结果</option>
          {[...new Set(rows.map((r) => r.status))].map(
            (v) =>
              v && (
                <option key={v} value={v}>
                  {STATUS_TEXT[v]}
                </option>
              )
          )}
        </select>
        <input
          type="search"
          className="paramInput"
          aria-label="搜索覆盖项"
          placeholder="搜索名称、来源或原因"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="paramBtn" type="button" onClick={reset}>
          重置筛选
        </button>
        {shown.some((r) => gaps.includes(r)) && (
          <Copy
            text={shown
              .filter((r) => gaps.includes(r))
              .map(prompt)
              .join('\n')}
            label="复制补测说明"
          />
        )}
      </div>
      {!shown.length && (
        <p className="regHint">{rows.length ? '暂无匹配的条目' : '此范围没有清单条目，覆盖情况未知'}</p>
      )}
      {shown.map((row) => (
        <details className="workRow" key={row.scope + ':' + row.id}>
          <summary>
            <span>
              {row.scope} · {row.title}
            </span>
            <small>
              {row.coverage}　{row.status ? STATUS_TEXT[row.status] : '—'}
            </small>
          </summary>
          <p>
            {row.id} · {names(row).filter(Boolean).join(' / ')}
          </p>
          <p>来源　{row.source || '待补充'}</p>
          <p>{row.reason}</p>
          <p>关联用例　{row.caseIds.join('、') || '无'}</p>
          <div className="workTools">
            {row.objectId &&
              canPreview(row.objectId) &&
              (!row.sceneId ||
                data.scenarios.some((s) => s.objectId === row.objectId && s.id === row.sceneId)) && (
                <button type="button" className="paramBtn" onClick={() => jump(row, true)}>
                  预览
                </button>
              )}
            {(row.objectId
              ? objects.has(row.objectId)
              : data.groups.some((g) => g.id === row.groupId)) && (
              <button type="button" className="paramBtn paramAccent" onClick={() => jump(row, false)}>
                查看回归
              </button>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
