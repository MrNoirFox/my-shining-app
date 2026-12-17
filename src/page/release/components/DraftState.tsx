import { Circle, CheckCheck, PenLine, CloudCheck, LoaderCircle, CircleAlert } from 'lucide-react';
import type { Draft } from '@/types';
import { clock } from '@/utils';
export function DraftState({
  draft,
  dirty,
  saving,
  error,
  uploading,
}: {
  draft: Draft;
  dirty: boolean;
  saving: boolean;
  error: string;
  uploading: boolean;
}) {
  const content = !!(draft.title.trim() || draft.body.trim() || draft.media.length || draft.cover);
  const state = uploading
    ? '正在处理素材'
    : saving
      ? '正在保存…'
      : error
        ? '保存失败，请重试'
        : dirty
          ? '有未保存的修改'
          : draft.savedAt
            ? '草稿已保存'
            : '尚未编辑';
  const Icon = uploading || saving ? LoaderCircle : error ? CircleAlert : dirty ? PenLine : CloudCheck;
  return (
    <div className="draftLine">
      <span aria-live="polite" className={error ? 'accent' : ''} title={error || undefined}>
        <Icon className={saving || uploading ? 'busy markStatus' : ''} size={15} />
        <span>{state}</span>
        {state === '草稿已保存' && draft.savedAt && <time>{clock(draft.savedAt)}</time>}
      </span>
      {(
        [
          ['内容', content, 'textarea'],
          ['分区', draft.zone, 'select'],
        ] as const
      ).map(([label, done, sel]) => (
        <button
          key={label}
          className={done ? 'ready' : ''}
          onClick={(e) => {
            const el = e.currentTarget.closest('.viewEditor')?.querySelector<HTMLElement>('.form ' + sel);
            el?.focus();
            el?.scrollIntoView({ block: 'center' });
          }}
        >
          {done ? <CheckCheck size={15} /> : <Circle size={13} />}
          {done && label === '分区' ? draft.zone : label}
        </button>
      ))}
    </div>
  );
}
