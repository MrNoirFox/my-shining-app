import { useSyncExternalStore, type ReactNode } from 'react';
import { Heart, Star, X, Undo2 } from 'lucide-react';
import { actions, dispatch, dbNow, update, live, allow, submit, useDB } from '@/store';
import { count, switchId } from '@/utils';
import { Mark } from './Mark';

const labels = { like: '点赞', favorite: '收藏', comment: '赞评论', follow: '关注' };
type Kind = keyof typeof labels;
type Intent = { kind: Kind; id: number; goal: boolean; owner: number; undo: boolean };
type State = Intent & { phase: 'busy' | 'done' | 'error'; message?: string };
const requests = new Map<string, State>();
const subscribers = new Set<() => void>();
let receipt: State | undefined;
function listen(fn: () => void) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
function notify() {
  subscribers.forEach((fn) => fn());
}
function dismiss() {
  receipt = undefined;
  notify();
}
function selected(kind: Kind, id: number) {
  const db = dbNow();
  return { like: db.liked, favorite: db.favorites, follow: db.following, comment: db.likedReplies }[
    kind
  ].includes(id);
}
function applyLocal({ kind, id, goal }: Intent) {
  if (selected(kind, id) === goal) return;
  if (kind === 'follow') dispatch(actions.follow(id));
  else if (kind === 'comment')
    update((d) => {
      for (const post of d.posts) {
        const reply = post.comments.find((c) => c.id === id);
        if (reply) {
          switchId(d.likedReplies, id);
          reply.likes += goal ? 1 : -1;
          break;
        }
      }
    });
  else dispatch(actions.reaction({ id, like: kind === 'like' }));
}
function keyOf(owner: number, kind: Kind, id: number) {
  return [owner, kind, id].join(':');
}
async function run(intent: Intent) {
  const { owner, kind, id, goal } = intent,
    key = keyOf(owner, kind, id);
  if (!allow() || dbNow().me !== owner || requests.get(key)?.phase === 'busy') return;
  const follow = kind === 'follow';
  requests.set(key, { ...intent, phase: 'busy' });
  receipt = undefined;
  notify();
  let message: string | undefined;
  if (live) {
    const result = await submit(
      follow ? 'Follow' : 'React',
      follow ? { id, enabled: goal } : { id, kind, enabled: goal },
    );
    if (!result.ok) message = result.uncertain ? '连接中断，请确认状态' : result.error;
    else if (!result.synced) {
      requests.delete(key);
      notify();
      return;
    }
  } else applyLocal(intent);
  const state: State = { ...intent, phase: message ? 'error' : 'done', message };
  requests.set(key, state);
  if (!follow) receipt = state;
  notify();
  setTimeout(
    () => {
      if (requests.get(key) === state) requests.delete(key);
      if (receipt === state) receipt = undefined;
      notify();
    },
    message ? 8000 : follow ? 1650 : 4200,
  );
}
export function Toggle({
  kind,
  id,
  n = 0,
  children,
  where,
}: {
  kind: Kind;
  id: number;
  n?: number;
  children?: ReactNode;
  where?: string;
}) {
  const { me } = useDB();
  const job = useSyncExternalStore(listen, () => requests.get(keyOf(me, kind, id)));
  const busy = job?.phase === 'busy',
    error = job?.phase === 'error',
    follow = kind === 'follow',
    small = kind === 'comment';
  const on = selected(kind, id),
    view = !follow && busy ? job.goal : on;
  const Icon = kind === 'favorite' ? Star : Heart;
  const iconSize = small ? 15 : where ? 21 : 19;
  const label = labels[kind],
    value = n + Number(view) - Number(on);
  const status = error ? label + '失败，点此重试' : busy ? '正在' + (job.goal ? '' : '取消') + label : '';
  return (
    <button
      type="button"
      className={
        'pulseTarget ' +
        (follow ? (on ? 'outline muted' : 'primary') + ' follow' : 'link ' + (view ? 'accent' : '')) +
        ' ' +
        (busy ? 'isWaiting' : error ? 'isError' : job ? 'isDone' : '')
      }
      aria-label={error ? status : follow ? undefined : where || (view ? '取消' : '') + label}
      aria-pressed={view}
      aria-busy={busy}
      title={job?.message || status || label}
      onClick={() => void run({ owner: me, kind, id, goal: error ? job.goal : !on, undo: false })}
    >
      {follow ? (
        <>
          {(busy || error) && <Mark phase={job.phase} />}
          {error ? '重试' : busy ? (job.goal ? '关注中' : '取消中') : children}
        </>
      ) : (
        <>
          <span className="actionGlyph">
            {busy ? (
              <Mark phase="busy" size={iconSize} />
            ) : (
              <Icon key={String(view)} size={iconSize} fill={view ? 'currentColor' : 'none'} />
            )}
          </span>
          <span key={'n' + value} className="actionCount">
            {small && !value ? '赞' : where ? value : count(value)}
          </span>
          {error && <span className="failDot">!</span>}
        </>
      )}
    </button>
  );
}
export function Receipt() {
  const state = useSyncExternalStore(listen, () => receipt);
  const db = useDB();
  if (!state || state.owner !== db.me) return null;
  const { kind, goal, phase, message } = state;
  const failed = phase === 'error',
    label = (goal ? '' : '取消') + labels[kind];
  return (
    <div className="miniReceipt" role="status">
      <Mark phase={phase} />
      {failed ? message : '已' + label}
      {failed ? (
        <button onClick={() => void run(state)}>重试</button>
      ) : (
        !state.undo &&
        selected(kind, state.id) === goal && (
          <button onClick={() => void run({ ...state, goal: !goal, undo: true })}>
            <Undo2 size={15} />
            撤销
          </button>
        )
      )}
      <button aria-label="收起反馈" onClick={dismiss}>
        <X size={15} />
      </button>
    </div>
  );
}
