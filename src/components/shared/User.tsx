import { useDB, follow, go, nameOf, person } from '@/store';
import { BadgeCheck } from 'lucide-react';
export function Tags({ id }: { id: number }) {
  const p = person(id);
  return (
    <span className="tags strip">
      {p.credential && (
        <span className="credential">
          <BadgeCheck size={13} />
          {p.credential}
        </span>
      )}
      {p.dept
        .split('、')
        .filter(Boolean)
        .map((n) => (
          <span key={n}>{n}</span>
        ))}
    </span>
  );
}
export function Follow({ id }: { id: number }) {
  const db = useDB(),
    on = db.following.includes(id),
    fan = db.fans.includes(id);
  return id !== db.me ? (
    <button className={(on ? 'outline muted' : 'primary') + ' follow'} onClick={() => follow(id)}>
      {on ? (fan ? '互相关注' : '已关注') : fan ? '回关' : '关注'}
    </button>
  ) : null;
}
export default function User({
  id,
  info,
  action,
  stats = false,
}: {
  id: number;
  info?: string;
  action?: boolean;
  stats?: boolean;
}) {
  const db = useDB(),
    p = person(id);
  return (
    <div className="row grow">
      <button className="row grow left" onClick={() => go('/profile/' + id)}>
        <img className="avatar large" src={p.avatar} alt="" />
        <span className="grow">
          <span className="row">
            <b className="clip">{nameOf(id)}</b>
            <Tags id={id} />
          </span>
          {stats ? (
            <>
              <small className="clip">QQ 号：{p.qq}</small>
              <small className="clip">
                粉丝：{p.followers + Number(!p.lists && db.following.includes(id))}　 |　 获赞和收藏：
                {p.score}
              </small>
            </>
          ) : (
            info !== '' && <small className="clip">{info || p.bio}</small>
          )}
        </span>
      </button>
      {action && <Follow id={id} />}
    </div>
  );
}
