import { useState } from 'react';
import { ChevronDown, CheckCircle2, FileImage, UsersRound, CircleAlert, LoaderCircle, X } from 'lucide-react';
export type Entry = { label: string; state: 'waiting' | 'busy' | 'done' | 'error'; message?: string };
export function Batch({
  entries,
  roles = false,
  retry,
  close,
}: {
  entries: Entry[];
  roles?: boolean;
  retry: () => void;
  close: () => void;
}) {
  const [open, expand] = useState(false);
  if (!entries.length) return null;
  const total = entries.length,
    count = entries.filter((e) => e.state === 'done').length,
    failed = entries.filter((e) => e.state === 'error').length;
  const busy = count + failed < total;
  const Icon = roles ? UsersRound : FileImage;
  const label = roles ? '权限变更' : '素材上传';
  return (
    <section className="batchBox" aria-label={label + '记录'}>
      <div className="batchHead">
        <button className="batchToggle" aria-expanded={open} onClick={() => expand(!open)}>
          <Icon size={17} />
          <b>{label}</b>
          <span aria-live="polite">
            {busy ? (roles ? '正在提交' : '上传中') : failed ? failed + ' 项失败' : '已完成'} · {count}/
            {total}
          </span>
          <ChevronDown size={15} />
        </button>
        {!busy && failed > 0 && (
          <button className="retryBatch" onClick={retry}>
            {roles ? '重新确认' : '重试'}
          </button>
        )}
        {!busy && (
          <button
            aria-label={failed ? '移除失败记录' : '收起本次记录'}
            title={failed ? '移除失败记录' : '收起本次记录'}
            onClick={close}
          >
            <X size={16} />
          </button>
        )}
      </div>
      {busy && !roles && (
        <div className="batchTrack">
          <div style={{ width: (100 * count) / total + '%' }} />
        </div>
      )}
      {open && (
        <div className="batchItems">
          {entries.map((e, i) => {
            const State =
              e.state === 'busy' ? LoaderCircle : e.state === 'error' ? CircleAlert : CheckCircle2;
            return (
              <div className="batchRow" key={i}>
                <span className="clip grow">{e.label}</span>
                <small className={e.state}>
                  {e.state !== 'waiting' && <State size={14} className={'markStatus ' + e.state} />}
                  {e.message ||
                    { done: '已完成', error: '未完成', waiting: '等待中', busy: roles ? '提交中' : '上传中' }[
                      e.state
                    ]}
                </small>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
