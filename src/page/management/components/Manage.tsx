import { Batch, type Entry } from '@/components/feedback';

import { useState } from 'react';
import { useDB, update, person, nameOf, toast, go, ask, live, commit, submit, type Data } from '@/store';
import { Modal, User } from '@/components/shared';
import { Asset, Gallery } from '@/components/media';
import type { Report, Role, Media } from '@/types';
import { match } from '@/utils';
import Groups from './Groups';
import SiteForm from './SiteForm';
import './Manage.css';
function announce(d: Data, msg: string) {
  d.announcements.unshift(msg);
  if (d.settings.晒你通知) d.alerts[3]++;
}
const same = (a: Report, b: Report) =>
  a.kind === b.kind && a.target === b.target && (a.post || 0) === (b.post || 0);
export default function Manage() {
  const db = useDB(),
    [tab, choose] = useState('举报管理'),
    [handled, history] = useState(false),
    [selected, select] = useState<number[]>([]),
    [role, setRole] = useState<Role>('管理员'),
    [query, search] = useState(''),
    [reason, describe] = useState(''),
    [duration, period] = useState('1 天'),
    [active, open] = useState<Report>(),
    [note, write] = useState(''),
    [preview, view] = useState<Media[]>([]),
    [reject, denyId] = useState<number>();
  const [changes, setChanges] = useState<Entry[]>([]);
  const busy = changes.some((c) => c.state === 'busy');
  function confirmRoles() {
    if (!selected.length || busy) return;
    const summary = selected.map((id) => ({ label: nameOf(id) + ' → ' + role, state: 'busy' }) as Entry);
    ask('确认将选中的 ' + selected.length + ' 位用户设为' + role + '？', async () => {
      setChanges(summary);
      const result = live ? await submit('ChangeRoles', { users: selected, role }) : { ok: true as const };
      const ok = result.ok;
      if (!live)
        update((d) => {
          for (const p of d.people) if (selected.includes(p.id)) p.role = role;
        });
      setChanges(
        summary.map((e) => ({
          ...e,
          state: ok ? 'done' : 'error',
          message: result.ok ? '已更新' : result.uncertain ? '结果待确认' : result.error,
        })),
      );
      if (ok) select([]);
    });
  }
  const tabs = [
    '举报管理',
    ...(person(db.me).role === '超级管理员' ? ['权限管理'] : []),
    '身份认证',
    '分区编辑',
    '部门编辑',
    '官网编辑',
    '通知管理',
  ];
  const reports = db.reports.filter((r) => (r.status === '待处理') !== handled),
    apps = db.applications.filter((a) => (a.status === '待处理') !== handled);
  function close() {
    open(undefined);
    denyId(undefined);
    describe('');
  }
  function resolve(r: Report, deny = false) {
    const ban = r.kind === '用户',
      action = deny ? '驳回举报' : ban ? '封禁用户' : '删除' + r.kind;
    ask(
      '确定' +
        action +
        '吗？' +
        (ban && !deny && duration === '永久' ? '该用户的帖子和评论将同时隐藏。' : ''),
      async () => {
        if (live) {
          if (!(await commit('ReviewReport', { id: r.id, approve: !deny, reason, duration }))) return;
        } else
          update((d) => {
            if (!deny) {
              if (ban) {
                const p = d.people[r.target];
                p.role = '游客';
                p.ban = duration;
              }
              if (!ban || duration === '永久') {
                const hidden = d.posts.filter((p) =>
                  ban ? p.author === r.target : r.kind === '帖子' && p.id === r.target,
                );
                d.archive.push(...hidden);
                d.posts = d.posts.filter((p) => !hidden.includes(p));
                for (const p of d.posts) {
                  if (!ban && p.id !== r.post) continue;
                  const comments = p.comments.filter((c) =>
                    ban ? c.author === r.target : c.id === r.target,
                  );
                  const gone = p.comments.filter(
                    (c) => comments.includes(c) || comments.some((x) => x.id === c.parent),
                  );
                  d.archive.push(...gone);
                  p.comments = p.comments.filter((c) => !gone.includes(c));
                }
              }
            }
            const status = deny ? '已驳回' : ban ? '已封禁' : '已删除';
            for (const item of d.reports.filter((x) => same(x, r) && x.status === '待处理')) {
              item.status = status;
              item.note = deny ? '' : reason;
            }
            announce(d, '你对' + r.kind + '的举报' + status + (deny ? '' : '，原因：' + reason));
          });
        close();
        toast('处理完成');
      },
    );
  }
  function review(id: number, pass: boolean) {
    ask(pass ? '确定通过身份认证？' : '确定驳回身份认证？', async () => {
      if (live) {
        if (!(await commit('ReviewApplication', { id, approve: pass, reason }))) return;
      } else
        update((d) => {
          const a = d.applications.find((a) => a.id === id);
          if (!a) return;
          a.status = pass ? '已通过' : '已驳回';
          if (pass) d.people[a.user].credential = a.dept;
          announce(d, '“' + a.dept + '”身份认证' + a.status + (pass ? '' : '，原因：' + reason));
        });
      close();
      toast('审核完成');
    });
  }
  return (
    <div className="viewManage">
      <div className="strip tabs">
        {tabs.map((t) => {
          const n =
            t === '举报管理'
              ? db.reports.filter((x) => x.status === '待处理').length
              : t === '身份认证'
                ? db.applications.filter((x) => x.status === '待处理').length
                : 0;
          return (
            <button
              key={t}
              aria-label={t}
              className={'tab ' + (tab === t ? 'current' : '')}
              onClick={() => {
                choose(t);
                history(false);
                window.scrollTo(0, 0);
              }}
            >
              {t}
              {n > 0 && <span className="badge">{n}</span>}
            </button>
          );
        })}
      </div>
      {['举报管理', '身份认证'].includes(tab) && (
        <div className="row status">
          <button className={!handled ? 'accent' : ''} onClick={() => history(false)}>
            待处理
          </button>
          <button className={handled ? 'accent' : ''} onClick={() => history(true)}>
            已处理
          </button>
        </div>
      )}
      {tab === '举报管理' ? (
        reports.length ? (
          reports
            .filter((r, i) => handled || reports.findIndex((x) => same(x, r)) === i)
            .map((r) => {
              const post = db.posts.find((p) => p.id === (r.post || r.target)),
                author =
                  r.kind === '用户'
                    ? r.target
                    : r.kind === '评论'
                      ? post?.comments.find((c) => c.id === r.target)?.author
                      : post?.author,
                items = handled ? [r] : reports.filter((x) => same(x, r));
              return (
                <div className="line start report" key={r.id}>
                  <button onClick={() => go('/profile/' + (author || 0))}>
                    <img className="large avatar" src={person(author || 0).avatar} alt="" />
                  </button>
                  <div className="stack grow">
                    <button
                      className="left"
                      onClick={() =>
                        go(r.kind === '用户' ? '/profile/' + r.target : '/post/' + (r.post || r.target))
                      }
                    >
                      <div>
                        <b>{author === undefined ? '原内容不可用' : nameOf(author)}</b>
                        <small className="clip">
                          {r.kind === '用户'
                            ? 'QQ 号：' + person(r.target).qq
                            : r.kind === '帖子'
                              ? '发布了帖子'
                              : '发表了评论'}
                        </small>
                        <p>
                          {r.kind === '用户'
                            ? ''
                            : r.kind === '帖子'
                              ? post?.title
                              : post?.comments.find((c) => c.id === r.target)?.body}
                        </p>
                      </div>
                    </button>
                    {items.map((a) => (
                      <div key={a.id}>
                        <p>
                          {a.reason} · {a.description}
                        </p>
                        <div className="row">
                          {a.evidence?.map((m) => (
                            <button key={m.src} className="proof" onClick={() => view([m])}>
                              <Asset media={m} />
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="between wrap">
                      <b>举报数：{items.length}</b>
                      {!handled ? (
                        <div className="row">
                          <button
                            className="primary"
                            onClick={() => {
                              open(r);
                              describe('');
                            }}
                          >
                            {r.kind === '用户' ? '封禁用户' : '删除' + r.kind}
                          </button>
                          <button
                            className="outline accent"
                            aria-label="驳回"
                            onClick={() => resolve(r, true)}
                          >
                            驳回举报
                          </button>
                        </div>
                      ) : (
                        <small>
                          {r.status} {r.note}
                        </small>
                      )}
                    </div>
                  </div>
                  {r.kind === '帖子' && post?.media[0] && (
                    <button className="proof" onClick={() => go('/post/' + post.id)}>
                      <Asset media={post.media[0]} />
                    </button>
                  )}
                </div>
              );
            })
        ) : (
          <p className="empty">暂无举报记录</p>
        )
      ) : tab === '权限管理' ? (
        <>
          <div className="wrap">
            <input
              placeholder="昵称或 QQ 号"
              maxLength={1000}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              value={role}
              disabled={busy}
              onChange={(e) => {
                setRole(e.target.value as Role);
                setChanges([]);
              }}
            >
              <option>超级管理员</option>
              <option>管理员</option>
              <option>社团成员</option>
            </select>
            <button
              className="primary roleSubmit"
              aria-label="批量变更"
              disabled={!selected.length || busy}
              onClick={confirmRoles}
            >
              {busy ? '变更中…' : selected.length ? '批量变更 · ' + selected.length + ' 人' : '批量变更'}
            </button>
          </div>
          <Batch roles entries={changes} close={() => setChanges([])} retry={confirmRoles} />
          {db.people
            .filter((p) => match(p.qq + nameOf(p.id), query))
            .map((p) => (
              <div key={p.id} className="line">
                <input
                  type="checkbox"
                  aria-label={'选择' + p.name}
                  disabled={busy || p.id === db.me}
                  checked={selected.includes(p.id)}
                  onChange={(e) => {
                    setChanges([]);
                    select(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id));
                  }}
                />
                <User id={p.id} info={'QQ ' + p.qq} />
                <b>{p.role}</b>
              </div>
            ))}
        </>
      ) : tab === '身份认证' ? (
        apps.length ? (
          apps.map((a) => (
            <div className="line wrap" key={a.id}>
              <User id={a.user} info={'申请认证 · ' + a.dept} />
              <p className="grow">{a.reason}</p>
              {a.evidence.map((m) => (
                <button key={m.src} className="proof" onClick={() => view([m])}>
                  <Asset media={m} />
                </button>
              ))}
              {handled ? (
                <small>{a.status}</small>
              ) : (
                <>
                  <button
                    className="outline"
                    onClick={() => {
                      describe('');
                      denyId(a.id);
                    }}
                  >
                    驳回
                  </button>
                  <button className="primary" onClick={() => review(a.id, true)}>
                    通过
                  </button>
                </>
              )}
            </div>
          ))
        ) : (
          <p className="empty">暂无认证申请</p>
        )
      ) : tab === '分区编辑' || tab === '部门编辑' ? (
        <Groups key={tab} zones={tab === '分区编辑'} />
      ) : tab === '官网编辑' ? (
        <SiteForm />
      ) : (
        <>
          <div className="stack">
            <textarea
              placeholder="输入通知内容"
              maxLength={1000}
              value={note}
              onChange={(e) => write(e.target.value)}
            />
            <div className="row">
              <button
                className="primary"
                disabled={!note.trim()}
                onClick={() =>
                  ask('确认发布通知？', async () => {
                    if (live) {
                      if (!(await commit('Announce', { text: note }))) return;
                    } else update((d) => announce(d, note));
                    write('');
                    toast('通知已发布');
                  })
                }
              >
                发布通知
              </button>
            </div>
          </div>
          {db.announcements.map((n, i) =>
            live && db.announcementIds[i] < 0 ? null : (
              <div key={i} className="line between">
                <p>{n}</p>
                <button
                  className="accent"
                  onClick={() =>
                    ask('确认删除通知？', () =>
                      live
                        ? void commit('Announce', { id: db.announcementIds[i] })
                        : update((d) => {
                            d.announcements.splice(i, 1);
                          }),
                    )
                  }
                >
                  删除
                </button>
              </div>
            ),
          )}
        </>
      )}
      {(active || reject) && (
        <Modal title={active ? '处理举报' : '驳回申请'} close={close}>
          <textarea
            value={reason}
            maxLength={200}
            placeholder="请输入处理原因"
            onChange={(e) => describe(e.target.value)}
          />
          {active?.kind === '用户' && (
            <select value={duration} onChange={(e) => period(e.target.value)}>
              <option>1 天</option>
              <option>1 周</option>
              <option>1 个月</option>
              <option>永久</option>
            </select>
          )}
          <button
            className="primary"
            disabled={!reason.trim()}
            onClick={() => (active ? resolve(active) : review(reject!, false))}
          >
            下一步
          </button>
        </Modal>
      )}
      {!!preview.length && <Gallery items={preview} exit={() => view([])} />}
    </div>
  );
}
